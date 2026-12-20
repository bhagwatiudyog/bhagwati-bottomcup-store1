import { useState } from "react";
import {
  AlertTriangle,
  ShieldCheck,
  CalendarDays,
  X,
  CheckCircle2,
  Clock,
  Calculator,
  ArrowUpRight,
  TrendingUp,
  Layers,
  Package,
} from "lucide-react";
import { DashboardMetrics } from "../types";

interface KPISectionProps {
  metrics: DashboardMetrics;
  onNavigateToAudit?: () => void;
}

export default function KPISection({ metrics, onNavigateToAudit }: KPISectionProps) {
  const {
    currentStock,
    avgDailyConsumption,
    daysOfStockRemaining,
    safetyBufferStock,
    isReorderRequired,
    totalProduction,
    totalScrap,
    lineMetrics,
    totalPurchasedDelivered = 0,
    totalRawConsumed = 0,
    nextConsignmentDate,
    daysUntilNextConsignment,
    isConsignmentOverdue,
    overdueDays = 0,
    stockGapBeforeConsignment,
    hasPendingConsignment,
    totalPendingQuantity = 0,
  } = metrics;

  const [showFormulaModal, setShowFormulaModal] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<
    "stock" | "runway" | "incoming" | "output" | "groups" | null
  >(null);

  const overallYieldPercent =
    totalRawConsumed > 0 && totalProduction > 0
      ? (totalProduction / totalRawConsumed) * 100
      : 50;

  const bufferDelta = currentStock - safetyBufferStock;
  const totalRunAvg =
    totalProduction > 0 ? lineMetrics.line1Avg + lineMetrics.line2Avg + lineMetrics.line3Avg : 0;
  const groupData = [
    {
      label: "Rajkumar",
      total: lineMetrics.line1Total,
      avg: lineMetrics.line1Avg,
      color: "bg-indigo-600",
      dot: "bg-indigo-600",
    },
    {
      label: "Shatrughan",
      total: lineMetrics.line2Total,
      avg: lineMetrics.line2Avg,
      color: "bg-emerald-600",
      dot: "bg-emerald-600",
    },
    {
      label: "Shivkumar",
      total: lineMetrics.line3Total,
      avg: lineMetrics.line3Avg,
      color: "bg-amber-500",
      dot: "bg-amber-500",
    },
  ];
  const topGroup = [...groupData].sort((a, b) => b.total - a.total)[0];
  const topGroupShare = totalProduction > 0 ? (topGroup.total / totalProduction) * 100 : 0;

  const scrollToCharts = () => {
    const el = document.getElementById("analytics-engine-panel");
    el?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="space-y-4" id="kpi-section">
      {/* Critical Reorder Banner */}
      {isReorderRequired && (
        <div className="bg-rose-50/90 border border-rose-200 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-rose-950 tracking-tight">
                Run Out Risk &middot; Reorder Raw Material
              </h3>
              <p className="text-xs text-rose-800">
                Only <span className="font-mono font-bold text-rose-950">{daysOfStockRemaining.toFixed(1)} days</span> of stock left ({currentStock.toFixed(2)} MT vs. {safetyBufferStock.toFixed(1)} MT 5-day buffer).
              </p>
            </div>
          </div>
          {onNavigateToAudit && (
            <button
              type="button"
              onClick={onNavigateToAudit}
              className="self-start sm:self-auto px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-xs shrink-0"
            >
              Inspect Deliveries
            </button>
          )}
        </div>
      )}

      {/* Unified Plant Operations Summary Section with Horizontal Mini-Cards */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-3.5 sm:p-4 space-y-3">
        {/* Compact Section Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center shrink-0">
              <Package className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900">
              Plant Operations Summary
            </span>
            {isReorderRequired ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full ring-1 ring-inset ring-rose-200">
                <AlertTriangle className="w-3 h-3" />
                Below 5d Buffer
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full ring-1 ring-inset ring-emerald-200">
                <ShieldCheck className="w-3 h-3" />
                Healthy Stock
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowFormulaModal(true)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
              title="View calculation methodology"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Formula</span>
            </button>
            {onNavigateToAudit && (
              <button
                type="button"
                onClick={onNavigateToAudit}
                className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] text-slate-600 hover:text-indigo-700 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer transition-colors"
              >
                <span>Deliveries</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Single Horizontal Row of 5 Interactive Mini-Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {/* Mini-Card 1: Raw Material Stock */}
          <div
            role="button"
            tabIndex={0}
            onMouseEnter={() => setHoveredCard("stock")}
            onMouseLeave={() => setHoveredCard((c) => (c === "stock" ? null : c))}
            onFocus={() => setHoveredCard("stock")}
            onBlur={() => setHoveredCard((c) => (c === "stock" ? null : c))}
            onClick={() => onNavigateToAudit?.()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateToAudit?.();
              }
            }}
            className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-all duration-150 cursor-pointer outline-none ${
              hoveredCard === "stock"
                ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
                : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Package className="w-3 h-3 text-indigo-600 shrink-0" />
                  Raw Stock
                </span>
                <span className="font-mono text-indigo-600 normal-case">
                  {hoveredCard === "stock"
                    ? `${bufferDelta >= 0 ? "+" : ""}${bufferDelta.toFixed(1)}t vs 5d`
                    : `5d: ${safetyBufferStock.toFixed(1)}t`}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl font-mono font-bold text-slate-950 tabular-nums leading-none">
                  {currentStock.toFixed(2)}
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-400">MT</span>
              </div>
              <div className="mt-2 h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isReorderRequired
                      ? "bg-rose-500"
                      : currentStock > safetyBufferStock * 1.5
                      ? "bg-emerald-500"
                      : "bg-indigo-600"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(5, (currentStock / (safetyBufferStock * 2 || 1)) * 100))}%`,
                  }}
                />
              </div>
            </div>
            <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between">
              {hoveredCard === "stock" ? (
                <span className="text-indigo-700 font-semibold truncate">
                  {bufferDelta >= 0
                    ? `Buffer +${bufferDelta.toFixed(1)}t · Deliveries ↗`
                    : `Deficit ${bufferDelta.toFixed(1)}t · Reorder ↗`}
                </span>
              ) : (
                <>
                  <span>In {totalPurchasedDelivered.toFixed(1)}t</span>
                  <span>Out {totalRawConsumed.toFixed(1)}t</span>
                </>
              )}
            </div>
          </div>

          {/* Mini-Card 2: Stock Runway */}
          <div
            role="button"
            tabIndex={0}
            onMouseEnter={() => setHoveredCard("runway")}
            onMouseLeave={() => setHoveredCard((c) => (c === "runway" ? null : c))}
            onFocus={() => setHoveredCard("runway")}
            onBlur={() => setHoveredCard((c) => (c === "runway" ? null : c))}
            onClick={() => setShowFormulaModal(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowFormulaModal(true);
              }
            }}
            className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-all duration-150 cursor-pointer outline-none ${
              hoveredCard === "runway"
                ? "bg-white border-amber-400 ring-2 ring-amber-500/15 shadow-md -translate-y-0.5"
                : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <CalendarDays className="w-3 h-3 text-amber-600 shrink-0" />
                  Runway
                </span>
                <span className="font-mono text-slate-500 normal-case">
                  {hoveredCard === "runway" ? "Formula ↗" : "7d avg"}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl font-mono font-bold text-slate-950 tabular-nums leading-none">
                  {avgDailyConsumption > 0 ? daysOfStockRemaining.toFixed(1) : "N/A"}
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-400">Days</span>
              </div>
            </div>
            <div className="text-[10px] text-slate-600 flex items-center justify-between">
              {hoveredCard === "runway" ? (
                <span className="font-mono font-semibold text-amber-700 truncate">
                  5d Buffer: {safetyBufferStock.toFixed(1)}t · Click formula
                </span>
              ) : (
                <>
                  <span>Burn Rate</span>
                  <strong className="font-mono text-slate-900">{avgDailyConsumption.toFixed(2)} MT/d</strong>
                </>
              )}
            </div>
          </div>

          {/* Mini-Card 3: Next Consignment */}
          <div
            role="button"
            tabIndex={0}
            onMouseEnter={() => setHoveredCard("incoming")}
            onMouseLeave={() => setHoveredCard((c) => (c === "incoming" ? null : c))}
            onFocus={() => setHoveredCard("incoming")}
            onBlur={() => setHoveredCard((c) => (c === "incoming" ? null : c))}
            onClick={() => onNavigateToAudit?.()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateToAudit?.();
              }
            }}
            className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-all duration-150 cursor-pointer outline-none ${
              hoveredCard === "incoming"
                ? isConsignmentOverdue
                  ? "bg-white border-rose-400 ring-2 ring-rose-500/15 shadow-md -translate-y-0.5"
                  : "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
                : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-indigo-600 shrink-0" />
                  Incoming
                </span>
                {totalPendingQuantity > 0 && (
                  <span className="font-mono text-amber-700 font-bold normal-case">
                    +{totalPendingQuantity.toFixed(1)}t
                  </span>
                )}
              </div>
              {hasPendingConsignment && nextConsignmentDate ? (
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="text-sm font-mono font-bold text-slate-950 tabular-nums">
                    {nextConsignmentDate}
                  </span>
                  {isConsignmentOverdue ? (
                    <span className="font-mono font-semibold text-[10px] bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded-full ring-1 ring-inset ring-rose-200 shrink-0">
                      -{overdueDays}d
                    </span>
                  ) : (
                    <span className="font-mono font-semibold text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-full ring-1 ring-inset ring-indigo-200 shrink-0">
                      {daysUntilNextConsignment === 0 ? "Today" : `in ${daysUntilNextConsignment}d`}
                    </span>
                  )}
                </div>
              ) : (
                <div className="mt-2 text-[11px] font-medium text-slate-400">
                  No pending orders
                </div>
              )}
            </div>
            <div className="text-[10px] flex items-center justify-between">
              {hoveredCard === "incoming" ? (
                <span className="font-mono font-semibold text-indigo-700 truncate">
                  {totalPendingQuantity > 0
                    ? `With stock: ${(currentStock + totalPendingQuantity).toFixed(1)}t · Logs ↗`
                    : "Click to view Deliveries ↗"}
                </span>
              ) : (
                <>
                  <span className="text-slate-500">Coverage</span>
                  {hasPendingConsignment && nextConsignmentDate ? (
                    isConsignmentOverdue ? (
                      <span className="font-mono font-semibold text-amber-700">
                        Lasts {daysOfStockRemaining.toFixed(1)}d
                      </span>
                    ) : stockGapBeforeConsignment !== undefined ? (
                      stockGapBeforeConsignment >= 0 ? (
                        <span className="font-mono font-semibold text-emerald-700 inline-flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          +{stockGapBeforeConsignment.toFixed(1)}d
                        </span>
                      ) : (
                        <span className="font-mono font-semibold text-rose-700 inline-flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          -{Math.abs(stockGapBeforeConsignment).toFixed(1)}d
                        </span>
                      )
                    ) : (
                      <span className="text-slate-400 font-mono">&mdash;</span>
                    )
                  ) : (
                    <span className="text-slate-400 font-mono">&mdash;</span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Mini-Card 4: Output & Yield */}
          <div
            role="button"
            tabIndex={0}
            onMouseEnter={() => setHoveredCard("output")}
            onMouseLeave={() => setHoveredCard((c) => (c === "output" ? null : c))}
            onFocus={() => setHoveredCard("output")}
            onBlur={() => setHoveredCard((c) => (c === "output" ? null : c))}
            onClick={scrollToCharts}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                scrollToCharts();
              }
            }}
            className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-all duration-150 cursor-pointer outline-none ${
              hoveredCard === "output"
                ? "bg-white border-emerald-400 ring-2 ring-emerald-500/15 shadow-md -translate-y-0.5"
                : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-emerald-600 shrink-0" />
                  Output
                </span>
                <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 rounded-full text-[9px] font-mono font-semibold normal-case">
                  {overallYieldPercent.toFixed(1)}% Yield
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl font-mono font-bold text-slate-950 tabular-nums leading-none">
                  {totalProduction.toFixed(2)}
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-400">MT</span>
              </div>
            </div>
            <div className="text-[10px] text-slate-500 flex items-center justify-between font-mono">
              {hoveredCard === "output" ? (
                <span className="text-emerald-700 font-semibold truncate">
                  Raw Used: {totalRawConsumed.toFixed(1)}t · Charts ↗
                </span>
              ) : (
                <>
                  <span>Scrap <strong className="text-amber-700">{totalScrap.toFixed(1)}t</strong></span>
                  <span>{totalRunAvg.toFixed(2)}/run</span>
                </>
              )}
            </div>
          </div>

          {/* Mini-Card 5: Press Groups */}
          <div
            role="button"
            tabIndex={0}
            onMouseEnter={() => setHoveredCard("groups")}
            onMouseLeave={() => setHoveredCard((c) => (c === "groups" ? null : c))}
            onFocus={() => setHoveredCard("groups")}
            onBlur={() => setHoveredCard((c) => (c === "groups" ? null : c))}
            onClick={scrollToCharts}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                scrollToCharts();
              }
            }}
            className={`col-span-2 md:col-span-2 lg:col-span-1 rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer outline-none ${
              hoveredCard === "groups"
                ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
                : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Layers className="w-3 h-3 text-slate-500 shrink-0" />
                Press Groups
              </span>
              <span className="font-mono normal-case text-slate-500">
                {hoveredCard === "groups" ? `Top: ${topGroup.label}` : "Share"}
              </span>
            </div>
            <div className="space-y-1">
              {groupData.map((grp) => {
                const share = totalProduction > 0 ? (grp.total / totalProduction) * 100 : 0;
                return (
                  <div key={grp.label} className="flex items-center gap-1.5 text-[10px]">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${grp.dot}`} />
                    <span className="font-medium text-slate-700 w-16 truncate">{grp.label}</span>
                    <div className="flex-1 h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${grp.color}`}
                        style={{ width: `${Math.min(100, Math.max(3, share))}%` }}
                      />
                    </div>
                    <span className="font-mono text-slate-700 font-semibold w-12 text-right shrink-0">
                      {hoveredCard === "groups" ? `${share.toFixed(0)}%` : `${grp.total.toFixed(1)}t`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Interactive Live Telemetry Inspector Strip */}
        <div className="min-h-[26px] px-3 py-1 rounded-xl bg-slate-50/85 border border-slate-200/60 flex items-center justify-between gap-2 text-[11px] text-slate-600 transition-colors">
          <span className="font-mono truncate">
            {hoveredCard === "stock" &&
              `Stock Balance: ${totalPurchasedDelivered.toFixed(2)} MT delivered − ${totalRawConsumed.toFixed(2)} MT consumed = ${currentStock.toFixed(2)} MT (${bufferDelta >= 0 ? `+${bufferDelta.toFixed(2)} MT above` : `${Math.abs(bufferDelta).toFixed(2)} MT below`} 5d buffer)`}
            {hoveredCard === "runway" &&
              `Runway Calculation: ${currentStock.toFixed(2)} MT ÷ ${avgDailyConsumption.toFixed(2)} MT/day (7-calendar-day burn) = ${avgDailyConsumption > 0 ? `${daysOfStockRemaining.toFixed(1)} days` : "N/A"} · Click to inspect Formula`}
            {hoveredCard === "incoming" &&
              (hasPendingConsignment && nextConsignmentDate
                ? `Incoming Schedule: +${totalPendingQuantity.toFixed(2)} MT pending (earliest ${nextConsignmentDate}${isConsignmentOverdue ? `, overdue ${overdueDays}d` : ""}) · Total projected: ${(currentStock + totalPendingQuantity).toFixed(2)} MT`
                : `Incoming Schedule: No pending consignments · Click to review or log raw material deliveries`)}
            {hoveredCard === "output" &&
              `Output & Yield: ${totalProduction.toFixed(2)} MT finished cups from ${totalRawConsumed.toFixed(2)} MT raw (${overallYieldPercent.toFixed(1)}% yield, ${totalScrap.toFixed(2)} MT scrap) · Click for Charts`}
            {hoveredCard === "groups" &&
              `Leading Line: ${topGroup.label} (${topGroup.total.toFixed(2)} MT · ${topGroupShare.toFixed(0)}%) · Avg/run — Rajkumar ${lineMetrics.line1Avg.toFixed(2)}, Shatrughan ${lineMetrics.line2Avg.toFixed(2)}, Shivkumar ${lineMetrics.line3Avg.toFixed(2)} MT`}
            {!hoveredCard &&
              "Hover any card for detailed breakdown · Click a card to jump to Formula, Charts, or Deliveries"}
          </span>
        </div>
      </div>

      {/* Formula & Calculation Modal */}
      {showFormulaModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowFormulaModal(false);
          }}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Calculator className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Days of Stock Runway Formula
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFormulaModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-600">
              <div className="bg-slate-50 border border-slate-200/80 p-4 rounded-xl space-y-1.5 font-mono">
                <div className="text-indigo-700 font-bold text-xs">
                  Runway = Current Stock (MT) &divide; Daily Burn Rate (MT/day)
                </div>
                <div className="text-slate-600 text-xs">
                  = {currentStock.toFixed(2)} MT &divide; {avgDailyConsumption.toFixed(2)} MT/day ={" "}
                  <span className="text-slate-950 font-bold">{daysOfStockRemaining.toFixed(1)} Days</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/70">
                  <span className="font-semibold text-slate-900 block mb-1">
                    1. Physical Raw Stock Balance
                  </span>
                  <p>
                    Delivered: <span className="text-emerald-700 font-mono font-semibold">{totalPurchasedDelivered.toFixed(2)} MT</span> &middot; Consumed:{" "}
                    <span className="text-amber-700 font-mono font-semibold">-{totalRawConsumed.toFixed(2)} MT</span> (uses per-run actual raw/yield, defaulting to 2.0&times;)
                  </p>
                </div>

                <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/70">
                  <span className="font-semibold text-slate-900 block mb-1">
                    2. 7-Calendar-Day Rolling Burn Rate
                  </span>
                  <p>
                    Sums raw material consumed across the latest 7 calendar days (ending on the newest production date) divided by the calendar day span:{" "}
                    <span className="text-indigo-700 font-mono font-semibold">{avgDailyConsumption.toFixed(2)} MT/day</span>.
                  </p>
                </div>

                <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/70">
                  <span className="font-semibold text-slate-900 block mb-1">
                    3. 5-Day Safety Lead Time Buffer
                  </span>
                  <p>
                    5 days &times; {avgDailyConsumption.toFixed(2)} MT/day ={" "}
                    <span className="text-amber-700 font-mono font-semibold">{safetyBufferStock.toFixed(2)} MT</span>. Alerts automatically when stock dips below buffer.
                  </p>
                </div>
              </div>

              <div className="pt-1 text-right">
                <button
                  type="button"
                  onClick={() => setShowFormulaModal(false)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
