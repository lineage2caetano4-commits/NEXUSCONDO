import React, { useState, useEffect } from 'react';
import { Morador, Entregador, REDiario, Encomenda } from './types';
import DashboardStats from './components/DashboardStats';
import MoradoresTab from './components/MoradoresTab';
import RecebimentoTab from './components/RecebimentoTab';
import IndividualizacaoTab from './components/IndividualizacaoTab';
import EntregaTab from './components/EntregaTab';
import AppsScriptTab from './components/AppsScriptTab';
import { getLocalDateString } from './utils';
import { 
  Building2, Users, Truck, Package, ShieldCheck, Settings, 
  User, RefreshCw, AlertCircle, CheckCircle2, ChevronRight, HelpCircle
} from 'lucide-react';

// PRELOADED MOCK DATA FOR DEMO & LOCAL SANDBOX MODE
const MOCK_MORADORES: Morador[] = [
  { unidade: "101", nomes: "Carlos Silva", whatsapp: "5511999999999", vinculo: "Proprietário", status: "Ativo" },
  { unidade: "101", nomes: "Ana Silva", whatsapp: "5511988888888", vinculo: "Dependente", status: "Ativo" },
  { unidade: "1605A", nomes: "Juliana Santos", whatsapp: "5521977777777", vinculo: "Inquilino", status: "Ativo" },
  { unidade: "1605A", nomes: "Maria Souza", whatsapp: "5521966666666", vinculo: "Funcionário do Lar", status: "Ativo" },
  { unidade: "120B", nomes: "Roberto Nunes", whatsapp: "5511955555555", vinculo: "Proprietário", status: "Ativo" },
  { unidade: "302", nomes: "Fernando Lima", whatsapp: "5511944444444", vinculo: "Inquilino", status: "Ativo" }
];

const MOCK_ENTREGADORES: Entregador[] = [
  { nome: "José Correia", documento: "44.223.112-X", transportadora: "Correios" },
  { nome: "Marcos Souza", documento: "12.876.543-2", transportadora: "DHL" },
  { nome: "Sandra Lima", documento: "33.112.223-4", transportadora: "Mercado Livre" }
];

const MOCK_RES: REDiario[] = [
  { 
    id: "RE-01", 
    data: getLocalDateString(), 
    entregadorNome: "José Correia", 
    documento: "44.223.112-X", 
    transportadora: "Correios", 
    quantidade: 3, 
    timestamp: `${getLocalDateString()} às 09:30` 
  }
];

const MOCK_ENCOMENDAS: Encomenda[] = [
  {
    id: "ENC-101",
    reId: "RE-01",
    nomeDestinatario: "Carlos Silva",
    unidade: "101",
    rastreioNF: "BR776611223BR",
    fotoUrl: "https://images.unsplash.com/photo-1566241477600-ac026ad43874?w=400&auto=format&fit=crop&q=60",
    status: "Pendente",
    dataRegistro: `${getLocalDateString()} 09:35`,
    porteiroRegistro: "Cláudio Silva"
  },
  {
    id: "ENC-102",
    reId: "RE-01",
    nomeDestinatario: "Juliana Santos",
    unidade: "1605A",
    rastreioNF: "NF-8902",
    fotoUrl: "https://images.unsplash.com/photo-1566241477600-ac026ad43874?w=400&auto=format&fit=crop&q=60",
    status: "Pendente",
    dataRegistro: `${getLocalDateString()} 09:40`,
    porteiroRegistro: "Cláudio Silva"
  }
];

export default function App() {
  // Navigation & Porter name
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [activePorterName, setActivePorterName] = useState<string>('Cláudio Portaria');
  
  // Script URL for Google Apps Script Web App Integration
  const [scriptUrl, setScriptUrl] = useState<string>(() => {
    return localStorage.getItem('nexuscondo_script_url') || '';
  });

  // Google Drive Folder ID/URL for custom photo saving
  const [driveFolderId, setDriveFolderId] = useState<string>(() => {
    return localStorage.getItem('nexuscondo_drive_folder_id') || '';
  });

  // Handler to save Google Drive Folder ID
  const handleSetDriveFolderId = (id: string) => {
    setDriveFolderId(id);
    localStorage.setItem('nexuscondo_drive_folder_id', id);
  };

  // State managers
  const [moradores, setMoradores] = useState<Morador[]>([]);
  const [entregadores, setEntregadores] = useState<Entregador[]>([]);
  const [reHistory, setReHistory] = useState<REDiario[]>([]);
  const [encomendas, setEncomendas] = useState<Encomenda[]>([]);
  const [selectedREId, setSelectedREId] = useState<string>('');

  // Status Alerts
  const [syncStatus, setSyncStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  // Save Apps Script URL to localStorage
  const handleSetScriptUrl = (url: string) => {
    setScriptUrl(url);
    localStorage.setItem('nexuscondo_script_url', url);
    if (!url) {
      setSyncStatus('idle');
      setSyncMessage('');
    }
  };

  // Load Initial Data: from Google Sheets if connected, or from localStorage / Mock data
  const loadData = async (targetUrl = scriptUrl) => {
    if (targetUrl) {
      setSyncStatus('loading');
      setSyncMessage('Sincronizando com a Planilha Google...');
      try {
        // Appending cache-busting timestamp
        const res = await fetch(`${targetUrl}?action=getAll&_t=${Date.now()}`);
        const result = await res.json();
        
        if (result.success && result.data) {
          // Normalize moradores keys to guarantee lowercase fields match the app's types
          const rawMoradores = result.data.moradores || [];
          const normalizedMoradores = rawMoradores.map((m: any) => ({
            unidade: String(m.unidade || m.Unidade || m.UNIDADE || '').trim(),
            nomes: String(m.nomes || m.Nomes || m.NOMES || '').trim(),
            whatsapp: String(m.whatsapp || m.WhatsApp || m.Whatsapp || m.WHATSAPP || '').trim(),
            vinculo: (m.vinculo || m.Vínculo || m.Vinculo || m.VINCULO || 'Proprietário'),
            status: (m.status || m.Status || m.STATUS || 'Ativo')
          }));

          // Normalize entregadores keys
          const rawEntregadores = result.data.entregadores || [];
          const normalizedEntregadores = rawEntregadores.map((e: any) => ({
            nome: String(e.nome || e.Nome || e.NOME || '').trim(),
            documento: String(e.documento || e.Documento || e.DOCUMENTO || '').trim(),
            transportadora: String(e.transportadora || e.Transportadora || e.TRANSPORTADORA || '').trim()
          }));

          // Normalize reHistory keys
          const rawRE = result.data.reDiario || [];
          const normalizedRE = rawRE.map((re: any) => ({
            id: String(re.id || re.Id || re.ID || ''),
            data: String(re.data || re.Data || ''),
            entregadorNome: String(re.entregadorNome || re.EntregadorNome || re.nome || re.Nome || re.NOME || ''),
            documento: String(re.documento || re.Documento || re.DOCUMENTO || ''),
            transportadora: String(re.transportadora || re.Transportadora || re.TRANSPORTADORA || ''),
            quantidade: Number(re.quantidade || re.Quantidade || re.QUANTIDADE || 1),
            timestamp: String(re.timestamp || re.Timestamp || re.TIMESTAMP || '')
          }));

          // Normalize encomendas keys
          const rawEncomendas = result.data.encomendas || [];
          const normalizedEncomendas = rawEncomendas.map((e: any) => ({
            id: String(e.id || e.Id || e.ID || ''),
            reId: String(e.reId || e.ReId || e.REId || ''),
            nomeDestinatario: String(e.nomeDestinatario || e.NomeDestinatario || ''),
            unidade: String(e.unidade || e.Unidade || e.UNIDADE || ''),
            rastreioNF: String(e.rastreioNF || e.RastreioNF || ''),
            fotoUrl: String(e.fotoUrl || e.FotoUrl || ''),
            status: (e.status || e.Status || e.STATUS || 'Pendente'),
            dataRegistro: String(e.dataRegistro || e.DataRegistro || ''),
            porteiroRegistro: String(e.porteiroRegistro || e.PorteiroRegistro || ''),
            quemRetirou: String(e.quemRetirou || e.QuemRetirou || ''),
            fotoRetiradaUrl: String(e.fotoRetiradaUrl || e.FotoRetiradaUrl || ''),
            dataRetirada: String(e.dataRetirada || e.DataRetirada || ''),
            porteiroRetirada: String(e.porteiroRetirada || e.PorteiroRetirada || '')
          }));

          setMoradores(normalizedMoradores);
          setEntregadores(normalizedEntregadores);
          setReHistory(normalizedRE);
          setEncomendas(normalizedEncomendas);
          
          setSyncStatus('success');
          setSyncMessage('Sincronizado com Google Sheets.');
          
          // Select newest RE if any
          if (normalizedRE.length > 0) {
            setSelectedREId(normalizedRE[normalizedRE.length - 1].id);
          }
          return true;
        } else {
          throw new Error(result.error || "Formato de dados desconhecido.");
        }
      } catch (err: any) {
        console.error("Fetch error:", err);
        setSyncStatus('error');
        setSyncMessage(`Erro ao sincronizar. Usando fallback de dados locais.`);
        loadLocalFallbacks();
        return false;
      }
    } else {
      loadLocalFallbacks();
      return true;
    }
  };

  const loadLocalFallbacks = () => {
    const localMoradores = localStorage.getItem('nexus_moradores');
    const localEntregadores = localStorage.getItem('nexus_entregadores');
    const localRE = localStorage.getItem('nexus_re_diario');
    const localEncomendas = localStorage.getItem('nexus_encomendas');

    if (localMoradores) setMoradores(JSON.parse(localMoradores));
    else {
      setMoradores(MOCK_MORADORES);
      localStorage.setItem('nexus_moradores', JSON.stringify(MOCK_MORADORES));
    }

    if (localEntregadores) setEntregadores(JSON.parse(localEntregadores));
    else {
      setEntregadores(MOCK_ENTREGADORES);
      localStorage.setItem('nexus_entregadores', JSON.stringify(MOCK_ENTREGADORES));
    }

    if (localRE) setReHistory(JSON.parse(localRE));
    else {
      setReHistory(MOCK_RES);
      localStorage.setItem('nexus_re_diario', JSON.stringify(MOCK_RES));
    }

    if (localEncomendas) setEncomendas(JSON.parse(localEncomendas));
    else {
      setEncomendas(MOCK_ENCOMENDAS);
      localStorage.setItem('nexus_encomendas', JSON.stringify(MOCK_ENCOMENDAS));
    }

    // Default select RE
    const currentREs = localRE ? JSON.parse(localRE) : MOCK_RES;
    if (currentREs.length > 0) {
      setSelectedREId(currentREs[currentREs.length - 1].id);
    }
  };

  // Test the Google Apps Script Web App Connection
  const handleTestConnection = async (testUrl: string): Promise<boolean> => {
    return await loadData(testUrl);
  };

  // Trigger load on mount
  useEffect(() => {
    loadData();
  }, []);

  // Post helper
  const postToSheets = async (action: string, data: any) => {
    if (!scriptUrl) return false;
    try {
      const response = await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors', // standard Apps Script post workaround
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({ action, data })
      });
      // Due to no-cors mode, fetch won't be able to read the response. 
      // We wait briefly and then trigger a refresh to load updated sheets data.
      setTimeout(() => loadData(), 1200);
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  // 1. ADD MORADOR (with Duplicate Check)
  const handleAddMorador = async (morador: Morador): Promise<{ success: boolean; error?: string; message?: string }> => {
    // Front-end duplicate validation check: unit + name
    const alreadyExists = moradores.some(
      m => m && m.unidade && m.nomes &&
           m.unidade.trim().toLowerCase() === morador.unidade.trim().toLowerCase() && 
           m.nomes.trim().toLowerCase() === morador.nomes.trim().toLowerCase()
    );

    if (alreadyExists) {
      return { 
        success: false, 
        error: "duplicado", 
        message: `Atenção: O morador '${morador.nomes}' já está cadastrado na Unidade ${morador.unidade}. Verifique e edite se necessário.`
      };
    }

    // Try posting to Google Sheets if connected
    if (scriptUrl) {
      // We will perform a direct JSON request
      try {
        const response = await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "addMorador", data: morador })
        });
        const resJson = await response.json();
        if (resJson.success) {
          // Success, reload
          await loadData();
          return { success: true };
        } else if (resJson.error === "duplicado") {
          return { success: false, error: "duplicado", message: resJson.message };
        } else {
          throw new Error("Erro na gravação.");
        }
      } catch (e) {
        console.warn("Retrying post with fallback...", e);
        // Fallback for simple deployment
        await postToSheets("addMorador", morador);
      }
    }

    // Update locally
    const updated = [morador, ...moradores];
    setMoradores(updated);
    localStorage.setItem('nexus_moradores', JSON.stringify(updated));
    return { success: true };
  };

  // 2. IMPORT BATCH MORADORES
  const handleImportMoradoresLote = async (lista: Morador[]): Promise<{ success: boolean; importados: number; duplicados: number }> => {
    if (scriptUrl) {
      try {
        const response = await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "importMoradoresLote", data: lista })
        });
        const resJson = await response.json();
        if (resJson.success) {
          await loadData();
          return { 
            success: true, 
            importados: resJson.importados || lista.length, 
            duplicados: resJson.duplicados || 0 
          };
        }
      } catch (e) {
        console.warn(e);
        await postToSheets("importMoradoresLote", lista);
      }
    }

    // Local filter and deduplicate
    let importados = 0;
    let duplicados = 0;
    const current = [...moradores];

    lista.forEach(newM => {
      const dup = current.some(
        m => m && m.unidade && m.nomes &&
             m.unidade.trim().toLowerCase() === newM.unidade.trim().toLowerCase() && 
             m.nomes.trim().toLowerCase() === newM.nomes.trim().toLowerCase()
      );
      if (!dup) {
        current.unshift(newM);
        importados++;
      } else {
        duplicados++;
      }
    });

    setMoradores(current);
    localStorage.setItem('nexus_moradores', JSON.stringify(current));
    return { success: true, importados, duplicados };
  };

  // 3. DELETE MORADOR (Local sandbox only)
  const handleDeleteMorador = (unidade: string, nomes: string) => {
    const filtered = moradores.filter(m => !(m.unidade === unidade && m.nomes === nomes));
    setMoradores(filtered);
    localStorage.setItem('nexus_moradores', JSON.stringify(filtered));
  };

  // 4. ADD ENTREGADOR
  const handleAddEntregador = async (ent: Entregador): Promise<boolean> => {
    if (scriptUrl) {
      try {
        await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "addEntregador", data: ent })
        });
        await loadData();
        return true;
      } catch (e) {
        await postToSheets("addEntregador", ent);
      }
    }

    const updated = [ent, ...entregadores];
    setEntregadores(updated);
    localStorage.setItem('nexus_entregadores', JSON.stringify(updated));
    return true;
  };

  // 5. ADD RE RECEIPT
  const handleAddRE = async (re: REDiario): Promise<boolean> => {
    if (scriptUrl) {
      try {
        await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "addRE", data: re })
        });
        await loadData();
        return true;
      } catch (e) {
        await postToSheets("addRE", re);
      }
    }

    const updated = [re, ...reHistory];
    setReHistory(updated);
    localStorage.setItem('nexus_re_diario', JSON.stringify(updated));
    return true;
  };

  // 6. ADD ENCOMENDA
  const handleAddEncomenda = async (enc: Encomenda): Promise<{ success: boolean; fotoUrl?: string }> => {
    if (scriptUrl) {
      try {
        const response = await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "addEncomenda", data: enc, driveFolderId })
        });
        const resJson = await response.json();
        await loadData();
        return { success: true, fotoUrl: resJson.fotoUrl };
      } catch (e) {
        await postToSheets("addEncomenda", enc);
        return { success: true };
      }
    }

    const updated = [enc, ...encomendas];
    setEncomendas(updated);
    localStorage.setItem('nexus_encomendas', JSON.stringify(updated));
    return { success: true };
  };

  // 7. DELIVER / BAIXA ENCOMENDA
  const handleBaixarEncomenda = async (deliveryData: {
    id?: string;
    ids?: string[];
    quemRetirou: string;
    fotoRetiradaUrl: string;
    dataRetirada: string;
    porteiroRetirada: string;
  }): Promise<{ success: boolean; fotoRetiradaUrl?: string }> => {
    const targetIds = deliveryData.ids || (deliveryData.id ? [deliveryData.id] : []);
    if (targetIds.length === 0) return { success: false };

    let finalFotoUrl = deliveryData.fotoRetiradaUrl;

    if (scriptUrl) {
      try {
        const response = await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ 
            action: "baixarEncomenda", 
            data: {
              ...deliveryData,
              ids: targetIds
            },
            driveFolderId
          })
        });
        const resJson = await response.json();
        if (resJson.success) {
          await loadData();
          return { success: true, fotoRetiradaUrl: resJson.fotoRetiradaUrl };
        }
      } catch (e) {
        await postToSheets("baixarEncomenda", {
          ...deliveryData,
          ids: targetIds
        });
      }
    }

    // Local checkout update
    const updated = encomendas.map(e => {
      if (e && e.id && targetIds.includes(e.id)) {
        return {
          ...e,
          status: 'Entregue' as const,
          quemRetirou: deliveryData.quemRetirou,
          fotoRetiradaUrl: deliveryData.fotoRetiradaUrl,
          dataRetirada: deliveryData.dataRetirada,
          porteiroRetirada: deliveryData.porteiroRetirada
        };
      }
      return e;
    });

    setEncomendas(updated);
    localStorage.setItem('nexus_encomendas', JSON.stringify(updated));
    return { success: true, fotoRetiradaUrl: finalFotoUrl };
  };

  const handleSelectREForIndividualization = (reId: string) => {
    setSelectedREId(reId);
    setActiveTab('individualizacao');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900" id="nexuscondo-root-app">
      
      {/* HEADER PRINCIPAL */}
      <header className="bg-white text-slate-900 sticky top-0 z-40 border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-600 rounded-lg text-white shadow-sm flex items-center justify-center transition-transform hover:scale-105">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-800 font-display flex items-center gap-1.5">
                NEXUSCONDO 
                <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono font-medium uppercase tracking-wider">v1.0</span>
              </h1>
              <span className="text-[10px] text-slate-400 block uppercase font-medium tracking-wider">Portaria Inteligente</span>
            </div>
          </div>

          {/* Sync status & Manual control */}
          <div className="flex items-center gap-3">
            
            {/* Sync State Display */}
            {syncStatus !== 'idle' && (
              <div className={`hidden sm:flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border ${
                syncStatus === 'loading' ? 'bg-slate-100 border-slate-200 text-slate-600' :
                syncStatus === 'success' ? 'bg-green-50 border-green-200 text-green-700' :
                'bg-amber-50 border-amber-200 text-amber-700'
              }`}>
                {syncStatus === 'loading' && <RefreshCw className="w-3 h-3 animate-spin text-blue-600" />}
                {syncStatus === 'success' && <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>}
                {syncStatus === 'error' && <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>}
                <span className="truncate max-w-xs font-medium">{syncMessage}</span>
              </div>
            )}

            {/* Porteiro Active Profile Input */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={activePorterName}
                title="Nome do Porteiro"
                placeholder="Nome do Operador..."
                onChange={(e) => setActivePorterName(e.target.value)}
                className="bg-transparent border-none text-slate-800 focus:outline-none w-32 placeholder-slate-400 font-medium"
              />
            </div>

            {/* Quick Refresh */}
            <button
              onClick={() => loadData()}
              title="Sincronizar Planilha"
              className="p-2 bg-slate-50 hover:bg-slate-100 active:bg-slate-50 text-slate-600 rounded-lg border border-slate-200 transition-all shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      </header>

      {/* SUB-HEADER / PIPELINE NAVIGATION BAR (Highly intuitive visual map) */}
      <nav className="bg-white border-b border-slate-200 shadow-xs" id="main-navigation-pipeline">
        <div className="max-w-7xl mx-auto px-6 overflow-x-auto flex scrollbar-none">
          <div className="flex min-w-max py-2.5 gap-1.5">
            
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'dashboard' 
                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              Painel Geral
            </button>

            <button
              onClick={() => setActiveTab('moradores')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'moradores' 
                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Cadastro Moradores
            </button>

            <div className="h-4 w-px bg-slate-200 self-center mx-1" />

            <button
              onClick={() => setActiveTab('recebimento')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'recebimento' 
                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5" /> 1. Recebimento (RE)
            </button>

            <button
              onClick={() => setActiveTab('individualizacao')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'individualizacao' 
                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" /> 2. Triagem (Conferência)
            </button>

            <button
              onClick={() => setActiveTab('entrega')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'entrega' 
                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> 3. Retirada (Baixa)
            </button>

            <div className="h-4 w-px bg-slate-200 self-center mx-1" />

            <button
              onClick={() => setActiveTab('apps-script')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg text-blue-700 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 transition-all`}
            >
              <Settings className="w-3.5 h-3.5" /> Planilha Google & Código.gs
            </button>

          </div>
        </div>
      </nav>

      {/* CORE WORKSPACE CONTENT PANEL */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6" id="nexuscondo-workspace">
        
        {/* Render Tab Contents */}
        {activeTab === 'dashboard' && (
          <DashboardStats
            moradores={moradores}
            encomendas={encomendas}
            reHistory={reHistory}
            onNavigateToTab={(tab) => setActiveTab(tab)}
            activePorterName={activePorterName}
          />
        )}

        {activeTab === 'moradores' && (
          <MoradoresTab
            moradores={moradores}
            onAddMorador={handleAddMorador}
            onImportLote={handleImportMoradoresLote}
            onDeleteMorador={handleDeleteMorador}
          />
        )}

        {activeTab === 'recebimento' && (
          <RecebimentoTab
            entregadores={entregadores}
            onAddEntregador={handleAddEntregador}
            onAddRE={handleAddRE}
            reHistory={reHistory}
            onSelectREForIndividualization={handleSelectREForIndividualization}
            activePorterName={activePorterName}
          />
        )}

        {activeTab === 'individualizacao' && (
          <IndividualizacaoTab
            reHistory={reHistory}
            selectedREId={selectedREId}
            setSelectedREId={setSelectedREId}
            moradores={moradores}
            onAddMorador={handleAddMorador}
            encomendas={encomendas}
            onAddEncomenda={handleAddEncomenda}
            activePorterName={activePorterName}
            scriptUrl={scriptUrl}
          />
        )}

        {activeTab === 'entrega' && (
          <EntregaTab
            encomendas={encomendas}
            onBaixarEncomenda={handleBaixarEncomenda}
            activePorterName={activePorterName}
            moradores={moradores}
            scriptUrl={scriptUrl}
          />
        )}

        {activeTab === 'apps-script' && (
          <AppsScriptTab
            scriptUrl={scriptUrl}
            setScriptUrl={handleSetScriptUrl}
            onTestConnection={handleTestConnection}
            driveFolderId={driveFolderId}
            setDriveFolderId={handleSetDriveFolderId}
          />
        )}

      </main>

      {/* FOOTEER */}
      <footer className="bg-white text-slate-500 text-center py-5 text-xs border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span className="font-medium">🏢 <strong className="text-slate-700">NEXUSCONDO</strong> • Sistema Integrado de Portaria Condominial</span>
          <span className="text-[10px] text-slate-400 font-mono">Modo Offline Local & Google Drive API</span>
        </div>
      </footer>

    </div>
  );
}
