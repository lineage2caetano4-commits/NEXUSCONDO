import React from 'react';
import { Morador, Encomenda, REDiario } from '../types';
import { Users, Package, CheckCircle, Clock, TrendingUp, AlertTriangle } from 'lucide-react';
import { getLocalDateString, normalizeDateToYYYYMMDD } from '../utils';

interface DashboardStatsProps {
  moradores: Morador[];
  encomendas: Encomenda[];
  reHistory: REDiario[];
  onNavigateToTab: (tab: string) => void;
  activePorterName: string;
}

export default function DashboardStats({ moradores, encomendas, reHistory, onNavigateToTab, activePorterName }: DashboardStatsProps) {
  const activeMoradores = moradores.filter(m => m.status === 'Ativo').length;
  const pendingPackages = encomendas.filter(e => e.status === 'Pendente').length;
  const today = getLocalDateString();
  const deliveredPackagesToday = encomendas.filter(
    e => e.status === 'Entregue' && e.dataRetirada && normalizeDateToYYYYMMDD(e.dataRetirada).includes(today)
  ).length;

  const totalPackagesReceivedToday = reHistory
    .filter(re => re && re.data && normalizeDateToYYYYMMDD(re.data) === today)
    .reduce((sum, current) => sum + current.quantidade, 0);

  // Quick lists
  const recentPackages = [...encomendas]
    .sort((a, b) => b.dataRegistro.localeCompare(a.dataRegistro))
    .slice(0, 5);

  return (
    <div className="space-y-6" id="dashboard-stats-overview">
      
      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Metric Card 1 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3 hover:border-blue-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Moradores Ativos</span>
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-bold font-display text-slate-900 tracking-tight">{activeMoradores}</h3>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">Sincronizados na planilha</p>
          </div>
        </div>

        {/* Metric Card 2 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3 hover:border-amber-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pendentes na Portaria</span>
            <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-bold font-display text-amber-500 tracking-tight">{pendingPackages}</h3>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">Aguardando retirada</p>
          </div>
        </div>

        {/* Metric Card 3 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3 hover:border-blue-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Lotes (RE) de Hoje</span>
            <div className="p-2 bg-slate-50 rounded-lg text-slate-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-bold font-display text-slate-900 tracking-tight">
              {reHistory.filter(re => re && re.data && normalizeDateToYYYYMMDD(re.data) === today).length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">Lotes de entregadores de hoje</p>
          </div>
        </div>

        {/* Metric Card 4 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3 hover:border-emerald-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Retiradas Hoje</span>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-bold font-display text-emerald-600 tracking-tight">{deliveredPackagesToday}</h3>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">Baixas concluídas com foto</p>
          </div>
        </div>

      </div>

      {/* Main Panel layout */}
      <div className="grid lg:grid-cols-3 gap-6">
        
        {/* Recent Packages Feed */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider font-display">Últimas Encomendas Recebidas</h4>
            <button 
              onClick={() => onNavigateToTab('individualizacao')}
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold transition"
            >
              Ver Todas
            </button>
          </div>

          <div className="space-y-3">
            {recentPackages.length > 0 ? (
              recentPackages.map((enc, idx) => (
                <div key={idx} className="p-4 bg-slate-50/60 border border-slate-100 rounded-xl flex items-center justify-between text-xs transition hover:bg-slate-50">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-500">{enc.id}</span>
                      <span className="bg-blue-50 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded">
                        Unidade {enc.unidade}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800">{enc.nomeDestinatario}</p>
                    <p className="text-[10px] text-slate-400">Rastreio/NF: {enc.rastreioNF} • Reg: {enc.porteiroRegistro}</p>
                  </div>
                  
                  <div className="text-right">
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                      enc.status === 'Pendente' 
                        ? 'bg-amber-50 text-amber-700 border border-amber-100' 
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                    }`}>
                      {enc.status}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-1.5 font-medium">{enc.dataRegistro.split(' ')[1]}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-slate-400 text-xs font-medium">
                Nenhum pacote registrado no sistema ainda.
              </div>
            )}
          </div>
        </div>

        {/* Informações da Portaria & Checklist de Plantão */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider font-display">Instruções de Plantão</h4>
          
          <div className="space-y-4 text-xs text-slate-600">
            <div className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
              <p className="leading-relaxed">
                <strong className="text-slate-800">Logística Ágil:</strong> Sempre registre primeiro o entregador (Etapa 1 RE) antes de iniciar a conferência das caixas individuais.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
              <p className="leading-relaxed">
                <strong className="text-slate-800">Alerta de Agrupamento:</strong> Junte pacotes de uma mesma unidade para entrega conjunta sempre que o sistema piscar o aviso de agrupamento.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-900 mt-1.5 shrink-0" />
              <p className="leading-relaxed">
                <strong className="text-slate-800">Prova Antifraude:</strong> Ao entregar pacotes, a foto e o nome do retirante são obrigatórios na planilha Google.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Porteiros Ativos no Turno</span>
            <div className="flex gap-1.5 flex-wrap">
              <span className="px-3 py-1 bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200">
                👤 {activePorterName || "Operador"}
              </span>
              <span className="px-3 py-1 bg-slate-50 text-slate-400 font-medium text-xs rounded-lg border border-slate-150 border-dashed">
                + Outros Turnos
              </span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
