import React, { useState, useEffect } from 'react';
import { Entregador, REDiario } from '../types';
import { Truck, Plus, CheckCircle, ArrowRight, Smartphone, ShieldCheck, HelpCircle } from 'lucide-react';
import { getLocalDateString, normalizeDateToYYYYMMDD } from '../utils';

interface RecebimentoTabProps {
  entregadores: Entregador[];
  onAddEntregador: (ent: Entregador) => Promise<boolean>;
  onAddRE: (re: REDiario) => Promise<boolean>;
  reHistory: REDiario[];
  onSelectREForIndividualization: (reId: string) => void;
  activePorterName: string;
}

export default function RecebimentoTab({
  entregadores,
  onAddEntregador,
  onAddRE,
  reHistory,
  onSelectREForIndividualization,
  activePorterName,
}: RecebimentoTabProps) {
  // Form states
  const [nomeBusca, setNomeBusca] = useState('');
  const [documento, setDocumento] = useState('');
  const [transportadora, setTransportadora] = useState('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [showNewEntregadorForm, setShowNewEntregadorForm] = useState(false);

  // New entregador form fields
  const [newNome, setNewNome] = useState('');
  const [newDoc, setNewDoc] = useState('');
  const [newTransp, setNewTransp] = useState('');

  // Autocomplete state
  const [suggestions, setSuggestions] = useState<Entregador[]>([]);
  const [selectedEntregador, setSelectedEntregador] = useState<Entregador | null>(null);

  // Success alert
  const [whatsappAlert, setWhatsappAlert] = useState<{ message: string; visible: boolean } | null>(null);

  const [mgmtPhone, setMgmtPhone] = useState(() => {
    return localStorage.getItem('nexus_mgmt_phone') || '';
  });

  // Trigger search on typing Name and auto-select if exact match
  useEffect(() => {
    const searchVal = nomeBusca.trim().toLowerCase();
    if (searchVal.length >= 2) {
      const filtered = entregadores.filter(e => 
        e && e.nome && typeof e.nome === 'string' && e.nome.toLowerCase().includes(searchVal)
      );
      setSuggestions(filtered);

      // Try to find exact match
      const exactMatch = entregadores.find(e => 
        e && e.nome && typeof e.nome === 'string' && e.nome.trim().toLowerCase() === searchVal
      );
      if (exactMatch && (!selectedEntregador || selectedEntregador.nome.toLowerCase() !== exactMatch.nome.toLowerCase())) {
        setSelectedEntregador(exactMatch);
        setDocumento(exactMatch.documento);
        setTransportadora(exactMatch.transportadora);
      }
    } else {
      setSuggestions([]);
    }
  }, [nomeBusca, entregadores, selectedEntregador]);

  // Select known entregador
  const handleSelectSuggestion = (ent: Entregador) => {
    setSelectedEntregador(ent);
    setNomeBusca(ent.nome);
    setDocumento(ent.documento);
    setTransportadora(ent.transportadora);
    setSuggestions([]);
  };

  // Add new delivery person to DB and auto-fill
  const handleCreateEntregador = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNome.trim() || !newDoc.trim() || !newTransp.trim()) return;

    const newEnt: Entregador = {
      nome: newNome.trim(),
      documento: newDoc.trim(),
      transportadora: newTransp.trim()
    };

    const success = await onAddEntregador(newEnt);
    if (success) {
      // Auto fill main form
      setSelectedEntregador(newEnt);
      setNomeBusca(newEnt.nome);
      setDocumento(newEnt.documento);
      setTransportadora(newEnt.transportadora);
      setShowNewEntregadorForm(false);
      // Reset inputs
      setNewNome('');
      setNewDoc('');
      setNewTransp('');
    }
  };

  // Calculate next sequential RE-XX ID for today
  const getNextREId = () => {
    const today = getLocalDateString();
    const todayREs = reHistory.filter(re => {
      if (!re || !re.data) return false;
      return normalizeDateToYYYYMMDD(re.data) === today;
    });
    const count = todayREs.length + 1;
    return `RE-${count.toString().padStart(2, '0')}`;
  };

  // Save the RE Receipt
  const handleSaveRE = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeBusca.trim() || !documento.trim() || !transportadora.trim() || quantidade < 1) {
      alert("Preencha todos os campos do entregador e a quantidade.");
      return;
    }

    const reId = getNextREId();
    const todayStr = getLocalDateString();
    const timeStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const newRE: REDiario = {
      id: reId,
      data: todayStr,
      entregadorNome: nomeBusca,
      documento,
      transportadora,
      quantidade,
      timestamp: `${todayStr} às ${timeStr}`
    };

    const success = await onAddRE(newRE);
    if (success) {
      // Build WhatsApp simulated notification message
      const msg = `🏢 *NEXUSCONDO | Nova Entrega Registrada*
📦 *Registro:* ${reId} | *Data:* ${todayStr}
🚚 *Entregador:* ${nomeBusca} | *DOC:* ${documento} | *Transportadora:* ${transportadora}
📦 *Quantidade:* ${quantidade} pacotes.`;

      setWhatsappAlert({ message: msg, visible: true });
      
      // Auto select this RE for immediate individualization stage
      onSelectREForIndividualization(reId);

      // Reset form
      setNomeBusca('');
      setDocumento('');
      setTransportadora('');
      setQuantidade(1);
      setSelectedEntregador(null);
    }
  };

  return (
    <div className="grid md:grid-cols-12 gap-8" id="recebimento-re-view">
      
      {/* Coluna Esquerda: Formulário de Recebimento de Entrega */}
      <div className="md:col-span-7 space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-2 font-display">
            <Truck className="w-6 h-6 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800">1. Recebimento de Entrega (RE)</h3>
          </div>
          <p className="text-slate-500 text-xs mb-6 leading-relaxed">
            Inicie o fluxo de triagem de encomendas agrupando o recebimento por entregador. Isso reduz a fila na portaria.
          </p>

          <form onSubmit={handleSaveRE} className="space-y-4" id="form-re-recebimento">
            
            {/* Próximo ID Sequencial e Data (Calculado Automático) */}
            <div className="flex gap-4 p-4.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-display">ID de Registro</span>
                <span className="font-mono text-base font-bold text-blue-600">{getNextREId()}</span>
              </div>
              <div className="flex-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-display">Data</span>
                <span className="font-mono text-xs font-semibold text-slate-700">{new Date().toLocaleDateString('pt-BR')}</span>
              </div>
              <div className="flex-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-display">Operador</span>
                <span className="text-xs font-semibold text-slate-700 truncate block">{activePorterName || "Administrador"}</span>
              </div>
            </div>

            {/* Nome do Entregador com Autocompletação */}
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nome do Entregador *</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    required
                    placeholder="Comece a digitar o nome do entregador..."
                    value={nomeBusca}
                    onChange={(e) => {
                      setNomeBusca(e.target.value);
                      if (selectedEntregador && e.target.value !== selectedEntregador.nome) {
                        setSelectedEntregador(null);
                        setDocumento('');
                        setTransportadora('');
                      }
                    }}
                    className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                  />
                  {/* Suggestions list dropdown */}
                  {suggestions.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto">
                      {suggestions.map((ent, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectSuggestion(ent)}
                          className="w-full text-left px-4 py-3 text-xs hover:bg-slate-50 transition border-b border-slate-100 last:border-b-0 flex justify-between items-center cursor-pointer"
                        >
                          <span className="font-semibold text-slate-800">{ent.nome}</span>
                          <span className="text-slate-400 font-mono text-[10px]">{ent.transportadora} | DOC: {ent.documento}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  id="btn-cadastrar-entregador-modal"
                  onClick={() => setShowNewEntregadorForm(true)}
                  className="px-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 transition shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-600" /> Novo Cadastro
                </button>
              </div>
            </div>

            {/* Documento e Transportadora (Autocompletados ou preenchidos automaticamente) */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Documento (RG/CPF) *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: 12.345.678-9"
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Transportadora *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Correios, DHL, Mercado Livre"
                  value={transportadora}
                  onChange={(e) => setTransportadora(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>
            </div>

            {/* Quantidade de pacotes */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Quantidade de Volumes/Pacotes *</label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="1"
                  required
                  value={quantidade}
                  onChange={(e) => setQuantidade(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-24 bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all"
                />
                <span className="text-xs text-slate-400 font-medium">
                  Pacotes entregues por este entregador sob este lote de entrada.
                </span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              id="btn-save-re"
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Truck className="w-4 h-4" /> Registrar Lote e Ir para Individualização
            </button>
          </form>
        </div>
      </div>

      {/* Coluna Direita: Registro de Entregadores Cadastrados (ou Histórico das REs de hoje) */}
      <div className="md:col-span-5 space-y-6">
        
        {/* Histórico das REs de Hoje */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-800 font-display">Histórico de Hoje</h4>
            <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 rounded-full font-mono font-bold uppercase">
              {reHistory.filter(re => re && re.data && normalizeDateToYYYYMMDD(re.data) === getLocalDateString()).length} Lotes
            </span>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1" id="re-history-list">
            {reHistory.length > 0 ? (
              reHistory.map((re, index) => (
                <div key={index} className="p-3.5 bg-slate-50 hover:bg-slate-50/30 border border-slate-100 rounded-xl transition flex items-center justify-between text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-slate-400">{re.id}</span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-800 font-semibold">{re.transportadora}</span>
                    </div>
                    <p className="text-slate-600 text-[11px] mt-0.5 font-medium">
                      {re.entregadorNome} ({re.quantidade} pacotes)
                    </p>
                    <p className="text-[9px] text-slate-400 mt-1 font-medium">{re.timestamp}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectREForIndividualization(re.id)}
                    className="p-2 text-blue-600 hover:text-white hover:bg-blue-600 bg-white border border-slate-200 rounded-lg hover:border-blue-600 transition shadow-xs cursor-pointer"
                    title="Registrar pacotes deste lote"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs font-medium border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                Nenhum lote registrado hoje ainda.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal / Overlay: Cadastrar Novo Entregador */}
      {showNewEntregadorForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-cadastrar-entregador">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-2.5 border-b border-slate-100">
              <h4 className="font-bold text-slate-800 text-base font-display">Cadastrar Novo Entregador</h4>
              <button
                type="button"
                onClick={() => setShowNewEntregadorForm(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEntregador} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Nome Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Nome do entregador"
                  value={newNome}
                  onChange={(e) => setNewNome(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Documento (RG/CPF) *</label>
                <input
                  type="text"
                  required
                  placeholder="Apenas números ou formatado"
                  value={newDoc}
                  onChange={(e) => setNewDoc(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Transportadora *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: DHL, Mercado Livre, Loggi"
                  value={newTransp}
                  onChange={(e) => setNewTransp(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewEntregadorForm(false)}
                  className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  id="btn-confirm-save-entregador"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Salvar Entregador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Alerta de WhatsApp de Recebimento de Lote */}
      {whatsappAlert?.visible && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-whatsapp-alerta-re">
          <div className="bg-white text-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-2.5 text-blue-600 font-display">
              <Smartphone className="w-5 h-5" />
              <h4 className="font-bold text-sm tracking-tight uppercase">Comprovante de Lote Disponível</h4>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              O lote foi salvo com sucesso na planilha Google. Para enviar a notificação via WhatsApp, verifique o número do setor de gestão e clique no botão abaixo para disparar:
            </p>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Número de WhatsApp do Setor de Gestão</label>
                <input
                  type="tel"
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold font-mono font-medium"
                  value={mgmtPhone}
                  onChange={(e) => {
                    setMgmtPhone(e.target.value);
                    localStorage.setItem('nexus_mgmt_phone', e.target.value);
                  }}
                  placeholder="Ex: 11999999999"
                />
              </div>
            </div>

            <div className="p-4.5 bg-slate-50 text-slate-700 border border-slate-200 rounded-xl font-mono text-xs whitespace-pre-line leading-relaxed select-all">
              {whatsappAlert.message}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const clean = mgmtPhone.replace(/\D/g, '');
                  const finalPhone = (clean.length === 10 || clean.length === 11) ? '55' + clean : clean;
                  const url = `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodeURIComponent(whatsappAlert.message)}`;
                  window.open(url, '_blank');
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <Smartphone className="w-4 h-4" /> Disparar para o WhatsApp da Gestão 💬
              </button>

              <div className="flex justify-between items-center pt-2">
                <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-green-600" /> Sincronizado e Disponível
                </span>
                <button
                  type="button"
                  id="btn-close-re-alert"
                  onClick={() => setWhatsappAlert(null)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Ir para Triagem (Individualização)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
