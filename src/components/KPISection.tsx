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

      {/* 3-Column Bento KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Card 1: Raw Material Stock */}
        <div className="md:col-span-6 lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300/80 transition-all">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">
                    Raw Material Stock
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Delivered physical inventory
                  </span>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[10px] font-mono font-semibold">
                MT
              </span>
            </div>

            <div className="mt-5">
              <div className="flex items-baseline gap-2">
                <p className="text-3xl sm:text-[34px] font-mono font-bold text-slate-950 tracking-tight tabular-nums leading-none">
                  {currentStock.toFixed(2)}
                </p>
                <span className="text-sm font-semibold text-slate-400 font-mono">MT</span>
              </div>

              <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 mt-3 gap-2">
                <span className="flex items-center gap-1.5 font-medium">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isReorderRequired ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
                    }`}
                  />
                  5-Day Buffer:{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {safetyBufferStock.toFixed(2)} MT
                  </span>
                </span>
                {totalPendingQuantity > 0 && (
                  <span className="text-[11px] font-mono font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full ring-1 ring-inset ring-amber-200">
                    +{totalPendingQuantity.toFixed(2)} MT incoming
                  </span>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-4">
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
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
              <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 mt-1.5">
                <span>0 MT</span>
                <span className="text-indigo-600 font-semibold">Target: {safetyBufferStock.toFixed(1)} MT</span>
                <span>{(safetyBufferStock * 2).toFixed(1)} MT+</span>
              </div>
            </div>
          </div>

          <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Delivered: <strong className="text-slate-800 font-mono">{totalPurchasedDelivered.toFixed(1)} MT</strong>
            </span>
            <span>
              Consumed: <strong className="text-slate-800 font-mono">{totalRawConsumed.toFixed(1)} MT</strong>
            </span>
          </div>
        </div>

        {/* Card 2: Days of Stock Runway */}
        <div className="md:col-span-6 lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300/80 transition-all">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-100 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">
                    Stock Runway
                  </span>
                  <span className="text-[11px] text-slate-500">
                    7-day calendar burn rate
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFormulaModal(true)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="View calculation methodology"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Formula</span>
              </button>
            </div>

            <div className="mt-5">
              <div className="flex items-baseline gap-2">
                <p className="text-3xl sm:text-[34px] font-mono font-bold text-slate-950 tracking-tight tabular-nums leading-none">
                  {avgDailyConsumption > 0 ? daysOfStockRemaining.toFixed(1) : "N/A"}
                </p>
                <span className="text-sm font-semibold text-slate-400 font-mono">Days</span>
              </div>
              <div className="text-xs text-slate-500 mt-2.5 flex items-center justify-between gap-2">
                <span>
                  Burn Rate:{" "}
                  <strong className="font-mono text-slate-800">{avgDailyConsumption.toFixed(2)} MT/day</strong>
                </span>
                {isReorderRequired ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full ring-1 ring-inset ring-rose-200">
                    <AlertTriangle className="w-3 h-3" />
                    Below 5d
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full ring-1 ring-inset ring-emerald-200">
                    <ShieldCheck className="w-3 h-3" />
                    Healthy
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Consignment & Delivery Coverage */}
          <div className="mt-4 pt-3.5 border-t border-slate-100">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[11px] font-semibold text-slate-500">
                Next Scheduled Consignment
              </span>
              {onNavigateToAudit && (
                <button
                  type="button"
                  onClick={onNavigateToAudit}
                  className="text-[11px] text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer flex items-center gap-0.5"
                >
                  <span>Deliveries</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {hasPendingConsignment && nextConsignmentDate ? (
              <div className="space-y-1.5 bg-slate-50/80 p-3 rounded-xl border border-slate-200/70">
                <div className="flex flex-wrap items-center justify-between text-xs gap-1">
                  <span className="text-slate-500">Arrival Date</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-slate-900">
                      {nextConsignmentDate}
                    </span>
                    {isConsignmentOverdue ? (
                      <span className="font-mono font-semibold text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full ring-1 ring-inset ring-rose-200 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Overdue {overdueDays}d
                      </span>
                    ) : (
                      <span className="font-mono font-semibold text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full ring-1 ring-inset ring-indigo-200">
                        {daysUntilNextConsignment === 0 ? "Today" : `in ${daysUntilNextConsignment}d`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between text-xs gap-1 pt-1.5 border-t border-slate-200/60">
                  <span className="text-slate-500">Coverage</span>
                  {isConsignmentOverdue ? (
                    <span className="font-mono font-semibold text-amber-700 text-[11px]">
                      Lasts {daysOfStockRemaining.toFixed(1)}d
                    </span>
                  ) : stockGapBeforeConsignment !== undefined ? (
                    stockGapBeforeConsignment >= 0 ? (
                      <span className="font-mono font-semibold text-emerald-700 text-[11px] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        +{stockGapBeforeConsignment.toFixed(1)}d buffer
                      </span>
                    ) : (
                      <span className="font-mono font-semibold text-rose-700 text-[11px] inline-flex items-center gap-1">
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
              <div className="bg-slate-50 p-2.5 rounded-xl text-xs text-slate-500 border border-slate-200/60 text-center">
                No pending consignments scheduled.
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Plant Output & Yield */}
        <div className="md:col-span-12 lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300/80 transition-all">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">
                    Plant Output &amp; Yield
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Cumulative finished cups
                  </span>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 rounded-full text-[10px] font-mono font-semibold">
                {overallYieldPercent.toFixed(1)}% Yield
              </span>
            </div>

            <div className="mt-5">
              <div className="flex items-baseline gap-2">
                <p className="text-3xl sm:text-[34px] font-mono font-bold text-slate-950 tracking-tight tabular-nums leading-none">
                  {totalProduction.toFixed(2)}
                </p>
                <span className="text-sm font-semibold text-slate-400 font-mono">MT</span>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Recycled Scrap: <strong className="font-mono text-amber-700">{totalScrap.toFixed(2)} MT</strong>
              </p>
            </div>

            {/* Group Breakdown Bars */}
            <div className="mt-4 space-y-2">
              {[
                { label: "Rajkumar", total: lineMetrics.line1Total, color: "bg-indigo-600", dot: "bg-indigo-600" },
                { label: "Shatrughan", total: lineMetrics.line2Total, color: "bg-emerald-600", dot: "bg-emerald-600" },
                { label: "Shivkumar", total: lineMetrics.line3Total, color: "bg-amber-500", dot: "bg-amber-500" },
              ].map((grp) => {
                const share = totalProduction > 0 ? (grp.total / totalProduction) * 100 : 0;
                return (
                  <div key={grp.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-700 flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${grp.dot}`} />
                        {grp.label}
                      </span>
                      <span className="font-mono text-slate-600 font-semibold">
                        {grp.total.toFixed(2)} MT <span className="text-slate-400">({share.toFixed(0)}%)</span>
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

          <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              3 Press Groups
            </span>
            <span className="font-mono font-semibold text-slate-800">
              Avg {(totalProduction > 0 ? lineMetrics.line1Avg + lineMetrics.line2Avg + lineMetrics.line3Avg : 0).toFixed(2)} MT/run
            </span>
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
