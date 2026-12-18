import { useState } from "react";
import { AlertTriangle, ShieldCheck, CalendarDays, X, CheckCircle2, Clock, Calculator, ArrowUpRight, TrendingUp, Layers } from "lucide-react";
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

  // Formula explanation modal state
  const [showFormulaModal, setShowFormulaModal] = useState(false);

  const overallYieldPercent =
    totalRawConsumed > 0 && totalProduction > 0
      ? (totalProduction / totalRawConsumed) * 100
      : 50;

  return (
    <div className="space-y-4" id="kpi-section">
      {/* Full-Width Reorder Alert Banner when safety buffer is breached */}
      {isReorderRequired && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-rose-950 uppercase tracking-tight">
                Run Out Risk &bull; Reorder Raw Material Now
              </h3>
              <p className="text-xs text-rose-800 font-medium">
                Only <span className="font-mono font-bold text-rose-950">{daysOfStockRemaining.toFixed(1)} days</span> of raw stock remaining ({currentStock.toFixed(2)} MT vs. {safetyBufferStock.toFixed(1)} MT 5-day safety buffer).
              </p>
            </div>
          </div>
          {onNavigateToAudit && (
            <button
              type="button"
              onClick={onNavigateToAudit}
              className="self-start sm:self-auto px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs shrink-0"
            >
              Inspect Deliveries
            </button>
          )}
        </div>
      )}

      {/* 3-Column Bento KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Card 1: Current Raw Material Stock */}
        <div className="md:col-span-6 lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-sm relative overflow-hidden transition-all">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-blue-500"></div>

          <div>
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider block">
                  Raw Material Stock
                </span>
                <span className="text-xs text-slate-400">
                  Delivered Physical Inventory
                </span>
              </div>
              <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200/80 rounded-lg text-[10px] font-bold uppercase font-mono tracking-wide">
                Metric Tons (MT)
              </span>
            </div>

            <div className="mt-4">
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-mono font-black text-slate-900 tracking-tight tabular-nums">
                  {currentStock.toFixed(2)}
                </p>
                <span className="text-base font-bold text-slate-500 uppercase font-mono">MT</span>
              </div>

              <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 mt-3 gap-2">
                <span className="flex items-center gap-1.5 font-medium">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isReorderRequired ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
                    }`}
                  ></span>
                  5-Day Buffer: <span className="font-mono font-bold text-slate-900">{safetyBufferStock.toFixed(2)} MT</span>
                </span>
                {totalPendingQuantity > 0 && (
                  <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    +{totalPendingQuantity.toFixed(2)} MT incoming
                  </span>
                )}
              </div>
            </div>

            {/* Progress bar towards safety threshold */}
            <div className="mt-4">
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isReorderRequired
                      ? "bg-rose-500"
                      : currentStock > safetyBufferStock * 1.5
                      ? "bg-emerald-500"
                      : "bg-indigo-500"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(5, (currentStock / (safetyBufferStock * 2 || 1)) * 100))}%`,
                  }}
                ></div>
              </div>
              <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 mt-1.5 font-semibold">
                <span>0 MT</span>
                <span className="text-indigo-600 font-bold">Buffer: {safetyBufferStock.toFixed(1)} MT</span>
                <span>{(safetyBufferStock * 2).toFixed(1)} MT+</span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Delivered: <strong className="text-slate-700 font-mono">{totalPurchasedDelivered.toFixed(1)} MT</strong></span>
            <span>Consumed: <strong className="text-slate-700 font-mono">{totalRawConsumed.toFixed(1)} MT</strong></span>
          </div>
        </div>

        {/* Card 2: Days of Stock Runway */}
        <div className="md:col-span-6 lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-sm transition-all relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-emerald-500"></div>

          <div>
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                  Days of Stock Runway
                </span>
                <button
                  onClick={() => setShowFormulaModal(true)}
                  className="text-indigo-600 hover:text-indigo-800 p-1 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                  title="View formula & calculation methodology"
                >
                  <Calculator className="w-3.5 h-3.5" />
                </button>
              </div>
              <CalendarDays className="w-4 h-4 text-slate-400" />
            </div>

            <div className="mt-4">
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-mono font-black text-slate-900 tracking-tight tabular-nums">
                  {avgDailyConsumption > 0 ? daysOfStockRemaining.toFixed(1) : "N/A"}
                </p>
                <span className="text-base font-bold text-slate-500 uppercase font-mono">Days</span>
              </div>
              <div className="text-xs text-slate-500 mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono">Burn Rate (7D): <strong className="text-slate-800">{avgDailyConsumption.toFixed(2)} MT/day</strong></span>
                <button
                  onClick={() => setShowFormulaModal(true)}
                  className="text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer font-medium text-xs"
                >
                  Formula
                </button>
              </div>
            </div>

            <div className="mt-3">
              {isReorderRequired ? (
                <div className="flex items-center gap-2 text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>CRITICAL: &lt; 5 DAYS RUNWAY REMAINING</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>SECURE RUNWAY (&ge; 5-DAY BUFFER)</span>
                </div>
              )}
            </div>
          </div>

          {/* Consignment & Delivery Coverage Status */}
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block">
                Next Consignment
              </span>
              {onNavigateToAudit && (
                <button
                  onClick={onNavigateToAudit}
                  className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer flex items-center gap-1"
                >
                  <span>Deliveries</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {hasPendingConsignment && nextConsignmentDate ? (
              <div className="space-y-2 bg-slate-50/80 p-3 rounded-xl border border-slate-200/80">
                <div className="flex flex-wrap items-center justify-between text-xs gap-1">
                  <span className="text-slate-600 font-medium">Expected:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-slate-900">
                      {nextConsignmentDate}
                    </span>
                    {isConsignmentOverdue ? (
                      <span className="font-mono font-bold text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        OVERDUE ({overdueDays}d)
                      </span>
                    ) : (
                      <span className="font-mono font-bold text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                        {daysUntilNextConsignment === 0 ? "Today" : `in ${daysUntilNextConsignment}d`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between text-xs gap-1 pt-1.5 border-t border-slate-200/60">
                  <span className="text-slate-600 font-medium">Coverage:</span>
                  {isConsignmentOverdue ? (
                    <span className="font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded text-[10px] border border-amber-200">
                      Lasts {daysOfStockRemaining.toFixed(1)}d
                    </span>
                  ) : stockGapBeforeConsignment !== undefined ? (
                    stockGapBeforeConsignment >= 0 ? (
                      <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded text-[10px] border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        +{stockGapBeforeConsignment.toFixed(1)}d buffer
                      </span>
                    ) : (
                      <span className="font-mono font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded text-[10px] border border-rose-200 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                        -{Math.abs(stockGapBeforeConsignment).toFixed(1)}d deficit
                      </span>
                    )
                  ) : (
                    <span className="text-slate-400 font-mono">&mdash;</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 p-2.5 rounded-xl text-xs text-slate-500 italic font-medium border border-slate-200/60 text-center">
                No pending consignments scheduled.
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Plant Output & Yield Summary */}
        <div className="md:col-span-12 lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500"></div>

          <div>
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider block">
                  Plant Output &amp; Yield
                </span>
                <span className="text-xs text-slate-400">
                  Cumulative Finished Bottom Cups
                </span>
              </div>
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-lg text-[10px] font-bold uppercase font-mono tracking-wide flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                {overallYieldPercent.toFixed(1)}% Yield
              </span>
            </div>

            <div className="mt-4">
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-mono font-black text-slate-900 tracking-tight tabular-nums">
                  {totalProduction.toFixed(2)}
                </p>
                <span className="text-base font-bold text-slate-500 uppercase font-mono">MT</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 font-mono">
                Recycled Scrap: <strong className="text-amber-700">{totalScrap.toFixed(2)} MT</strong>
              </p>
            </div>

            {/* Group Breakdown Bars */}
            <div className="mt-4 space-y-2">
              {[
                { label: "Rajkumar", total: lineMetrics.line1Total, color: "bg-indigo-600", text: "text-indigo-700" },
                { label: "Shatrughan", total: lineMetrics.line2Total, color: "bg-emerald-600", text: "text-emerald-700" },
                { label: "Shivkumar", total: lineMetrics.line3Total, color: "bg-amber-500", text: "text-amber-700" },
              ].map((grp) => {
                const share = totalProduction > 0 ? (grp.total / totalProduction) * 100 : 0;
                return (
                  <div key={grp.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className={`font-bold ${grp.text}`}>{grp.label}</span>
                      <span className="text-slate-700 font-semibold">
                        {grp.total.toFixed(2)} MT ({share.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${grp.color} transition-all duration-500`}
                        style={{ width: `${Math.min(100, Math.max(2, share))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              3 Active Press Groups
            </span>
            <span className="font-mono font-bold text-slate-700">
              Avg {(totalProduction > 0 ? lineMetrics.line1Avg + lineMetrics.line2Avg + lineMetrics.line3Avg : 0).toFixed(2)} MT/run
            </span>
          </div>
        </div>
      </div>

      {/* Formula & Calculation Modal */}
      {showFormulaModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  How Days of Stock Runway is Calculated
                </h3>
              </div>
              <button
                onClick={() => setShowFormulaModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-600">
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2 font-mono">
                <div className="text-indigo-700 font-bold text-sm">
                  Days of Stock Runway = Current Stock (MT) &divide; Daily Burn Rate (MT/day)
                </div>
                <div className="text-slate-600 text-xs leading-relaxed">
                  = {currentStock.toFixed(2)} MT &divide; {avgDailyConsumption.toFixed(2)} MT/day ={" "}
                  <span className="text-slate-900 font-bold text-sm">{daysOfStockRemaining.toFixed(1)} Days</span>
                </div>
              </div>

              <div className="space-y-3 font-sans">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Step-by-Step Breakdown with Your Live Data:
                </h4>

                <div className="space-y-2.5">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-900 block mb-1">
                      1. Physical Raw Stock Balance:
                    </span>
                    <p className="text-slate-600">
                      Total Delivered Raw Materials: <span className="text-emerald-700 font-mono font-bold">{totalPurchasedDelivered.toFixed(2)} MT</span>
                    </p>
                    <p className="text-slate-600 mt-0.5">
                      Total Raw Consumed: <span className="text-amber-700 font-mono font-bold">-{totalRawConsumed.toFixed(2)} MT</span> (From {totalProduction.toFixed(2)} MT finished Bottom Cups; defaults to 2.0&times; or uses per-run actual raw/yield)
                    </p>
                    <p className="text-indigo-700 font-bold mt-1 pt-1 border-t border-slate-200">
                      Current Physical Stock: {currentStock.toFixed(2)} MT
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-900 block mb-1">
                      2. Industrial Scrap &amp; Yield Constraint:
                    </span>
                    <p className="text-slate-600">
                      By default, every <span className="text-slate-900 font-bold">1 MT</span> of finished bottom cups consumes <span className="text-slate-900 font-bold">2 MT</span> of raw material (50% yield, 50% industrial scrap), unless actual raw consumed or yield % is logged for a run. Total scrap generated to date: <span className="text-slate-800 font-mono font-bold">{totalScrap.toFixed(2)} MT</span>.
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-900 block mb-1">
                      3. 7-Calendar-Day Rolling Burn Rate:
                    </span>
                    <p className="text-slate-600">
                      Sums raw material consumed across the latest 7 calendar days (ending on the newest production date) and divides by the actual calendar day span (up to 7 days) so skipped days or double-shifts don&apos;t skew velocity: <span className="text-indigo-700 font-mono font-bold">{avgDailyConsumption.toFixed(2)} MT/day</span>.
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-900 block mb-1">
                      4. Safety Lead Time Threshold (5 Days):
                    </span>
                    <p className="text-slate-600">
                      Required buffer stock to survive standard raw material delivery lead time: 5 days &times; {avgDailyConsumption.toFixed(2)} MT/day = <span className="text-amber-700 font-mono font-bold">{safetyBufferStock.toFixed(2)} MT</span>. When current stock dips below this threshold, the "Run Out Risk" alert triggers immediately.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 text-right">
                <button
                  onClick={() => setShowFormulaModal(false)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Close Guide
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
