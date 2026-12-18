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

  // If no logs exist at all, render clean empty state
  if (!logs || logs.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-8 text-center" id="analytics-engine-panel">
        <Activity className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
          Production Analytics Engine
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          No operational production runs recorded yet. Use the Data Ingestion Terminal below to log output for your groups.
        </p>
      </div>
    );
  }

  // Sort logs by date ascending to render chronologically in charts
  const chronologicalLogs = [...logs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Take the last 10 entries for visual breathing room and readability
  const recentLogs = chronologicalLogs.slice(-10);

  // 1. Daily Production Chart calculations (SVG Bar Chart)
  const maxVal = Math.max(
    ...recentLogs.map((log) => log.line1 + log.line2 + log.line3),
    1.0
  );
  const chartHeight = 160;
  const paddingBottom = 24;

  // 2. Rolling Average Calculation
  const rollingAvgLogs = chronologicalLogs.map((log, index) => {
    const totalCurrentAndPast = chronologicalLogs.slice(0, index + 1);
    const last7 = totalCurrentAndPast.slice(-7);
    const sumFinished = last7.reduce((sum, item) => sum + (item.line1 + item.line2 + item.line3), 0);
    const rollingAvg = sumFinished / last7.length;

    return {
      date: log.date,
      total: log.line1 + log.line2 + log.line3,
      rollingAvg: rollingAvg,
    };
  }).slice(-10);

  const maxRollingVal = Math.max(
    ...rollingAvgLogs.map((item) => Math.max(item.total, item.rollingAvg)),
    1.0
  );

  // Formatting helper for date label
  const formatDateLabel = (dateStr: string) => {
    try {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        return `${parts[1]}/${parts[2]}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // 3. Scrap & Material Loss Stats
  const totalFinishedAllTime = chronologicalLogs.reduce((sum, log) => sum + getFinishedOutput(log), 0);
  const totalRawConsumedAllTime = chronologicalLogs.reduce((sum, log) => sum + getRawConsumedForRun(log), 0);
  const totalScrapAllTime = chronologicalLogs.reduce((sum, log) => sum + getScrapForRun(log), 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col h-full" id="analytics-engine-panel">
      {/* Header & Mode Switchers */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            Production Analytics Engine
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor line throughput velocity, group shares, and material efficiency run-rates.
          </p>
        </div>

        {/* Chart Mode Controls */}
        <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start gap-1">
          <button
            onClick={() => setActiveTab("daily")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === "daily" ? "bg-white text-slate-900 shadow-2xs font-bold" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Line Breakdown
          </button>
          <button
            onClick={() => setActiveTab("rolling")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === "rolling" ? "bg-white text-slate-900 shadow-2xs font-bold" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Run-rate Velocity
          </button>
          <button
            onClick={() => setActiveTab("production")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === "production" ? "bg-white text-slate-900 shadow-2xs font-bold" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Historical Benchmarks
          </button>
        </div>
      </div>

      {/* Main Chart Stage */}
      <div className="flex-1 flex flex-col justify-center min-h-[220px]">
        {activeTab === "daily" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700">
                Daily Finished Output (MT) &bull; Latest {recentLogs.length} Shifts
              </span>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-indigo-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 block"></span> Rajkumar group
                </span>
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 block"></span> Shatrughan group
                </span>
                <span className="flex items-center gap-1.5 text-amber-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 block"></span> Shivkumar group
                </span>
              </div>
            </div>

            {/* Interactive Hover Telemetry Bar */}
            {(() => {
              const hovered = recentLogs.find((l) => l.id === hoveredLogId) || recentLogs[recentLogs.length - 1];
              if (!hovered) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-mono">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{hovered.date}</span>
                    {hovered.productSpec && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                        {hovered.productSpec}
                      </span>
                    )}
                    <span className="text-slate-400">
                      {hoveredLogId ? "(Inspecting)" : "(Latest Shift)"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-indigo-700 font-semibold">Rajkumar: {hovered.line1.toFixed(2)}</span>
                    <span className="text-emerald-700 font-semibold">Shatrughan: {hovered.line2.toFixed(2)}</span>
                    <span className="text-amber-700 font-semibold">Shivkumar: {hovered.line3.toFixed(2)}</span>
                    <span className="text-slate-900 font-bold">
                      Total: {getFinishedOutput(hovered).toFixed(2)} MT
                    </span>
                    <span className="text-amber-800 font-bold">
                      Raw: {getRawConsumedForRun(hovered).toFixed(2)} MT
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Custom SVG Stacked Bar Chart */}
            <div className="relative w-full bg-slate-50/60 rounded-xl p-3 border border-slate-200/60">
              <svg viewBox={`0 0 500 ${chartHeight + paddingBottom}`} className="w-full h-auto overflow-visible">
                {/* Y-Axis Guideline grids */}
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
                        strokeDasharray="4 4"
                      />
                      <text x="5" y={yVal + 3} className="text-[10px] fill-slate-400 font-mono text-right font-medium">
                        {(ratio * maxVal).toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* Bars Rendering */}
                {recentLogs.map((log, index) => {
                  const barWidth = 20;
                  const spacing = recentLogs.length > 0 ? (460 / recentLogs.length) : 46;
                  const x = 40 + index * spacing;

                  const h1 = Math.max(0, (log.line1 / maxVal) * chartHeight);
                  const h2 = Math.max(0, (log.line2 / maxVal) * chartHeight);
                  const h3 = Math.max(0, (log.line3 / maxVal) * chartHeight);

                  const y3 = chartHeight - h3;
                  const y2 = y3 - h2;
                  const y1 = y2 - h1;

                  return (
                    <g
                      key={log.id}
                      className="group cursor-pointer"
                      onMouseEnter={() => setHoveredLogId(log.id)}
                      onMouseLeave={() => setHoveredLogId(null)}
                    >
                      <title>{`Date: ${log.date}${log.productSpec ? `\nSpec: ${log.productSpec}` : ""}\nRajkumar: ${log.line1.toFixed(2)} MT\nShatrughan: ${log.line2.toFixed(2)} MT\nShivkumar: ${log.line3.toFixed(2)} MT\nTotal Finished: ${getFinishedOutput(log).toFixed(2)} MT\nRaw Consumed: ${getRawConsumedForRun(log).toFixed(2)} MT`}</title>

                      {/* Line 3 Bar Section */}
                      {h3 > 0 && (
                        <rect
                          x={x}
                          y={y3}
                          width={barWidth}
                          height={h3}
                          className="fill-amber-500 hover:brightness-95 transition-all"
                          rx="2"
                        />
                      )}
                      {/* Line 2 Bar Section */}
                      {h2 > 0 && (
                        <rect
                          x={x}
                          y={y2}
                          width={barWidth}
                          height={h2}
                          className="fill-emerald-600 hover:brightness-95 transition-all"
                          rx="2"
                        />
                      )}
                      {/* Line 1 Bar Section */}
                      {h1 > 0 && (
                        <rect
                          x={x}
                          y={y1}
                          width={barWidth}
                          height={h1}
                          className="fill-indigo-600 hover:brightness-95 transition-all"
                          rx="2"
                        />
                      )}

                      {/* X-Axis Date Label */}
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
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700">
                7-Day Moving Average vs. Daily Output (MT)
              </span>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-indigo-700">
                  <span className="w-3 h-1 bg-indigo-600 rounded-full block"></span> 7-Day Moving Avg
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-0.5 border-t border-dashed border-slate-400 block"></span> Daily Output
                </span>
              </div>
            </div>

            <div className="relative w-full bg-slate-50/60 rounded-xl p-3 border border-slate-200/60">
              <svg viewBox={`0 0 500 ${chartHeight + paddingBottom}`} className="w-full h-auto overflow-visible">
                {/* Guidelines */}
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
                        strokeDasharray="4 4"
                      />
                      <text x="5" y={yVal + 3} className="text-[10px] fill-slate-400 font-mono text-right font-medium">
                        {(ratio * maxRollingVal).toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* Draw SVG Line */}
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

                  const rollingPoints = rollingAvgLogs
                    .map((item, index) => {
                      const x = 35 + index * spacing;
                      const y = chartHeight - (item.rollingAvg / maxRollingVal) * chartHeight;
                      return `${x},${y}`;
                    })
                    .join(" ");

                  return (
                    <g>
                      {/* Daily Totals Traced Line */}
                      {n > 1 && (
                        <polyline
                          fill="none"
                          stroke="#94A3B8"
                          strokeWidth="1.5"
                          strokeDasharray="4 4"
                          points={totalPoints}
                        />
                      )}

                      {/* Rolling Avg Traced Line */}
                      {n > 1 && (
                        <polyline
                          fill="none"
                          stroke="#4F46E5"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={rollingPoints}
                        />
                      )}

                      {/* Render data points */}
                      {rollingAvgLogs.map((item, index) => {
                        const x = 35 + index * spacing;
                        const yTotal = chartHeight - (item.total / maxRollingVal) * chartHeight;
                        const yRolling = chartHeight - (item.rollingAvg / maxRollingVal) * chartHeight;

                        return (
                          <g key={index}>
                            <title>{`Date: ${item.date}\nDaily Output: ${item.total.toFixed(2)} MT\n7-Day Rolling Avg: ${item.rollingAvg.toFixed(2)} MT`}</title>
                            <circle cx={x} cy={yRolling} r="4" className="fill-indigo-600 stroke-white stroke-2 shadow-xs" />
                            <circle cx={x} cy={yTotal} r="3" className="fill-slate-400 stroke-white stroke-1" />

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
            <p className="text-xs text-slate-500 text-center">
              Line tracks the moving average, smoothing day-to-day variance to evaluate plant production trajectory.
            </p>
          </div>
        )}

        {activeTab === "production" && (() => {
          const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date));
          const todayStr = new Date().toISOString().split("T")[0];
          const todayLog = logs.find((log) => log.date === todayStr);

          const latestLogDate = sortedLogs[0]?.date;
          const referenceDate = todayLog ? todayStr : (latestLogDate || todayStr);

          const getSumForDays = (numDays: number) => {
            const [y, m, d] = referenceDate.split("-").map(Number);
            const cutoff = new Date(y, m - 1, d - (numDays - 1));
            const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;

            const filtered = logs.filter((log) => log.date >= cutoffStr && log.date <= referenceDate);

            const line1 = filtered.reduce((sum, log) => sum + log.line1, 0);
            const line2 = filtered.reduce((sum, log) => sum + log.line2, 0);
            const line3 = filtered.reduce((sum, log) => sum + log.line3, 0);

            return {
              line1,
              line2,
              line3,
              total: line1 + line2 + line3,
              count: filtered.length,
            };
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
            <div className="space-y-4 font-sans" id="production-summary-tab">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Historical Output Run-rates &bull; Group Performance
                </span>
                <span className="text-xs font-mono text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded font-bold">
                  Benchmark: {referenceDate} ({statsToday.isToday ? "Active Today" : "Latest Recorded Shift"})
                </span>
              </div>

              {/* Stats Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50">
                      <th className="py-2.5 px-4 flex items-center gap-1.5 font-bold">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" /> Timeframe
                      </th>
                      <th className="py-2.5 px-4 text-right text-indigo-700 font-bold">Rajkumar group (MT)</th>
                      <th className="py-2.5 px-4 text-right text-emerald-700 font-bold">Shatrughan group (MT)</th>
                      <th className="py-2.5 px-4 text-right text-amber-700 font-bold">Shivkumar group (MT)</th>
                      <th className="py-2.5 px-4 text-right text-slate-900 bg-slate-100/70 font-bold">Total Finished (MT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 font-sans font-bold text-slate-800">
                        {statsToday.isToday ? "Today (Active)" : `Latest Shift (${statsToday.date})`}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-700">{statsToday.line1.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-700">{statsToday.line2.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-700">{statsToday.line3.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-black text-indigo-700 bg-indigo-50/40">
                        {statsToday.total.toFixed(2)}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 font-sans font-bold text-slate-800">Past 7 Days</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats7.line1.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats7.line2.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats7.line3.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-900 bg-slate-50">
                        {stats7.total.toFixed(2)}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 font-sans font-bold text-slate-800">Past 15 Days</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats15.line1.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats15.line2.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats15.line3.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-900 bg-slate-50">
                        {stats15.total.toFixed(2)}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 font-sans font-bold text-slate-800">Past 30 Days</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats30.line1.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats30.line2.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700">{stats30.line3.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-900 bg-slate-50">
                        {stats30.total.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Bottom Material Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 mt-4 border-t border-slate-100 text-xs">
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
          <span className="text-slate-500 block text-[11px]">Cumulative Finished Bottom Cups:</span>
          <strong className="text-slate-900 font-mono text-sm block mt-0.5">{totalFinishedAllTime.toFixed(2)} MT</strong>
        </div>
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
          <span className="text-slate-500 block text-[11px]">Total Raw Material Reel Consumed:</span>
          <strong className="text-indigo-700 font-mono text-sm block mt-0.5">{totalRawConsumedAllTime.toFixed(2)} MT</strong>
        </div>
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
          <span className="text-slate-500 block text-[11px]">Industrial Scrap Generated:</span>
          <strong className="text-amber-700 font-mono text-sm block mt-0.5">{totalScrapAllTime.toFixed(2)} MT Recycled</strong>
        </div>
      </div>
    </div>
  );
}
