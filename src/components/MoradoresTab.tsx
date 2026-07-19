import React, { useState } from 'react';
import { Morador } from '../types';
import { Search, Plus, Upload, Download, AlertTriangle, CheckCircle, Trash2, Edit2, Users, Phone } from 'lucide-react';

interface MoradoresTabProps {
  moradores: Morador[];
  onAddMorador: (morador: Morador) => Promise<{ success: boolean; error?: string; message?: string }>;
  onImportLote: (moradores: Morador[]) => Promise<{ success: boolean; importados: number; duplicados: number }>;
  onDeleteMorador?: (unidade: string, nomes: string) => void;
}

export default function MoradoresTab({ moradores, onAddMorador, onImportLote, onDeleteMorador }: MoradoresTabProps) {
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  
  // Form state
  const [unidade, setUnidade] = useState('');
  const [nomes, setNomes] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [vinculo, setVinculo] = useState<Morador['vinculo']>('Proprietário');
  const [status, setStatus] = useState<Morador['status']>('Ativo');
  
  // UI States
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Filter moradores by search query (Optimized by Unit)
  const filteredMoradores = moradores.filter((m) => {
    if (!searchQuery) return false; // Default: show nothing or type to search
    return m && m.unidade && typeof m.unidade === 'string' && m.unidade.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // Handle manual saving
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!unidade.trim() || !nomes.trim() || !whatsapp.trim()) {
      setErrorMsg("Todos os campos são obrigatórios.");
      return;
    }

    // Clean phone number format
    const cleanPhone = whatsapp.replace(/\D/g, '');
    if (cleanPhone.length < 8) {
      setErrorMsg("Por favor, insira um número de WhatsApp válido (Ex: 11999999999).");
      return;
    }

    setIsSubmitting(true);
    const newMorador: Morador = {
      unidade: unidade.trim().toUpperCase(),
      nomes: nomes.trim(),
      whatsapp: cleanPhone,
      vinculo,
      status
    };

    try {
      const result = await onAddMorador(newMorador);
      if (result.success) {
        setSuccessMsg(`Morador ${newMorador.nomes} cadastrado com sucesso!`);
        // Reset form
        setUnidade('');
        setNomes('');
        setWhatsapp('');
        setVinculo('Proprietário');
        setStatus('Ativo');
      } else {
        setErrorMsg(result.message || "Erro ao salvar morador.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Falha de conexão com o servidor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Download Modelo CSV
  const handleDownloadModel = () => {
    const headers = "Unidade,Nomes,WhatsApp,Vinculo,Status\n";
    const exampleRows = 
      "101,Carlos Silva,11999999999,Proprietário,Ativo\n" +
      "101,Ana Silva,11988888888,Dependente,Ativo\n" +
      "1605A,Juliana Santos,21977777777,Inquilino,Ativo\n" +
      "1605A,Maria Souza,21966666666,Funcionário do Lar,Ativo\n";
    
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent(headers + exampleRows);
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", "modelo_moradores_nexuscondo.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV file parser and upload handler
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsImporting(true);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const text = evt.target?.result as string;
        const lines = text.split(/\r?\n/);
        if (lines.length <= 1) {
          setErrorMsg("O arquivo CSV está vazio.");
          setIsImporting(false);
          return;
        }

        const importedMoradores: Morador[] = [];
        
        // Parse CSV Lines
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          
          // Simple split by comma or semicolon (supporting different CSV configurations)
          const separator = line.includes(';') ? ';' : ',';
          const cols = line.split(separator).map(col => col.replace(/^["']|["']$/g, '').trim());

          if (cols.length < 5) continue; // Skip incomplete lines

          const mUnidade = cols[0].toUpperCase();
          const mNome = cols[1];
          const mPhone = cols[2].replace(/\D/g, '');
          let mVinculo = cols[3] as Morador['vinculo'];
          let mStatus = cols[4] as Morador['status'];

          // Fallbacks for Vinculo and Status
          if (!['Proprietário', 'Inquilino', 'Dependente', 'Funcionário do Lar'].includes(mVinculo)) {
            mVinculo = 'Inquilino';
          }
          if (!['Ativo', 'Inativo'].includes(mStatus)) {
            mStatus = 'Ativo';
          }

          if (mUnidade && mNome && mPhone) {
            importedMoradores.push({
              unidade: mUnidade,
              nomes: mNome,
              whatsapp: mPhone,
              vinculo: mVinculo,
              status: mStatus
            });
          }
        }

        if (importedMoradores.length === 0) {
          setErrorMsg("Nenhum dado válido de morador foi encontrado no CSV.");
          setIsImporting(false);
          return;
        }

        // Call the parent handler
        const res = await onImportLote(importedMoradores);
        if (res.success) {
          setSuccessMsg(`Sucesso! Importados: ${res.importados} moradores. Ignorados por duplicidade: ${res.duplicados}.`);
        } else {
          setErrorMsg("Erro ao salvar os moradores importados.");
        }
      } catch (err: any) {
        setErrorMsg("Erro ao processar o arquivo CSV. Verifique a codificação.");
      } finally {
        setIsImporting(false);
        // Clear input
        e.target.value = '';
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  return (
    <div className="grid md:grid-cols-12 gap-8" id="moradores-tab-view">
      
      {/* Coluna Esquerda: Busca de Moradores e Resultados (Mobile-Friendly) */}
      <div className="md:col-span-7 space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-2.5 mb-4 font-display">
            <Search className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800">Busca Otimizada por Unidade</h3>
          </div>
          
          <p className="text-slate-500 text-xs mb-5 leading-relaxed font-normal">
            Digite a <strong className="text-slate-700 font-semibold">Unidade</strong> para listar imediatamente todos os moradores atrelados a ela, facilitando a identificação e confirmação visual na portaria.
          </p>

          <div className="relative">
            <input
              type="text"
              id="search-unit-input"
              placeholder="Digite a Unidade (Ex: 1605A ou 101)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50/60 border border-slate-200 text-slate-900 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400 font-medium"
            />
            <Search className="absolute left-3.5 top-4 w-4 h-4 text-slate-400" />
          </div>

          {/* Resultados da Busca */}
          {searchQuery && (
            <div className="mt-6 space-y-3" id="search-results-list">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-display">
                Resultados para Unidade "{searchQuery.toUpperCase()}" ({filteredMoradores.length})
              </span>

              {filteredMoradores.length > 0 ? (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {filteredMoradores.map((m, idx) => (
                    <div 
                      key={idx} 
                      className={`p-4 rounded-xl border flex items-center justify-between transition-all gap-2 ${
                        m.status === 'Ativo' 
                          ? 'bg-slate-50/40 border-slate-200 hover:border-blue-200 hover:bg-slate-50' 
                          : 'bg-slate-50/20 border-slate-100 opacity-60'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                            {m.unidade}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded font-medium uppercase tracking-wider ${
                            m.status === 'Ativo' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {m.status}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-800 text-sm font-display">{m.nomes}</h4>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                          <span className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-slate-400" /> {m.vinculo}
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" /> {m.whatsapp}
                          </span>
                        </div>
                      </div>
                      
                      {onDeleteMorador && (
                        <button
                          type="button"
                          onClick={() => onDeleteMorador(m.unidade, m.nomes)}
                          className="p-2 text-slate-400 hover:text-red-500 rounded-lg hover:bg-white border border-transparent hover:border-slate-100 transition shadow-xs"
                          title="Remover morador"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-slate-400 text-xs font-medium border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  Nenhum morador cadastrado encontrado para a unidade inserida.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Informações Gerais do Condomínio (Status) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex items-center justify-between shadow-xs">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-display">Banco de Dados Local</span>
            <h4 className="text-sm font-semibold text-slate-700">Total de Moradores Cadastrados</h4>
          </div>
          <div className="bg-blue-50 text-blue-700 font-mono text-lg font-bold px-4.5 py-1.5 rounded-lg border border-blue-100">
            {moradores.length}
          </div>
        </div>
      </div>

      {/* Coluna Direita: Cadastro Manual & Importação de Planilha */}
      <div className="md:col-span-5 space-y-6">
        
        {/* Formulário Manual */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-2.5 mb-4 font-display">
            <Plus className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800">Cadastro Manual</h3>
          </div>

          <form onSubmit={handleSave} className="space-y-4" id="form-cadastro-morador">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Unidade *</label>
              <input
                type="text"
                required
                placeholder="Ex: 1605A ou 102"
                value={unidade}
                onChange={(e) => setUnidade(e.target.value)}
                className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nome Completo *</label>
              <input
                type="text"
                required
                placeholder="Ex: Carlos Silva"
                value={nomes}
                onChange={(e) => setNomes(e.target.value)}
                className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">WhatsApp *</label>
              <input
                type="tel"
                required
                placeholder="Ex: 11999999999 (Apenas números)"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all placeholder-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Vínculo *</label>
                <select
                  value={vinculo}
                  onChange={(e) => setVinculo(e.target.value as Morador['vinculo'])}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="Proprietário">Proprietário</option>
                  <option value="Inquilino">Inquilino</option>
                  <option value="Dependente">Dependente</option>
                  <option value="Funcionário do Lar">Funcionário do Lar</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Status *</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Morador['status'])}
                  className="w-full bg-slate-50/60 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="Ativo">Ativo</option>
                  <option value="Inativo">Inativo</option>
                </select>
              </div>
            </div>

            {/* Error or Success alerts */}
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-100 text-red-700 text-xs flex items-start gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-xl bg-green-50 border border-green-100 text-green-800 text-xs flex items-start gap-2 font-medium">
                <CheckCircle className="w-4 h-4 shrink-0 text-green-500" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              id="btn-save-morador"
              disabled={isSubmitting}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              {isSubmitting ? "Gravando..." : "Salvar Morador"}
            </button>
          </form>
        </div>

        {/* Cadastro em Lote (Aceleração de Implantação) */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center gap-2.5 font-display">
            <Upload className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800">Cadastro em Lote (CSV)</h3>
          </div>

          <p className="text-slate-500 text-xs leading-relaxed font-normal">
            Ideal para novos condomínios. Faça o download da planilha modelo, preencha as colunas com até centenas de moradores de uma vez, e envie o arquivo de volta para importação imediata.
          </p>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              id="btn-download-model"
              onClick={handleDownloadModel}
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Baixar Planilha Modelo (.csv)
            </button>

            <label className="flex items-center justify-center gap-2 w-full py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-300 cursor-pointer transition-all shadow-xs">
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>{isImporting ? "Injetando dados..." : "Anexar Planilha Preenchida"}</span>
              <input 
                type="file" 
                accept=".csv" 
                disabled={isImporting}
                onChange={handleCSVUpload} 
                className="hidden" 
              />
            </label>
          </div>
        </div>

      </div>

    </div>
  );
}
