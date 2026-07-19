import React, { useState, useEffect } from 'react';
import { Encomenda, Morador } from '../types';
import CameraCapture from './Shared/CameraCapture';
import { Search, ShieldCheck, Check, Smartphone, Layers, History, Clock, Eye, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { getLocalDateString, normalizeDateToYYYYMMDD, formatDisplayDate, cleanPhotoUrl } from '../utils';

interface EntregaTabProps {
  encomendas: Encomenda[];
  onBaixarEncomenda: (deliveryData: {
    id?: string;
    ids?: string[];
    quemRetirou: string;
    fotoRetiradaUrl: string;
    dataRetirada: string;
    porteiroRetirada: string;
  }) => Promise<{ success: boolean; fotoRetiradaUrl?: string }>;
  activePorterName: string;
  moradores: Morador[];
  scriptUrl?: string;
}

export default function EntregaTab({ encomendas, onBaixarEncomenda, activePorterName, moradores, scriptUrl }: EntregaTabProps) {
  // Search state
  const [searchQuery, setSearchQuery] = useState('');

  // Selected unit and packages for checkout
  const [selectedUnit, setSelectedUnit] = useState('');
  const [selectedPackageIds, setSelectedPackageIds] = useState<string[]>([]);

  // Form states
  const [quemRetirou, setQuemRetirou] = useState('');
  const [fotoRetiradaUrl, setFotoRetiradaUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [whatsappReceipt, setWhatsappReceipt] = useState<{ 
    message: string; 
    visible: boolean; 
    packageIds?: string[];
  } | null>(null);

  // Filter only PENDENTE packages matching search query (Optimized by Unit)
  const pendingPackages = encomendas.filter(
    e => e && e.status === 'Pendente' && 
    (searchQuery ? (e.unidade && typeof e.unidade === 'string' && e.unidade.toLowerCase().trim() === searchQuery.toLowerCase().trim()) : false)
  );

  // Auto-select all pending packages for searched unit
  useEffect(() => {
    if (pendingPackages.length > 0) {
      setSelectedPackageIds(pendingPackages.map(p => p.id));
      setSelectedUnit(pendingPackages[0].unidade);
    } else {
      setSelectedPackageIds([]);
      setSelectedUnit('');
    }
  }, [searchQuery, encomendas]);

  // Find resident phone number
  const [targetPhone, setTargetPhone] = useState('');

  // History list states
  const [filterStatus, setFilterStatus] = useState<'all' | 'Pendente' | 'Entregue'>('all');
  const [historySearch, setHistorySearch] = useState('');

  const filteredHistory = encomendas.filter(e => {
    if (!e) return false;
    
    if (filterStatus !== 'all' && e.status !== filterStatus) return false;
    
    if (historySearch.trim()) {
      const search = historySearch.toLowerCase().trim();
      const idMatch = e.id && e.id.toLowerCase().includes(search);
      const reIdMatch = e.reId && e.reId.toLowerCase().includes(search);
      const destMatch = e.nomeDestinatario && e.nomeDestinatario.toLowerCase().includes(search);
      const unitMatch = e.unidade && e.unidade.toLowerCase().includes(search);
      const trackingMatch = e.rastreioNF && e.rastreioNF.toLowerCase().includes(search);
      const takerMatch = e.quemRetirou && e.quemRetirou.toLowerCase().includes(search);
      
      return idMatch || reIdMatch || destMatch || unitMatch || trackingMatch || takerMatch;
    }
    
    return true;
  });

  useEffect(() => {
    if (selectedUnit) {
      const res = moradores.find(m => m.unidade.toLowerCase().trim() === selectedUnit.toLowerCase().trim() && m.status === 'Ativo');
      setTargetPhone(res ? res.whatsapp : '');
    } else {
      setTargetPhone('');
    }
  }, [selectedUnit, moradores]);

  const togglePackageSelection = (id: string) => {
    if (selectedPackageIds.includes(id)) {
      setSelectedPackageIds(prev => prev.filter(pId => pId !== id));
    } else {
      setSelectedPackageIds(prev => [...prev, id]);
    }
  };

  const selectAllPackages = () => {
    setSelectedPackageIds(pendingPackages.map(p => p.id));
  };

  const deselectAllPackages = () => {
    setSelectedPackageIds([]);
  };

  const handleBaixaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPackageIds.length === 0) {
      alert("Por favor, selecione pelo menos uma encomenda para dar baixa.");
      return;
    }

    if (!quemRetirou.trim()) {
      alert("Por favor, digite o nome de quem está retirando a(s) encomenda(s).");
      return;
    }

    setIsSubmitting(true);
    const todayStr = getLocalDateString();
    const timeStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const fullDateStr = `${todayStr} ${timeStr}`;

    const deliveryPhoto = fotoRetiradaUrl || "https://drive.google.com/open?id=mock_foto_comprovante_retirada";

    const deliveryData = {
      ids: selectedPackageIds,
      quemRetirou: quemRetirou.trim(),
      fotoRetiradaUrl: deliveryPhoto,
      dataRetirada: fullDateStr,
      porteiroRetirada: activePorterName || "Administrador"
    };

    try {
      const result = await onBaixarEncomenda(deliveryData);
      if (result.success) {
        // Build receipt WhatsApp template listing all packages
        const selectedPkgs = pendingPackages.filter(p => selectedPackageIds.includes(p.id));
        const packagesListText = selectedPkgs.map(pkg => `• ID: ${pkg.id} | Destinatário: ${pkg.nomeDestinatario} | Rastreio/NF: ${pkg.rastreioNF}`).join('\n');

        // Prefer Google Drive link returned from Apps Script. 
        // If still a local base64, use a clean text tag to avoid heavy payload in WhatsApp text.
        const rawFotoUrl = result.fotoRetiradaUrl || (deliveryPhoto.startsWith('data:image') ? '[Comprovante Anexado no Sistema]' : deliveryPhoto);
        const finalFotoUrl = cleanPhotoUrl(rawFotoUrl);

        const msg = `🏢 *NEXUSCONDO | Confirmação de Retirada* ✅
Encomenda(s) de *Unidade ${selectedUnit}* retirada(s) com sucesso.

📦 *Pacotes Retirados:*
${packagesListText}

👤 *Retirado por:* ${deliveryData.quemRetirou}
📷 *Comprovante:* ${finalFotoUrl}
✅ *Efetuado por:* ${deliveryData.porteiroRetirada} às ${formatDisplayDate(deliveryData.dataRetirada)}.`;

        setWhatsappReceipt({ message: msg, visible: true, packageIds: selectedPackageIds });
        
        // Reset states
        setQuemRetirou('');
        setFotoRetiradaUrl('');
        setSearchQuery('');
      } else {
        alert("Falha ao registrar a entrega da encomenda na planilha.");
      }
    } catch (err) {
      console.error(err);
      alert("Erro de conexão ao salvar baixa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedPackages = pendingPackages.filter(p => selectedPackageIds.includes(p.id));

  // Find the checked-out packages dynamically in the parent list to check if their photos are uploaded!
  const syncedDeliveredPkgs = whatsappReceipt?.packageIds 
    ? encomendas.filter(e => whatsappReceipt.packageIds?.includes(e.id))
    : [];

  const isUploadingReceiptPhoto = syncedDeliveredPkgs.length > 0 &&
    syncedDeliveredPkgs.some(p => p.fotoRetiradaUrl && p.fotoRetiradaUrl.startsWith('data:image')) && scriptUrl;

  let currentReceiptMessage = '';
  if (whatsappReceipt) {
    if (syncedDeliveredPkgs.length > 0) {
      // Find the first package with an active URL (or check if any has it)
      const firstWithDriveUrl = syncedDeliveredPkgs.find(p => p.fotoRetiradaUrl && !p.fotoRetiradaUrl.startsWith('data:image'));
      
      let finalFotoUrl = '';
      if (firstWithDriveUrl) {
        finalFotoUrl = cleanPhotoUrl(firstWithDriveUrl.fotoRetiradaUrl);
      } else if (!scriptUrl) {
        finalFotoUrl = '[Comprovante Anexado no Sistema]';
      } else {
        finalFotoUrl = '[Sincronizando foto no Google Drive...]';
      }

      const packagesListText = syncedDeliveredPkgs.map(pkg => `• ID: ${pkg.id} | Destinatário: ${pkg.nomeDestinatario} | Rastreio/NF: ${pkg.rastreioNF || 'N/A'}`).join('\n');
      const firstPkg = syncedDeliveredPkgs[0];

      currentReceiptMessage = `🏢 *NEXUSCONDO | Confirmação de Retirada* ✅
Encomenda(s) de *Unidade ${firstPkg ? firstPkg.unidade : ''}* retirada(s) com sucesso.

📦 *Pacotes Retirados:*
${packagesListText}

👤 *Retirado por:* ${firstPkg ? firstPkg.quemRetirou : ''}
📷 *Comprovante:* ${finalFotoUrl}
✅ *Efetuado por:* ${firstPkg ? firstPkg.porteiroRetirada : ''} às ${firstPkg ? formatDisplayDate(firstPkg.dataRetirada) : ''}.`;
    } else {
      currentReceiptMessage = whatsappReceipt.message;
    }
  }

  return (
    <div className="grid md:grid-cols-12 gap-8" id="entrega-baixa-view">
      
      {/* Coluna Esquerda: Busca de Pacotes Pendentes por Unidade */}
      <div className="md:col-span-6 space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-2.5 mb-4 font-display">
            <Search className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800">Dar Baixa (Entrega de Pacote)</h3>
          </div>
          
          <p className="text-slate-500 text-xs mb-5 leading-relaxed font-normal">
            Digite a <strong className="text-slate-700 font-semibold font-display">Unidade exata</strong> para localizar e anexar todas as encomendas que estão com status <strong className="text-slate-700 font-semibold font-display">Pendente</strong> na portaria de uma vez.
          </p>

          <div className="relative">
            <input
              type="text"
              id="search-pending-unit-input"
              placeholder="Pesquise por Unidade (Ex: 1605A)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50/60 border border-slate-200 text-slate-900 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400 font-medium"
            />
            <Search className="absolute left-3.5 top-4 w-4 h-4 text-slate-400" />
          </div>

          {searchQuery && (
            <div className="mt-6 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-display">
                  Pacotes Pendentes na Unidade "{searchQuery.toUpperCase()}" ({pendingPackages.length})
                </span>
                {pendingPackages.length > 0 && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={selectAllPackages}
                      className="text-[10px] text-blue-600 hover:underline font-bold"
                    >
                      Selecionar Todos
                    </button>
                    <span className="text-slate-300 text-[10px]">|</span>
                    <button
                      type="button"
                      onClick={deselectAllPackages}
                      className="text-[10px] text-slate-500 hover:underline font-bold"
                    >
                      Limpar Seleção
                    </button>
                  </div>
                )}
              </div>

              {pendingPackages.length > 0 ? (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1" id="pending-search-results">
                  {pendingPackages.map((pkg, idx) => {
                    const isChecked = selectedPackageIds.includes(pkg.id);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => togglePackageSelection(pkg.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer ${
                          isChecked 
                            ? 'bg-blue-50/80 border-blue-200 text-blue-900 shadow-xs' 
                            : 'bg-slate-50/40 hover:bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex justify-between w-full items-center">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}} // toggled by button onClick
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 pointer-events-none"
                            />
                            <span className={`font-mono font-bold text-[11px] ${isChecked ? 'text-blue-700' : 'text-slate-500'}`}>
                              ID: {pkg.id}
                            </span>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase font-display tracking-wider ${
                            isChecked ? 'bg-blue-100 text-blue-800' : 'bg-slate-150 text-slate-600 border border-slate-200'
                          }`}>
                            Lote: {pkg.reId}
                          </span>
                        </div>
                        
                        <p className="font-bold text-sm truncate font-display text-slate-800 ml-6">{pkg.nomeDestinatario}</p>
                        
                        <div className={`flex justify-between items-center text-[10px] pt-1.5 border-t w-full mt-1.5 font-medium ml-6 pr-6 ${
                          isChecked ? 'border-blue-100/60 text-blue-700' : 'border-slate-200/60 text-slate-500'
                        }`}>
                          <span>
                            Rastreio: {pkg.rastreioNF}
                          </span>
                          <span>
                            Recebido em: {pkg.dataRegistro.split(' ')[0]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-10 text-slate-400 text-xs font-medium border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  Nenhuma encomenda pendente localizada para esta unidade. Digite a unidade exata (Ex: 1605A).
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Coluna Direita: Formulário de Entrega (Baixa) */}
      <div className="md:col-span-6 space-y-6">
        {selectedPackageIds.length > 0 ? (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5 animate-in fade-in duration-200" id="baixa-form-container">
            <div className="border-b border-slate-150 pb-3 flex justify-between items-center font-display">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Preparando Entrega Conjunta</span>
                <h4 className="font-bold text-slate-800 text-base">Unidade {selectedUnit}</h4>
              </div>
              <button
                type="button"
                onClick={deselectAllPackages}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold p-1 cursor-pointer"
              >
                Limpar Seleção
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2.5 font-medium leading-relaxed">
              <p className="font-bold text-slate-700 flex items-center gap-1.5 font-display text-[11px] uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5 text-blue-500" /> Pacotes Anexados ({selectedPackageIds.length}):
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {selectedPackages.map((pkg, idx) => (
                  <div key={idx} className="border-b border-slate-100 last:border-0 pb-1.5 last:pb-0">
                    <span className="font-mono text-[10px] font-bold text-blue-600 block">ID: {pkg.id}</span>
                    <p className="text-slate-800 text-xs"><strong className="text-slate-500">Destinatário:</strong> {pkg.nomeDestinatario}</p>
                    <p className="text-slate-500 text-[11px]"><strong className="text-slate-400">Rastreio/NF:</strong> {pkg.rastreioNF}</p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleBaixaSubmit} className="space-y-4">
              
              {/* Prova Antifraude - Nome */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Nome de Quem Retirou *</label>
                <input
                  type="text"
                  required
                  placeholder="Nome completo de quem está levando o pacote"
                  value={quemRetirou}
                  onChange={(e) => setQuemRetirou(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400 text-slate-900 font-semibold"
                />
              </div>

              {/* Prova Antifraude - Foto do comprovante ou da pessoa */}
              <CameraCapture
                label="Foto de Quem Retirou (Prova Antifraude)"
                onCapture={(data) => setFotoRetiradaUrl(data)}
              />

              <button
                type="submit"
                id="btn-baixar-encomenda-submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:bg-slate-300 text-white text-sm font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? "Efetuando Baixa..." : "Finalizar Entrega (Baixar)"}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-3.5 min-h-64 shadow-xs">
            <ShieldCheck className="w-12 h-12 stroke-1 text-blue-600/30 animate-pulse" />
            <p className="max-w-xs font-normal text-slate-500 leading-relaxed">Digite uma unidade à esquerda para carregar e anexar todas as suas encomendas pendentes para baixa conjunta imediata.</p>
          </div>
        )}
      </div>

      {/* HISTÓRICO DE MOVIMENTAÇÃO DE ENCOMENDAS (Pendente e Retiradas) */}
      <div className="col-span-12 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6 mt-8" id="historico-movimentacao-encomendas">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-800 font-display flex items-center gap-2">
              <History className="w-5 h-5 text-blue-600" />
              Histórico de Movimentação de Encomendas
            </h3>
            <p className="text-xs text-slate-400 font-normal">Consulta rápida de pacotes pendentes na portaria e baixas concluídas</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                filterStatus === 'all' 
                  ? 'bg-slate-900 text-white shadow-xs' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setFilterStatus('Pendente')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                filterStatus === 'Pendente' 
                  ? 'bg-amber-100 text-amber-800 shadow-xs' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Pendentes
            </button>
            <button
              onClick={() => setFilterStatus('Entregue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                filterStatus === 'Entregue' 
                  ? 'bg-emerald-100 text-emerald-800 shadow-xs' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Retirados (Baixas)
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            className="w-full bg-slate-50 hover:bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-medium transition"
            placeholder="Pesquisar por ID, Lote (RE), Unidade, Nome do Destinatário ou Quem Retirou..."
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-xl">
          <table className="w-full min-w-[850px] text-left text-xs border-collapse table-auto">
            <thead>
              <tr className="bg-slate-50 text-slate-400 border-b border-slate-100 font-bold uppercase tracking-wider text-[10px]">
                <th className="p-4">ID / Lote</th>
                <th className="p-4">Morador / Unidade</th>
                <th className="p-4">Rastreio/NF</th>
                <th className="p-4">Registro (Data/Porteiro)</th>
                <th className="p-4">Status</th>
                <th className="p-4">Retirada (Quem/Foto)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.length > 0 ? (
                filteredHistory.map((pkg, idx) => {
                  const isBase64 = pkg.fotoUrl?.startsWith('data:image');
                  const isRetiradaBase64 = pkg.fotoRetiradaUrl?.startsWith('data:image');
                  return (
                    <tr key={idx} className="hover:bg-slate-50/40 transition">
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-800 font-mono">{pkg.id}</span>
                          <span className="text-slate-300">/</span>
                          <span className="font-semibold text-slate-400 font-mono text-[10px]">{pkg.reId || 'N/A'}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div>
                          <p className="font-bold text-slate-800">{pkg.nomeDestinatario}</p>
                          <span className="inline-block mt-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold px-1.5 py-0.5 rounded font-mono">
                            Apto {pkg.unidade}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 font-mono font-semibold text-slate-600 text-[11px]">
                        {pkg.rastreioNF || 'N/A'}
                      </td>
                      <td className="p-4">
                        <div className="text-slate-500 space-y-0.5">
                          <p className="font-semibold">{formatDisplayDate(pkg.dataRegistro)}</p>
                          <p className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Reg: {pkg.porteiroRegistro}
                          </p>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          pkg.status === 'Pendente'
                            ? 'bg-amber-50 text-amber-700 border border-amber-100'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                        }`}>
                          {pkg.status}
                        </span>
                      </td>
                      <td className="p-4">
                        {pkg.status === 'Entregue' ? (
                           <div className="space-y-1">
                             <p className="font-semibold text-slate-800">👤 {pkg.quemRetirou}</p>
                             <div className="flex items-center gap-2">
                               <p className="text-[10px] text-slate-400 font-mono">{formatDisplayDate(pkg.dataRetirada)}</p>
                              {pkg.fotoRetiradaUrl && !isRetiradaBase64 && (
                                <a 
                                  href={pkg.fotoRetiradaUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-0.5 font-bold text-[10px]"
                                >
                                  <ExternalLink className="w-3 h-3" /> Ver Foto
                                </a>
                              )}
                              {isRetiradaBase64 && (
                                <span className="text-[9px] text-slate-400 italic">(Foto na Planilha)</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic font-normal">Aguardando...</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-400 italic">
                    Nenhuma movimentação de encomenda encontrada para esta pesquisa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recibo e Confirmação de Retirada - WhatsApp Modal */}
      {whatsappReceipt?.visible && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-whatsapp-alera-retirada">
          <div className="bg-white text-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5 text-blue-600 font-display">
              <Smartphone className="w-5 h-5" />
              <h4 className="font-bold text-sm tracking-tight uppercase">Comprovante de Retirada Disponível</h4>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              A baixa foi registrada com sucesso na planilha Google. Para enviar o comprovante de segurança via WhatsApp, verifique o número do morador e clique no botão abaixo para disparar:
            </p>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Número de WhatsApp do Morador</label>
                <input
                  type="tel"
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold font-mono"
                  value={targetPhone}
                  onChange={(e) => setTargetPhone(e.target.value)}
                  placeholder="Ex: 11999999999"
                />
              </div>
            </div>

            {isUploadingReceiptPhoto && (
              <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-100 p-3 rounded-xl animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                <span className="font-semibold">Aguarde: Sincronizando comprovante com o Google Drive (atualizando automaticamente)...</span>
              </div>
            )}

            {syncedDeliveredPkgs.length > 0 && syncedDeliveredPkgs.some(p => p.fotoRetiradaUrl && p.fotoRetiradaUrl.includes('error_saving_photo')) && (
              <div className="flex flex-col gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-100 p-3 rounded-xl animate-in fade-in duration-200">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 animate-bounce" />
                  <span>Erro de Autorização de Comprovantes no Drive!</span>
                </div>
                <p className="leading-relaxed text-amber-700">
                  O Google Apps Script está sem permissão para salvar arquivos na pasta. Para corrigir isto e salvar as fotos perfeitamente na planilha, por favor acesse a aba <strong>"Sincronização Google"</strong> e siga o passo a passo de autorização da função <strong>"autorizarDrive"</strong>.
                </p>
              </div>
            )}

            <div className="p-4.5 bg-slate-50 text-slate-700 border border-slate-200 rounded-xl font-mono text-xs whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto select-all">
              {currentReceiptMessage}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const clean = targetPhone.replace(/\D/g, '');
                  const finalPhone = (clean.length === 10 || clean.length === 11) ? '55' + clean : clean;
                  const url = `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodeURIComponent(currentReceiptMessage)}`;
                  window.open(url, '_blank');
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <Smartphone className="w-4 h-4" /> Disparar para o WhatsApp do Morador 💬
              </button>

              <div className="flex justify-between items-center pt-2">
                <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-green-600" /> Baixa Sincronizada e Concluída
                </span>
                <button
                  type="button"
                  id="btn-close-receipt"
                  onClick={() => setWhatsappReceipt(null)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Concluir Operação
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
