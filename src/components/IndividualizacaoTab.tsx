import React, { useState, useEffect } from 'react';
import { Morador, REDiario, Encomenda } from '../types';
import CameraCapture from './Shared/CameraCapture';
import { Package, Check, Smartphone, AlertCircle, RefreshCw, Eye, Plus } from 'lucide-react';
import { getLocalDateString, formatDisplayDate, cleanPhotoUrl } from '../utils';

interface IndividualizacaoTabProps {
  reHistory: REDiario[];
  selectedREId: string;
  setSelectedREId: (reId: string) => void;
  moradores: Morador[];
  onAddMorador: (m: Morador) => Promise<{ success: boolean; error?: string; message?: string }>;
  encomendas: Encomenda[];
  onAddEncomenda: (enc: Encomenda) => Promise<{ success: boolean; fotoUrl?: string }>;
  activePorterName: string;
  scriptUrl?: string;
}

export default function IndividualizacaoTab({
  reHistory,
  selectedREId,
  setSelectedREId,
  moradores,
  onAddMorador,
  encomendas,
  onAddEncomenda,
  activePorterName,
  scriptUrl,
}: IndividualizacaoTabProps) {
  // Form fields
  const [nomeDestinatario, setNomeDestinatario] = useState('');
  const [unidade, setUnidade] = useState('');
  const [rastreioNF, setRastreioNF] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');

  // Selected RE Detail
  const activeRE = reHistory.find(r => r.id === selectedREId);
  
  // Calculate remaining volume balance for this RE
  const getRemainingBalance = () => {
    if (!activeRE) return 0;
    const registeredCount = encomendas.filter(e => e.reId === selectedREId).length;
    return Math.max(0, activeRE.quantidade - registeredCount);
  };

  const remainingCount = getRemainingBalance();

  // Flashing Alert of Pending Grouping: checks if the unit has other pending packages
  const [pendingCountForUnit, setPendingCountForUnit] = useState(0);
  useEffect(() => {
    if (unidade.trim()) {
      const count = encomendas.filter(
        e => e && e.unidade && typeof e.unidade === 'string' && e.unidade.toLowerCase() === unidade.trim().toLowerCase() && e.status === 'Pendente'
      ).length;
      setPendingCountForUnit(count);
    } else {
      setPendingCountForUnit(0);
    }
  }, [unidade, encomendas]);

  // Request Phone Modal State
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);
  const [promptPhone, setPromptPhone] = useState('');
  const [promptName, setPromptName] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  // Resident WhatsApp Broadcast Modal State
  const [whatsappBroadcast, setWhatsappBroadcast] = useState<{ 
    message: string; 
    phone: string; 
    visible: boolean;
    encomendaId?: string;
  } | null>(null);
  const [broadcastPhone, setBroadcastPhone] = useState('');

  useEffect(() => {
    if (whatsappBroadcast) {
      setBroadcastPhone(whatsappBroadcast.phone);
    } else {
      setBroadcastPhone('');
    }
  }, [whatsappBroadcast]);

  // Helper to trigger registration process
  const handleRegisterClick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedREId) {
      alert("Por favor, selecione um lote de recebimento (RE) antes.");
      return;
    }
    if (!unidade.trim() || !nomeDestinatario.trim() || !rastreioNF.trim()) {
      alert("Preencha todos os campos da etiqueta: Nome, Unidade e Rastreio/NF.");
      return;
    }

    // CRITICAL CHECK: check if the unit has a registered WhatsApp number
    const unitMoradores = moradores.filter(m => m && m.unidade && typeof m.unidade === 'string' && m.unidade.toLowerCase() === unidade.trim().toLowerCase());
    const activeMoradorWithPhone = unitMoradores.find(m => m.whatsapp && m.status === 'Ativo');

    if (!activeMoradorWithPhone) {
      // No WhatsApp registered for this unit! Ask operator to fill one.
      setPromptName(nomeDestinatario.trim());
      setShowPhonePrompt(true);
      return;
    }

    // If phone exists, proceed with immediate package registration
    await completePackageRegistration(activeMoradorWithPhone.whatsapp);
  };

  // Saves a new resident profile on-the-fly to satisfy "has phone" requirement
  const handleSavePhoneFromPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = promptPhone.replace(/\D/g, '');
    if (cleanPhone.length < 8) {
      alert("Por favor, insira um número válido.");
      return;
    }

    setIsSavingPhone(true);
    // Create new active Resident with the specified phone
    const newM: Morador = {
      unidade: unidade.trim().toUpperCase(),
      nomes: promptName,
      whatsapp: cleanPhone,
      vinculo: 'Inquilino',
      status: 'Ativo'
    };

    const res = await onAddMorador(newM);
    setIsSavingPhone(false);
    if (res.success) {
      setShowPhonePrompt(false);
      // Proceed with package registration
      await completePackageRegistration(cleanPhone);
    } else {
      alert(res.message || "Erro ao salvar telefone. Tentando prosseguir...");
      setShowPhonePrompt(false);
      await completePackageRegistration(cleanPhone);
    }
  };

  const completePackageRegistration = async (moradorPhone: string) => {
    const encId = `ENC-${Math.floor(100 + Math.random() * 900)}`;
    const todayStr = getLocalDateString();
    const timeStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const newEnc: Encomenda = {
      id: encId,
      reId: selectedREId,
      nomeDestinatario: nomeDestinatario.trim(),
      unidade: unidade.trim().toUpperCase(),
      rastreioNF: rastreioNF.trim(),
      fotoUrl: fotoUrl || "https://drive.google.com/open?id=mock_foto_drive_encomenda",
      status: 'Pendente',
      dataRegistro: `${todayStr} ${timeStr}`,
      porteiroRegistro: activePorterName || "Administrador"
    };

    const result = await onAddEncomenda(newEnc);
    if (result.success) {
      // Prefer Google Drive direct link returned by Apps Script.
      // If it is still a local base64, use a descriptive tag to avoid heavy link payloads in WhatsApp.
      const rawFotoUrl = result.fotoUrl || (newEnc.fotoUrl.startsWith('data:image') ? '[Foto Anexada no Sistema]' : newEnc.fotoUrl);
      const finalFotoUrl = cleanPhotoUrl(rawFotoUrl);

      // Build WhatsApp message for resident
      const msg = `🏢 *NEXUSCONDO | Aviso de Encomenda* 📦
*Unidade:* ${newEnc.unidade} | *Destinatário:* ${newEnc.nomeDestinatario}
*Rastreio:* ${newEnc.rastreioNF} | *Lote:* ${newEnc.reId}
📷 *Foto:* ${finalFotoUrl}
*Registro:* ${newEnc.porteiroRegistro} | ${formatDisplayDate(newEnc.dataRegistro)}.`;

      setWhatsappBroadcast({ message: msg, phone: moradorPhone, visible: true, encomendaId: encId });

      // Reset inputs
      setNomeDestinatario('');
      setUnidade('');
      setRastreioNF('');
      setFotoUrl('');
    } else {
      alert("Erro ao salvar encomenda.");
    }
  };

  // Find the added package to dynamically retrieve its Google Drive link if it finishes syncing!
  const syncedEnc = whatsappBroadcast ? encomendas.find(e => e.id === whatsappBroadcast.encomendaId) : null;
  const isUploadingPhoto = syncedEnc && syncedEnc.fotoUrl && syncedEnc.fotoUrl.startsWith('data:image') && scriptUrl;
  
  let currentBroadcastMessage = '';
  if (whatsappBroadcast) {
    if (syncedEnc) {
      // Check if it's still base64 or has been converted to a Drive URL
      let displayFotoUrl = '';
      if (syncedEnc.fotoUrl && !syncedEnc.fotoUrl.startsWith('data:image')) {
        displayFotoUrl = cleanPhotoUrl(syncedEnc.fotoUrl);
      } else if (!scriptUrl) {
        displayFotoUrl = '[Foto Anexada no Sistema]';
      } else {
        displayFotoUrl = '[Sincronizando foto no Google Drive...]';
      }

      currentBroadcastMessage = `🏢 *NEXUSCONDO | Aviso de Encomenda* 📦
*Unidade:* ${syncedEnc.unidade} | *Destinatário:* ${syncedEnc.nomeDestinatario}
*Rastreio:* ${syncedEnc.rastreioNF || 'N/A'} | *Lote:* ${syncedEnc.reId || 'N/A'}
📷 *Foto:* ${displayFotoUrl}
*Registro:* ${syncedEnc.porteiroRegistro} | ${formatDisplayDate(syncedEnc.dataRegistro)}.`;
    } else {
      currentBroadcastMessage = whatsappBroadcast.message;
    }
  }

  return (
    <div className="grid md:grid-cols-12 gap-8" id="individualizacao-view">
      
      {/* Coluna Esquerda: Formulário de Individualização (ENTRADA + Conferência) */}
      <div className="md:col-span-7 space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-6 font-display">
            <div className="flex items-center gap-2.5">
              <Package className="w-6 h-6 text-blue-600" />
              <h3 className="text-lg font-bold text-slate-800 font-display">2. Individualização e Triagem</h3>
            </div>
            
            {/* Seletor de RE ativo */}
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lote RE:</label>
              <select
                value={selectedREId}
                onChange={(e) => setSelectedREId(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold px-2 py-1 text-slate-700 focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
              >
                <option value="">Selecione...</option>
                {reHistory.map((re, index) => (
                  <option key={index} value={re.id}>{re.id} ({re.transportadora})</option>
                ))}
              </select>
            </div>
          </div>

          {activeRE ? (
            <div className="mb-6 flex justify-between items-center bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs">
              <div>
                <span className="font-semibold text-slate-500 block font-display uppercase text-[9px] tracking-wider">Lote Selecionado</span>
                <span className="text-slate-800 font-bold text-sm mt-0.5 block font-mono">{activeRE.id}</span>
                <span className="text-slate-500 mt-1 block font-medium">Entregador: {activeRE.entregadorNome} ({activeRE.transportadora})</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 uppercase block font-bold text-[9px] tracking-wider font-display">Saldo Restante</span>
                <span className="font-mono text-base font-bold text-blue-600 mt-0.5 block">{remainingCount} de {activeRE.quantidade} pacotes</span>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-xl text-xs text-amber-800 mb-6 flex items-start gap-2.5 leading-relaxed font-medium">
              <AlertCircle className="w-4.5 h-4.5 shrink-0 text-amber-600" />
              <div>
                <strong className="text-amber-900">Atenção:</strong> Nenhum lote de entrega (RE) está selecionado. Registre um lote na aba anterior ou selecione um acima para poder individualizar as caixas.
              </div>
            </div>
          )}

          {/* Form de conferência obrigatória */}
          <form onSubmit={handleRegisterClick} className="space-y-4" id="form-individualizacao-conferencia">
            
            {/* Foto da etiqueta da caixa */}
            <CameraCapture
              label="Fotografar Etiqueta da Encomenda"
              onCapture={(data) => setFotoUrl(data)}
            />

            {/* Nome do Destinatário */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nome do Destinatário (Conforme etiqueta) *</label>
              <input
                type="text"
                required
                placeholder="Ex: Carlos Silva"
                value={nomeDestinatario}
                onChange={(e) => setNomeDestinatario(e.target.value)}
                className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
              />
            </div>

            {/* Unidade do Morador */}
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Unidade do Morador *</label>
              <input
                type="text"
                required
                placeholder="Ex: 1605A ou 101"
                value={unidade}
                onChange={(e) => setUnidade(e.target.value.toUpperCase())}
                className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
              />

              {/* Alerta de agrupamento instantâneo se houver outras caixas pendentes */}
              {pendingCountForUnit > 0 && (
                <div className="mt-3 p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5 animate-pulse font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    <strong className="text-amber-900">Aviso de Agrupamento:</strong> Esta unidade já possui <strong className="text-amber-900">{pendingCountForUnit}</strong> pacotes pendentes de outros dias. Junte este novo pacote aos anteriores!
                  </span>
                </div>
              )}
            </div>

            {/* Rastreio ou Nota Fiscal */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Código de Rastreio / Nota Fiscal *</label>
              <input
                type="text"
                required
                placeholder="Ex: BR123456789BR ou NF-3401"
                value={rastreioNF}
                onChange={(e) => setRastreioNF(e.target.value)}
                className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
              />
            </div>

            {/* Confirm Details Buttons */}
            <div className="pt-2">
              <button
                type="submit"
                id="btn-register-encomenda"
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" /> Registrar Encomenda e Notificar Morador
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Coluna Direita: Guia de Triagem e Pacotes Pendentes do Lote */}
      <div className="md:col-span-5 space-y-6">
        
        {/* Pacotes Registrados nesse lote */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-800 font-display">Pacotes Deste Lote</h4>
            <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 rounded-full font-bold uppercase">
              {encomendas.filter(e => e.reId === selectedREId).length} Cadastrados
            </span>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1" id="re-packages-list">
            {encomendas.filter(e => e.reId === selectedREId).length > 0 ? (
              encomendas
                .filter(e => e.reId === selectedREId)
                .map((enc, idx) => (
                  <div key={idx} className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl text-xs flex justify-between items-center transition hover:bg-slate-50/50">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-400 font-mono">{enc.id}</span>
                        <span className="text-slate-300">|</span>
                        <span className="bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded text-[10px] font-display">Unidade {enc.unidade}</span>
                      </div>
                      <p className="text-slate-700 mt-1 font-bold font-display">{enc.nomeDestinatario}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Rastreio: {enc.rastreioNF}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-bold text-green-700 bg-green-50 border border-green-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider font-display">
                        {enc.status}
                      </span>
                    </div>
                  </div>
                ))
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs font-medium border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                Nenhum pacote individualizado para este lote ainda.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal / Popup: Solicitar WhatsApp Ausente */}
      {showPhonePrompt && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-solicitar-whatsapp">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2.5 text-amber-600 font-display">
              <AlertCircle className="w-5 h-5" />
              <h4 className="font-bold text-slate-800 text-base">Contato Não Cadastrado</h4>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              Não existe nenhum morador com número de WhatsApp cadastrado para a <strong className="text-slate-700">Unidade {unidade}</strong>. 
              Por favor, insira o número do destinatário para que possamos enviar as notificações de encomenda:
            </p>

            <form onSubmit={handleSavePhoneFromPrompt} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Nome do Morador</label>
                <input
                  type="text"
                  required
                  value={promptName}
                  onChange={(e) => setPromptName(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Número de WhatsApp (Com DDD) *</label>
                <input
                  type="tel"
                  required
                  placeholder="Ex: 11999999999"
                  value={promptPhone}
                  onChange={(e) => setPromptPhone(e.target.value)}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowPhonePrompt(false)}
                  className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  id="btn-save-whatsapp-prompt"
                  disabled={isSavingPhone}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  {isSavingPhone ? "Gravando..." : "Salvar e Continuar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Alerta de WhatsApp de Notificação de Encomenda do Morador */}
      {whatsappBroadcast?.visible && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-whatsapp-alera-morador">
          <div className="bg-white text-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2.5 text-blue-600 font-display">
              <Smartphone className="w-5 h-5" />
              <h4 className="font-bold text-sm tracking-tight uppercase">Aviso de Encomenda Disponível</h4>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              O pacote foi registrado com sucesso na planilha Google. Para enviar a notificação via WhatsApp, verifique o número do morador e clique no botão abaixo para disparar:
            </p>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Número de WhatsApp do Morador</label>
                <input
                  type="tel"
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold font-mono font-medium"
                  value={broadcastPhone}
                  onChange={(e) => setBroadcastPhone(e.target.value)}
                  placeholder="Ex: 11999999999"
                />
              </div>
            </div>

            {isUploadingPhoto && (
              <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-100 p-3 rounded-xl animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                <span className="font-semibold">Aguarde: Sincronizando foto com o Google Drive (atualizando automaticamente)...</span>
              </div>
            )}

            {syncedEnc && syncedEnc.fotoUrl && syncedEnc.fotoUrl.includes('error_saving_photo') && (
              <div className="flex flex-col gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-100 p-3 rounded-xl animate-in fade-in duration-200">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 animate-bounce" />
                  <span>Erro de Autorização de Fotos no Drive!</span>
                </div>
                <p className="leading-relaxed text-amber-700">
                  O Google Apps Script está sem permissão para salvar arquivos na pasta. Para corrigir isto e salvar as fotos perfeitamente na planilha, por favor acesse a aba <strong>"Sincronização Google"</strong> e siga o passo a passo de autorização da função <strong>"autorizarDrive"</strong>.
                </p>
              </div>
            )}

            <div className="p-4.5 bg-slate-50 text-slate-700 border border-slate-200 rounded-xl font-mono text-xs whitespace-pre-line leading-relaxed select-all">
              {currentBroadcastMessage}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const clean = broadcastPhone.replace(/\D/g, '');
                  const finalPhone = (clean.length === 10 || clean.length === 11) ? '55' + clean : clean;
                  const url = `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodeURIComponent(currentBroadcastMessage)}`;
                  window.open(url, '_blank');
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <Smartphone className="w-4 h-4" /> Disparar para o WhatsApp do Morador 💬
              </button>

              <div className="flex justify-between items-center pt-2">
                <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-green-600" /> Sincronizado e Disponível
                </span>
                <button
                  type="button"
                  id="btn-close-resident-alert"
                  onClick={() => setWhatsappBroadcast(null)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Concluir e Voltar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
