import { useState } from "react";
import { TrendingUp, Calendar, Activity } from "lucide-react";
import { ProductionLog } from "../types";
import { getFinishedOutput, getRawConsumedForRun, getScrapForRun } from "../utils/production";

interface ProductionChartsProps {
  logs: ProductionLog[];
}

export default function ProductionCharts({ logs }: ProductionChartsProps) {
  const [activeTab, setActiveTab] = useState<"daily" | "rolling" | "production">("daily");
  const [hoveredLogId, setHoveredLogId] = useState<string | null>(null);

  if (!logs || logs.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-8 text-center" id="analytics-engine-panel">
        <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <h3 className="text-sm font-bold text-slate-900">
          Production Analytics Engine
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          No production runs recorded yet. Log group output in the Data Ingestion Terminal below.
        </p>
      </div>
    );
  }

  const chronologicalLogs = [...logs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const recentLogs = chronologicalLogs.slice(-10);

  const maxVal = Math.max(
    ...recentLogs.map((log) => log.line1 + log.line2 + log.line3),
    1.0
  );
  const chartHeight = 165;
  const paddingBottom = 24;

  const rollingAvgLogs = chronologicalLogs
    .map((log, index) => {
      const totalCurrentAndPast = chronologicalLogs.slice(0, index + 1);
      const last7 = totalCurrentAndPast.slice(-7);
      const sumFinished = last7.reduce((sum, item) => sum + (item.line1 + item.line2 + item.line3), 0);
      return {
        date: log.date,
        total: log.line1 + log.line2 + log.line3,
        rollingAvg: sumFinished / last7.length,
      };
    })
    .slice(-10);

  const maxRollingVal = Math.max(
    ...rollingAvgLogs.map((item) => Math.max(item.total, item.rollingAvg)),
    1.0
  );

  const formatDateLabel = (dateStr: string) => {
    try {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  const totalFinishedAllTime = chronologicalLogs.reduce((sum, log) => sum + getFinishedOutput(log), 0);
  const totalRawConsumedAllTime = chronologicalLogs.reduce((sum, log) => sum + getRawConsumedForRun(log), 0);
  const totalScrapAllTime = chronologicalLogs.reduce((sum, log) => sum + getScrapForRun(log), 0);

  return (
    <div
      className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col h-full"
      id="analytics-engine-panel"
    >
      {/* Header & Mode Switchers */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Production Analytics
            </h3>
            <p className="text-xs text-slate-500">
              Shift throughput, group contribution, and rolling run-rate velocity
            </p>
          </div>
        </div>

        {/* Modern Segmented Tabs */}
        <div className="flex bg-slate-100/90 p-1 rounded-xl text-xs font-semibold self-start gap-1">
          {[
            { id: "daily" as const, label: "Line Breakdown" },
            { id: "rolling" as const, label: "Run-rate Velocity" },
            { id: "production" as const, label: "Benchmarks" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white text-slate-900 shadow-xs font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Chart Stage */}
      <div className="flex-1 flex flex-col justify-center min-h-[230px]">
        {activeTab === "daily" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                Daily Output (MT) &middot; Latest {recentLogs.length} Shifts
              </span>
              <div className="flex items-center gap-3.5 text-[11px] font-medium">
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600 block" /> Rajkumar
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 block" /> Shatrughan
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 block" /> Shivkumar
                </span>
              </div>
            </div>

            {/* Interactive Hover Telemetry Bar */}
            {(() => {
              const hovered = recentLogs.find((l) => l.id === hoveredLogId) || recentLogs[recentLogs.length - 1];
              if (!hovered) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50/90 border border-slate-200/70 text-[11px] font-mono">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{hovered.date}</span>
                    {hovered.productSpec && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 text-[10px] font-semibold">
                        {hovered.productSpec}
                      </span>
                    )}
                    <span className="text-slate-400 font-sans">
                      {hoveredLogId ? "Selected shift" : "Latest shift"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-indigo-700 font-semibold">Rajkumar: {hovered.line1.toFixed(2)}</span>
                    <span className="text-emerald-700 font-semibold">Shatrughan: {hovered.line2.toFixed(2)}</span>
                    <span className="text-amber-700 font-semibold">Shivkumar: {hovered.line3.toFixed(2)}</span>
                    <span className="text-slate-900 font-bold">Total: {getFinishedOutput(hovered).toFixed(2)} MT</span>
                    <span className="text-amber-800 font-semibold">Raw: {getRawConsumedForRun(hovered).toFixed(2)} MT</span>
                  </div>
                </div>
              );
            })()}

            {/* SVG Stacked Bar Chart */}
            <div className="relative w-full bg-slate-50/50 rounded-xl p-3 border border-slate-200/60">
              <svg viewBox={`0 0 500 ${chartHeight + paddingBottom}`} className="w-full h-auto overflow-visible">
                <defs>
                  <linearGradient id="gradLine1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4F46E5" />
                    <stop offset="100%" stopColor="#6366F1" />
                  </linearGradient>
                  <linearGradient id="gradLine2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                  <linearGradient id="gradLine3" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D97706" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1.0].map((ratio) => {
                  const yVal = chartHeight - ratio * chartHeight;
                  return (
                    <g key={ratio}>
                      <line
                        x1="30"
                        y1={yVal}
                        x2="490"
                        y2={yVal}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <text x="5" y={yVal + 3} className="text-[10px] fill-slate-400 font-mono font-medium">
                        {(ratio * maxVal).toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {recentLogs.map((log, index) => {
                  const barWidth = 22;
                  const spacing = recentLogs.length > 0 ? 455 / recentLogs.length : 45;
                  const x = 40 + index * spacing;

                  const h1 = Math.max(0, (log.line1 / maxVal) * chartHeight);
                  const h2 = Math.max(0, (log.line2 / maxVal) * chartHeight);
                  const h3 = Math.max(0, (log.line3 / maxVal) * chartHeight);

                  const y3 = chartHeight - h3;
                  const y2 = y3 - h2;
                  const y1 = y2 - h1;

                  const isDimmed = hoveredLogId !== null && hoveredLogId !== log.id;

                  return (
                    <g
                      key={log.id}
                      className="cursor-pointer transition-opacity duration-150"
                      style={{ opacity: isDimmed ? 0.45 : 1 }}
                      onMouseEnter={() => setHoveredLogId(log.id)}
                      onMouseLeave={() => setHoveredLogId(null)}
                    >
                      <title>{`Date: ${log.date}${log.productSpec ? `\nSpec: ${log.productSpec}` : ""}\nRajkumar: ${log.line1.toFixed(2)} MT\nShatrughan: ${log.line2.toFixed(2)} MT\nShivkumar: ${log.line3.toFixed(2)} MT\nTotal Finished: ${getFinishedOutput(log).toFixed(2)} MT\nRaw Consumed: ${getRawConsumedForRun(log).toFixed(2)} MT`}</title>

                      {h3 > 0 && (
                        <rect x={x} y={y3} width={barWidth} height={h3} fill="url(#gradLine3)" rx="2" />
                      )}
                      {h2 > 0 && (
                        <rect x={x} y={y2} width={barWidth} height={h2} fill="url(#gradLine2)" rx="2" />
                      )}
                      {h1 > 0 && (
                        <rect x={x} y={y1} width={barWidth} height={h1} fill="url(#gradLine1)" rx="2" />
                      )}

                      <text
                        x={x + barWidth / 2}
                        y={chartHeight + 16}
                        textAnchor="middle"
                        className="text-[10px] fill-slate-500 font-mono font-medium"
                      >
                        {formatDateLabel(log.date)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        {activeTab === "rolling" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                7-Day Moving Average vs. Daily Output (MT)
              </span>
              <div className="flex items-center gap-3.5 text-[11px] font-medium">
                <span className="flex items-center gap-1.5 text-indigo-700">
                  <span className="w-3 h-1 bg-indigo-600 rounded-full block" /> Moving Avg
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-0.5 border-t border-dashed border-slate-400 block" /> Daily Output
                </span>
              </div>
            </div>

            <div className="relative w-full bg-slate-50/50 rounded-xl p-3 border border-slate-200/60">
              <svg viewBox={`0 0 500 ${chartHeight + paddingBottom}`} className="w-full h-auto overflow-visible">
                <defs>
                  <linearGradient id="rollingAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1.0].map((ratio) => {
                  const yVal = chartHeight - ratio * chartHeight;
                  return (
                    <g key={ratio}>
                      <line
                        x1="30"
                        y1={yVal}
                        x2="490"
                        y2={yVal}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <text x="5" y={yVal + 3} className="text-[10px] fill-slate-400 font-mono font-medium">
                        {(ratio * maxRollingVal).toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {(() => {
                  const n = rollingAvgLogs.length;
                  const spacing = n > 1 ? 440 / (n - 1) : 440;

                  const totalPoints = rollingAvgLogs
                    .map((item, index) => {
                      const x = 35 + index * spacing;
                      const y = chartHeight - (item.total / maxRollingVal) * chartHeight;
                      return `${x},${y}`;
                    })
                    .join(" ");

                  const rollingCoords = rollingAvgLogs.map((item, index) => ({
                    x: 35 + index * spacing,
                    y: chartHeight - (item.rollingAvg / maxRollingVal) * chartHeight,
                  }));

                  const rollingPoints = rollingCoords.map((pt) => `${pt.x},${pt.y}`).join(" ");
                  const areaPath =
                    n > 1
                      ? `M ${rollingCoords[0].x},${chartHeight} L ${rollingCoords
                          .map((pt) => `${pt.x},${pt.y}`)
                          .join(" L ")} L ${rollingCoords[n - 1].x},${chartHeight} Z`
                      : "";

                  return (
                    <g>
                      {n > 1 && <path d={areaPath} fill="url(#rollingAreaGrad)" />}
                      {n > 1 && (
                        <polyline
                          fill="none"
                          stroke="#94A3B8"
                          strokeWidth="1.5"
                          strokeDasharray="4 4"
                          points={totalPoints}
                        />
                      )}
                      {n > 1 && (
                        <polyline
                          fill="none"
                          stroke="#4F46E5"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={rollingPoints}
                        />
                      )}

                      {rollingAvgLogs.map((item, index) => {
                        const x = 35 + index * spacing;
                        const yTotal = chartHeight - (item.total / maxRollingVal) * chartHeight;
                        const yRolling = chartHeight - (item.rollingAvg / maxRollingVal) * chartHeight;

                        return (
                          <g key={index}>
                            <title>{`Date: ${item.date}\nDaily Output: ${item.total.toFixed(2)} MT\n7-Day Rolling Avg: ${item.rollingAvg.toFixed(2)} MT`}</title>
                            <circle cx={x} cy={yRolling} r="4" className="fill-indigo-600 stroke-white stroke-2" />
                            <circle cx={x} cy={yTotal} r="2.5" className="fill-slate-400 stroke-white stroke-1" />
                            <text
                              x={x}
                              y={chartHeight + 16}
                              textAnchor="middle"
                              className="text-[10px] fill-slate-500 font-mono font-medium"
                            >
                              {formatDateLabel(item.date)}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}
              </svg>
            </div>
          </div>
        )}

        {activeTab === "production" && (() => {
          const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date));
          const todayStr = new Date().toISOString().split("T")[0];
          const todayLog = logs.find((log) => log.date === todayStr);
          const latestLogDate = sortedLogs[0]?.date;
          const referenceDate = todayLog ? todayStr : latestLogDate || todayStr;

          const getSumForDays = (numDays: number) => {
            const [y, m, d] = referenceDate.split("-").map(Number);
            const cutoff = new Date(y, m - 1, d - (numDays - 1));
            const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
            const filtered = logs.filter((log) => log.date >= cutoffStr && log.date <= referenceDate);
            const line1 = filtered.reduce((sum, log) => sum + log.line1, 0);
            const line2 = filtered.reduce((sum, log) => sum + log.line2, 0);
            const line3 = filtered.reduce((sum, log) => sum + log.line3, 0);
            return { line1, line2, line3, total: line1 + line2 + line3 };
          };

          const statsToday = todayLog
            ? {
                line1: todayLog.line1,
                line2: todayLog.line2,
                line3: todayLog.line3,
                total: todayLog.line1 + todayLog.line2 + todayLog.line3,
                date: todayLog.date,
                isToday: true,
              }
            : sortedLogs[0]
            ? {
                line1: sortedLogs[0].line1,
                line2: sortedLogs[0].line2,
                line3: sortedLogs[0].line3,
                total: sortedLogs[0].line1 + sortedLogs[0].line2 + sortedLogs[0].line3,
                date: sortedLogs[0].date,
                isToday: false,
              }
            : { line1: 0, line2: 0, line3: 0, total: 0, date: todayStr, isToday: false };

          const stats7 = getSumForDays(7);
          const stats15 = getSumForDays(15);
          const stats30 = getSumForDays(30);

          return (
            <div className="space-y-3" id="production-summary-tab">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Historical Output Run-rates
                </span>
                <span className="text-[11px] font-mono text-indigo-700 bg-indigo-50 ring-1 ring-inset ring-indigo-200 px-2.5 py-0.5 rounded-full font-semibold">
                  Ref: {referenceDate} ({statsToday.isToday ? "Today" : "Latest Shift"})
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/80">
                      <th className="py-2.5 px-4 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" /> Timeframe
                      </th>
                      <th className="py-2.5 px-4 text-right text-indigo-700">Rajkumar (MT)</th>
                      <th className="py-2.5 px-4 text-right text-emerald-700">Shatrughan (MT)</th>
                      <th className="py-2.5 px-4 text-right text-amber-700">Shivkumar (MT)</th>
                      <th className="py-2.5 px-4 text-right text-slate-900 bg-slate-100/70">Total (MT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {[
                      { label: statsToday.isToday ? "Today (Active)" : `Latest (${statsToday.date})`, data: statsToday, highlight: true },
                      { label: "Past 7 Days", data: stats7, highlight: false },
                      { label: "Past 15 Days", data: stats15, highlight: false },
                      { label: "Past 30 Days", data: stats30, highlight: false },
                    ].map((row) => (
                      <tr key={row.label} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-4 font-sans font-semibold text-slate-800">{row.label}</td>
                        <td className="py-2.5 px-4 text-right text-slate-700">{row.data.line1.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right text-slate-700">{row.data.line2.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right text-slate-700">{row.data.line3.toFixed(2)}</td>
                        <td
                          className={`py-2.5 px-4 text-right font-bold ${
                            row.highlight ? "text-indigo-700 bg-indigo-50/40" : "text-slate-900 bg-slate-50/60"
                          }`}
                        >
                          {row.data.total.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Material Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 mt-4 border-t border-slate-100 text-xs">
        <div className="bg-slate-50/80 px-3.5 py-2.5 rounded-xl border border-slate-200/60 flex items-center justify-between">
          <span className="text-slate-500 text-[11px]">Finished Cups</span>
          <strong className="text-slate-900 font-mono text-xs">{totalFinishedAllTime.toFixed(2)} MT</strong>
        </div>
        <div className="bg-slate-50/80 px-3.5 py-2.5 rounded-xl border border-slate-200/60 flex items-center justify-between">
          <span className="text-slate-500 text-[11px]">Raw Consumed</span>
          <strong className="text-indigo-700 font-mono text-xs">{totalRawConsumedAllTime.toFixed(2)} MT</strong>
        </div>
        <div className="bg-slate-50/80 px-3.5 py-2.5 rounded-xl border border-slate-200/60 flex items-center justify-between">
          <span className="text-slate-500 text-[11px]">Scrap Recycled</span>
          <strong className="text-amber-700 font-mono text-xs">{totalScrapAllTime.toFixed(2)} MT</strong>
        </div>
      </div>
    </div>
  );
}
