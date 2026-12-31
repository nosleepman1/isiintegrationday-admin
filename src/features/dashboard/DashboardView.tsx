import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { fetchDashboardStats } from '@/shared/api/admin.api';
import { API_BASE_URL } from '@/shared/api/client';
import { formatFCFA } from '@/shared/lib/format';

export function DashboardView() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: fetchDashboardStats,
    staleTime: 15_000,
  });

  if (isLoading || !stats) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse border border-[#E2E5EC] bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse border border-[#E2E5EC] bg-white" />
      </div>
    );
  }

  const targetPct = Math.min(
    100,
    Math.round((stats.confirmedTickets / Math.max(1, stats.targetParticipants)) * 100),
  );
  const interestPct = Math.min(
    100,
    Math.round((stats.totalParticipants / Math.max(1, stats.targetParticipants)) * 100),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E5EC] pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.12em] text-[#575A63] uppercase">
            Pilotage Budget & Affluence
          </p>
          <h2 className="mt-0.5 text-2xl font-semibold text-[#111318]">
            Vue d&apos;ensemble en temps réel
          </h2>
        </div>
        <a
          href={`${API_BASE_URL}/api/v1/admin/participants/export.csv`}
          className="inline-flex h-10 items-center gap-2 border border-[#13294B] bg-white px-4 font-mono text-xs font-medium text-[#13294B] transition-[background-color,color] duration-150 hover:bg-[#13294B] hover:text-white"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          Exporter CSV (Excel)
        </a>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 border border-[#E2E5EC] bg-white sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-b border-[#E2E5EC] p-5 sm:border-r lg:border-b-0">
          <p className="font-mono text-[11px] text-[#575A63] uppercase">Intéressés « J&apos;y serai »</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#111318] tabular-nums">
            {stats.totalParticipants}
          </p>
          <p className="mt-1 text-xs text-[#575A63] tabular-nums">
            {stats.posterGenerated} affiches ({stats.totalPosterRenders} rendus) · {stats.wantsTicketCount} souhaitent payer
          </p>
        </div>

        <div className="border-b border-[#E2E5EC] p-5 lg:border-r lg:border-b-0">
          <p className="font-mono text-[11px] text-[#575A63] uppercase">Wave en attente</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#B45309] tabular-nums">
            {stats.pendingWaveCount}
          </p>
          <p className="mt-1 text-xs text-[#575A63]">
            Preuves à contrôler par ID transaction
          </p>
        </div>

        <div className="border-b border-[#E2E5EC] p-5 sm:border-r sm:border-b-0">
          <p className="font-mono text-[11px] text-[#575A63] uppercase">Billets Confirmés</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#13294B] tabular-nums">
            {stats.confirmedTickets}
            <span className="text-base font-normal text-[#575A63]"> / {stats.targetParticipants}</span>
          </p>
          <p className="mt-1 text-xs text-[#575A63] tabular-nums">
            {stats.waveTickets} Wave · {stats.cashTickets} Cash · {stats.checkedInTickets} scannés
          </p>
        </div>

        <div className="p-5">
          <p className="font-mono text-[11px] text-[#575A63] uppercase">Recettes Encaissées</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#047857] tabular-nums">
            {formatFCFA(stats.totalRevenueFcfa)}
          </p>
          <p className="mt-1 text-xs text-[#575A63] tabular-nums">
            Wave: {formatFCFA(stats.waveRevenueFcfa)} · Cash: {formatFCFA(stats.cashRevenueFcfa)}
          </p>
        </div>
      </div>

      {/* Target Gauge */}
      <div className="border border-[#E2E5EC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono font-medium text-[#111318] uppercase">
            Progression vs Objectif Logistique ({stats.targetParticipants} participants)
          </span>
          <span className="font-mono text-[#575A63] tabular-nums">
            Intention : {interestPct}% · Payés fermes : {targetPct}%
          </span>
        </div>
        <div className="relative mt-3 h-3 w-full bg-[#EBEEF3]">
          <div
            className="absolute inset-y-0 left-0 bg-[#B6C5DC]"
            style={{ width: `${interestPct}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 bg-[#13294B]"
            style={{ width: `${targetPct}%` }}
          />
        </div>
        <div className="mt-2 flex gap-5 font-mono text-[11px] text-[#575A63]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 bg-[#13294B]" /> Payés confirmés
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 bg-[#B6C5DC]" /> Affiches « J&apos;y serai ! »
          </span>
        </div>
      </div>

      {/* Breakdown by Level & Collector Accountability */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#E2E5EC] bg-white p-5 lg:col-span-6">
          <h3 className="font-mono text-xs font-semibold tracking-[0.1em] text-[#111318] uppercase">
            Répartition par Niveau (L1 / L2 / L3 / Master)
          </h3>
          {stats.byLevel.length === 0 ? (
            <p className="mt-4 text-sm text-[#575A63]">Aucune donnée enregistrée pour le moment.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.byLevel.map((row) => {
                const maxVal = Math.max(1, ...stats.byLevel.map((r) => r.interested));
                const wInt = Math.round((row.interested / maxVal) * 100);
                const wConf = Math.round((row.confirmed / maxVal) * 100);
                return (
                  <div key={row.level}>
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#111318]">{row.level}</span>
                      <span className="font-mono text-[#575A63] tabular-nums">
                        {row.interested} intéressés · <strong className="text-[#13294B]">{row.confirmed} payés</strong>
                      </span>
                    </div>
                    <div className="relative mt-1.5 h-2 bg-[#EBEEF3]">
                      <div className="absolute inset-y-0 left-0 bg-[#CBD5E1]" style={{ width: `${wInt}%` }} />
                      <div className="absolute inset-y-0 left-0 bg-[#13294B]" style={{ width: `${wConf}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {stats.byClass.length > 0 && (
            <div className="mt-6 border-t border-[#E2E5EC] pt-4">
              <p className="mb-2 font-mono text-[11px] text-[#575A63] uppercase">Détail par filière</p>
              <div className="lg:max-h-56 lg:overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E5EC] font-mono text-[10px] text-[#575A63] uppercase">
                      <th className="py-2">Classe</th>
                      <th className="py-2 text-right">J&apos;y serai</th>
                      <th className="py-2 text-right">Confirmés</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F5]">
                    {stats.byClass.map((c) => (
                      <tr key={c.classCode}>
                        <td className="py-2 font-medium text-[#111318]">{c.classLabel}</td>
                        <td className="py-2 text-right font-mono tabular-nums">{c.interested}</td>
                        <td className="py-2 text-right font-mono font-semibold text-[#13294B] tabular-nums">
                          {c.confirmed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Collector Accountability Table */}
        <div className="border border-[#E2E5EC] bg-white p-5 lg:col-span-6">
          <h3 className="font-mono text-xs font-semibold tracking-[0.1em] text-[#111318] uppercase">
            Traçabilité Trésorerie par Membre du Comité
          </h3>
          <p className="mt-1 text-xs text-[#575A63]">
            Suivi transparent des encaissements présentiels (Cash) et des validations Wave par responsable.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E5EC] font-mono text-[10px] text-[#575A63] uppercase">
                  <th className="py-2.5">Membre</th>
                  <th className="py-2.5 text-right">Cash (nb)</th>
                  <th className="py-2.5 text-right">Cash encaissé</th>
                  <th className="py-2.5 text-right">Wave validés</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F5]">
                {stats.byCollector.map((col) => (
                  <tr key={col.staffId}>
                    <td className="py-2.5 font-medium text-[#111318]">{col.staffName}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{col.cashTickets}</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#047857] tabular-nums">
                      {formatFCFA(col.cashAmount)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{col.waveValidated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
