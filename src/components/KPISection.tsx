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

  const overallYieldPercent =
    totalRawConsumed > 0 && totalProduction > 0
      ? (totalProduction / totalRawConsumed) * 100
      : 50;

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

        {/* Single Horizontal Row of 5 Compact Mini-Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {/* Mini-Card 1: Raw Material Stock */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Package className="w-3 h-3 text-indigo-600 shrink-0" />
                  Raw Stock
                </span>
                <span className="font-mono text-indigo-600 normal-case">
                  5d: {safetyBufferStock.toFixed(1)}t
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
              <span>In {totalPurchasedDelivered.toFixed(1)}t</span>
              <span>Out {totalRawConsumed.toFixed(1)}t</span>
            </div>
          </div>

          {/* Mini-Card 2: Stock Runway */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <CalendarDays className="w-3 h-3 text-amber-600 shrink-0" />
                  Runway
                </span>
                <span className="font-mono text-slate-500 normal-case">7d avg</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl font-mono font-bold text-slate-950 tabular-nums leading-none">
                  {avgDailyConsumption > 0 ? daysOfStockRemaining.toFixed(1) : "N/A"}
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-400">Days</span>
              </div>
            </div>
            <div className="text-[10px] text-slate-600 flex items-center justify-between">
              <span>Burn Rate</span>
              <strong className="font-mono text-slate-900">{avgDailyConsumption.toFixed(2)} MT/d</strong>
            </div>
          </div>

          {/* Mini-Card 3: Next Consignment */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-2">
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
            </div>
          </div>

          {/* Mini-Card 4: Output & Yield */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-2">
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
              <span>Scrap <strong className="text-amber-700">{totalScrap.toFixed(1)}t</strong></span>
              <span>{(totalProduction > 0 ? lineMetrics.line1Avg + lineMetrics.line2Avg + lineMetrics.line3Avg : 0).toFixed(2)}/run</span>
            </div>
          </div>

          {/* Mini-Card 5: Press Groups */}
          <div className="col-span-2 md:col-span-2 lg:col-span-1 rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Layers className="w-3 h-3 text-slate-500 shrink-0" />
                Press Groups
              </span>
              <span className="font-mono normal-case text-slate-400">Share</span>
            </div>
            <div className="space-y-1">
              {[
                { label: "Rajkumar", total: lineMetrics.line1Total, color: "bg-indigo-600", dot: "bg-indigo-600" },
                { label: "Shatrughan", total: lineMetrics.line2Total, color: "bg-emerald-600", dot: "bg-emerald-600" },
                { label: "Shivkumar", total: lineMetrics.line3Total, color: "bg-amber-500", dot: "bg-amber-500" },
              ].map((grp) => {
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
                    <span className="font-mono text-slate-700 font-semibold w-10 text-right shrink-0">
                      {grp.total.toFixed(1)}t
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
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
