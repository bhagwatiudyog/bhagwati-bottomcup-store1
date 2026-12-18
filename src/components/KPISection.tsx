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

  return (
    <div className="space-y-4" id="kpi-section">
      {/* Grid of Bento KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Card 1: Current Raw Material Stock */}
        <div
          className={`${
            isReorderRequired ? "md:col-span-4" : "md:col-span-6"
          } bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-sm relative overflow-hidden transition-all`}
        >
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
                <p className="text-4xl sm:text-5xl font-mono font-black text-slate-900 tracking-tight">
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
                  5-Day Safety Buffer: <span className="font-mono font-bold text-slate-900">{safetyBufferStock.toFixed(2)} MT</span>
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
        <div
          className={`${
            isReorderRequired ? "md:col-span-4" : "md:col-span-6"
          } bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-sm transition-all relative overflow-hidden`}
        >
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
                <p className="text-4xl sm:text-5xl font-mono font-black text-slate-900 tracking-tight">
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
                  How is this calculated?
                </button>
              </div>
            </div>

            <div className="mt-3">
              {isReorderRequired ? (
                <div className="flex items-center gap-2 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>CRITICAL: LESS THAN 5 DAYS RUNWAY REMAINING</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>SECURE RUNWAY ACCORDING TO 5-DAY LEAD TIME</span>
                </div>
              )}
            </div>
          </div>

          {/* Consignment & Delivery Coverage Status */}
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block">
                Consignment &amp; Delivery Coverage
              </span>
              {onNavigateToAudit && (
                <button
                  onClick={onNavigateToAudit}
                  className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer flex items-center gap-1"
                >
                  <span>Manage Deliveries</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {hasPendingConsignment && nextConsignmentDate ? (
              <div className="space-y-2 bg-slate-50/80 p-3 rounded-xl border border-slate-200/80">
                {/* Arrival Date / Overdue Status */}
                <div className="flex flex-wrap items-center justify-between text-xs gap-1">
                  <span className="text-slate-600 font-medium">Scheduled Arrival:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-slate-900">
                      {nextConsignmentDate}
                    </span>
                    {isConsignmentOverdue ? (
                      <span className="font-mono font-bold text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        OVERDUE ({overdueDays} {overdueDays === 1 ? 'day' : 'days'})
                      </span>
                    ) : (
                      <span className="font-mono font-bold text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                        {daysUntilNextConsignment === 0 ? "Arriving Today" : `in ${daysUntilNextConsignment}d`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Stock Gap Assessment */}
                <div className="flex flex-wrap items-center justify-between text-xs gap-1 pt-1.5 border-t border-slate-200/60">
                  <span className="text-slate-600 font-medium">Runway Before Arrival:</span>
                  {isConsignmentOverdue ? (
                    <span className="font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded text-[10px] border border-amber-200">
                      Stock lasts {daysOfStockRemaining.toFixed(1)}d (Awaiting delayed shipment)
                    </span>
                  ) : stockGapBeforeConsignment !== undefined ? (
                    stockGapBeforeConsignment >= 0 ? (
                      <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded text-[10px] border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        +{stockGapBeforeConsignment.toFixed(1)} Days buffer left (SAFE)
                      </span>
                    ) : (
                      <span className="font-mono font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded text-[10px] border border-rose-200 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                        DEFICIT: Runs out {Math.abs(stockGapBeforeConsignment).toFixed(1)}d BEFORE arrival!
                      </span>
                    )
                  ) : (
                    <span className="text-slate-400 font-mono">—</span>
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

        {/* Card 3: Alert Status / Reorder Block (Visible when active risk is flagged) */}
        {isReorderRequired && (
          <div className="md:col-span-4 bg-rose-50 rounded-2xl p-6 flex flex-col items-center justify-center text-center border-2 border-rose-300 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600 mb-2">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-black text-rose-950 leading-tight uppercase tracking-tight">
              RUN OUT RISK<br />REORDER NOW
            </h2>
            <p className="text-rose-800 text-xs mt-2 font-medium">
              Only <span className="font-mono font-bold text-rose-950 text-sm">{daysOfStockRemaining.toFixed(1)} Days</span> of Raw Stock left
            </p>
            <p className="text-[11px] text-rose-700 font-mono mt-1 font-semibold">
              Safety threshold: {safetyBufferStock.toFixed(1)} MT breached
            </p>
          </div>
        )}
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
                      Total Raw Consumed: <span className="text-amber-700 font-mono font-bold">-{totalRawConsumed.toFixed(2)} MT</span> (From {totalProduction.toFixed(2)} MT finished Bottom Cups &times; 2.0 conversion ratio)
                    </p>
                    <p className="text-indigo-700 font-bold mt-1 pt-1 border-t border-slate-200">
                      Current Physical Stock: {currentStock.toFixed(2)} MT
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-900 block mb-1">
                      2. Industrial Scrap &amp; Conversion Constraint:
                    </span>
                    <p className="text-slate-600">
                      Every <span className="text-slate-900 font-bold">1 MT</span> of finished bottom cups requires exactly <span className="text-slate-900 font-bold">2 MT</span> of raw material (50% yield, 50% industrial scrap). Total scrap generated to date: <span className="text-slate-800 font-mono font-bold">{totalScrap.toFixed(2)} MT</span>.
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-900 block mb-1">
                      3. 7-Day Rolling Burn Rate:
                    </span>
                    <p className="text-slate-600">
                      Averages finished production across the latest 7 manufacturing runs and multiplies by 2.0 to calculate current factory consumption velocity: <span className="text-indigo-700 font-mono font-bold">{avgDailyConsumption.toFixed(2)} MT/day</span>.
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
