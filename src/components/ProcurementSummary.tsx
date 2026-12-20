import { useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Download,
  PackageCheck,
  Percent,
  TrendingUp,
  X,
} from "lucide-react";
import { PurchaseLog } from "../types";
import { formatLocalISO } from "../utils/production";

interface ProcurementSummaryProps {
  purchases: PurchaseLog[];
  selectedPartyFilter?: string | null;
  onSelectParty?: (supplier: string | null) => void;
}

interface PartyRow {
  key: string;
  supplier: string;
  deliveriesCount: number;
  totalQty: number;
  pricedQty: number;
  baseSpend: number;
  totalCommission: number;
  pricedCommissionSpend: number;
  minRate: number | null;
  maxRate: number | null;
  lastDate: string;
}

const formatINR = (amount: number, decimals = 0) =>
  `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;

export default function ProcurementSummary({
  purchases,
  selectedPartyFilter = null,
  onSelectParty,
}: ProcurementSummaryProps) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState<"delivered" | "pending" | "all">("delivered");
  const [activePreset, setActivePreset] = useState<"all" | "month" | "30d" | "90d" | "fy" | "custom">("all");
  const [hoveredKpi, setHoveredKpi] = useState<"procured" | "landed" | "comm" | "leader" | null>(null);
  const [hoveredPartyKey, setHoveredPartyKey] = useState<string | null>(null);

  const todayStr = useMemo(() => formatLocalISO(new Date()), []);

  const isPending = (p: PurchaseLog) => {
    if (p.status === "pending") return true;
    if (p.status === "delivered") return false;
    return p.date > todayStr;
  };

  const applyPreset = (preset: "all" | "month" | "30d" | "90d" | "fy") => {
    setActivePreset(preset);
    const now = new Date();
    const end = formatLocalISO(now);

    if (preset === "all") {
      setFromDate("");
      setToDate("");
      return;
    }
    if (preset === "month") {
      const start = formatLocalISO(new Date(now.getFullYear(), now.getMonth(), 1));
      setFromDate(start);
      setToDate(end);
      return;
    }
    if (preset === "30d") {
      const start = formatLocalISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
      setFromDate(start);
      setToDate(end);
      return;
    }
    if (preset === "90d") {
      const start = formatLocalISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89));
      setFromDate(start);
      setToDate(end);
      return;
    }
    if (preset === "fy") {
      // Indian Financial Year (Apr 1 - Mar 31)
      const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      setFromDate(`${fyStartYear}-04-01`);
      setToDate(end);
    }
  };

  // All normalized party names for dropdown
  const allParties = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of purchases) {
      const name = (p.supplier || "Standard").trim() || "Standard";
      const key = name.toLowerCase();
      if (!map.has(key)) map.set(key, name);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [purchases]);

  // Purchases matching date range and party (before status split, for live status badges)
  const scopedByDateAndParty = useMemo(() => {
    return purchases.filter((p) => {
      if (fromDate && p.date < fromDate) return false;
      if (toDate && p.date > toDate) return false;
      if (selectedPartyFilter) {
        const name = (p.supplier || "Standard").trim().toLowerCase();
        if (name !== selectedPartyFilter.trim().toLowerCase()) return false;
      }
      return true;
    });
  }, [purchases, fromDate, toDate, selectedPartyFilter]);

  const statusStats = useMemo(() => {
    let deliveredCount = 0;
    let deliveredQty = 0;
    let pendingCount = 0;
    let pendingQty = 0;
    let overdueCount = 0;

    for (const p of scopedByDateAndParty) {
      const qty = Number(p.quantity) || 0;
      if (isPending(p)) {
        pendingCount += 1;
        pendingQty += qty;
        if (p.date < todayStr) overdueCount += 1;
      } else {
        deliveredCount += 1;
        deliveredQty += qty;
      }
    }

    return {
      deliveredCount,
      deliveredQty,
      pendingCount,
      pendingQty,
      overdueCount,
      totalCount: scopedByDateAndParty.length,
    };
  }, [scopedByDateAndParty, todayStr]);

  // Purchases filtered by date range, party, and consignment status
  const dateFilteredPurchases = useMemo(() => {
    return scopedByDateAndParty.filter((p) => {
      const pending = isPending(p);
      if (statusFilter === "delivered" && pending) return false;
      if (statusFilter === "pending" && !pending) return false;
      return true;
    });
  }, [scopedByDateAndParty, statusFilter, todayStr]);

  // Party-wise aggregation (always computed across date-filtered deliveries; if party filter set, shows that party)
  const partyRows = useMemo(() => {
    const map = new Map<string, PartyRow>();

    for (const p of dateFilteredPurchases) {
      const supplier = (p.supplier || "Standard").trim() || "Standard";
      const key = supplier.toLowerCase();
      const qty = Number(p.quantity) || 0;
      const hasRate =
        p.costPerTon !== undefined && p.costPerTon !== null && !isNaN(p.costPerTon) && p.costPerTon > 0;
      const rate = hasRate ? Number(p.costPerTon) : 0;
      const hasComm =
        p.commission !== undefined && p.commission !== null && !isNaN(p.commission) && p.commission > 0;
      const comm = hasComm ? Number(p.commission) : 0;

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          supplier,
          deliveriesCount: 1,
          totalQty: qty,
          pricedQty: hasRate ? qty : 0,
          baseSpend: hasRate ? qty * rate : 0,
          totalCommission: qty * comm,
          pricedCommissionSpend: hasRate ? qty * comm : 0,
          minRate: hasRate ? rate : null,
          maxRate: hasRate ? rate : null,
          lastDate: p.date,
        });
      } else {
        existing.deliveriesCount += 1;
        existing.totalQty += qty;
        if (hasRate) {
          existing.pricedQty += qty;
          existing.baseSpend += qty * rate;
          existing.pricedCommissionSpend += qty * comm;
          existing.minRate = existing.minRate === null ? rate : Math.min(existing.minRate, rate);
          existing.maxRate = existing.maxRate === null ? rate : Math.max(existing.maxRate, rate);
        }
        existing.totalCommission += qty * comm;
        if (p.date > existing.lastDate) existing.lastDate = p.date;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalQty - a.totalQty);
  }, [dateFilteredPurchases]);

  // Aggregate range KPIs
  const summary = useMemo(() => {
    let totalQty = 0;
    let pricedQty = 0;
    let baseSpend = 0;
    let totalCommission = 0;
    let pricedCommissionSpend = 0;

    for (const row of partyRows) {
      totalQty += row.totalQty;
      pricedQty += row.pricedQty;
      baseSpend += row.baseSpend;
      totalCommission += row.totalCommission;
      pricedCommissionSpend += row.pricedCommissionSpend;
    }

    const weightedAvgCommission = totalQty > 0 ? totalCommission / totalQty : 0;
    const weightedAvgLandedRate =
      pricedQty > 0 ? (baseSpend + pricedCommissionSpend) / pricedQty : null;
    const totalSpend = baseSpend + totalCommission;
    const topParty = partyRows[0] || null;
    const topPartyShare = topParty && totalQty > 0 ? (topParty.totalQty / totalQty) * 100 : 0;

    return {
      deliveriesCount: dateFilteredPurchases.length,
      totalQty,
      pricedQty,
      baseSpend,
      totalCommission,
      totalSpend,
      weightedAvgCommission,
      weightedAvgLandedRate,
      topParty,
      topPartyShare,
    };
  }, [partyRows, dateFilteredPurchases.length]);

  const handleExportCSV = () => {
    if (partyRows.length === 0) return;
    const headers = [
      "Party / Supplier",
      "Deliveries",
      "Qty Sourced (MT)",
      "Share %",
      "Priced Qty (MT)",
      "Avg Commission + Freight (INR/MT)",
      "Total Commission + Freight (INR)",
      "Effective Landed Avg (INR/MT)",
      "Total Spend Incl Comm + Freight (INR)",
      "Last Delivery Date",
    ];
    const rows = partyRows.map((row) => {
      const share = summary.totalQty > 0 ? (row.totalQty / summary.totalQty) * 100 : 0;
      const avgComm = row.totalQty > 0 ? row.totalCommission / row.totalQty : 0;
      const landedAvg = row.pricedQty > 0 ? (row.baseSpend + row.pricedCommissionSpend) / row.pricedQty : 0;
      const totalSpend = row.baseSpend + row.totalCommission;
      return [
        `"${row.supplier.replace(/"/g, '""')}"`,
        row.deliveriesCount,
        row.totalQty.toFixed(2),
        share.toFixed(1),
        row.pricedQty.toFixed(2),
        avgComm.toFixed(2),
        row.totalCommission.toFixed(2),
        landedAvg.toFixed(2),
        totalSpend.toFixed(2),
        row.lastDate,
      ];
    });
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `procurement_party_summary_${fromDate || "all"}_to_${toDate || todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-3.5 sm:p-4 space-y-3"
      id="procurement-summary-panel"
    >
      {/* Compact Header, Live Consignment Status & CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center shrink-0">
            <Building2 className="w-3.5 h-3.5" />
          </div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Procurement &amp; Party Analytics
          </h3>
          {(fromDate || toDate || selectedPartyFilter || statusFilter !== "delivered") && (
            <button
              type="button"
              onClick={() => {
                applyPreset("all");
                setStatusFilter("delivered");
                onSelectParty?.(null);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 text-[10px] font-semibold hover:bg-indigo-100 cursor-pointer"
              title="Reset date, party, and status filters"
            >
              <span>{selectedPartyFilter || (fromDate || toDate ? `${fromDate || "Start"} → ${toDate || "Today"}` : statusFilter)}</span>
              <X className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 bg-slate-100/80 p-0.5 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setStatusFilter("delivered")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                statusFilter === "delivered"
                  ? "bg-white text-slate-950 shadow-2xs ring-1 ring-emerald-300"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Delivered</span>
              <span className="font-mono text-[10px] text-slate-500">
                {statusStats.deliveredCount}&middot;{statusStats.deliveredQty.toFixed(0)}t
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter("pending")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                statusFilter === "pending"
                  ? "bg-white text-slate-950 shadow-2xs ring-1 ring-amber-300"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  statusStats.overdueCount > 0 ? "bg-rose-500" : "bg-amber-500"
                }`}
              />
              <span>Pending</span>
              <span className="font-mono text-[10px] text-slate-500">
                {statusStats.pendingCount}&middot;{statusStats.pendingQty.toFixed(0)}t
              </span>
              {statusStats.overdueCount > 0 && (
                <span className="px-1 rounded bg-rose-50 text-rose-700 font-mono text-[9px] font-bold">
                  {statusStats.overdueCount}!
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                statusFilter === "all"
                  ? "bg-white text-slate-950 shadow-2xs ring-1 ring-indigo-300"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>All</span>
              <span className="font-mono text-[10px] text-slate-500">({statusStats.totalCount})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={partyRows.length === 0}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-[11px] font-semibold rounded-xl transition-all cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Single Row: Quick Date Presets + From Date + To Date + Party Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
        <div className="flex items-center bg-slate-100/90 p-0.5 rounded-xl text-[11px] font-semibold gap-0.5 shrink-0 overflow-x-auto">
          {[
            { id: "all" as const, label: "All Time" },
            { id: "month" as const, label: "Month" },
            { id: "30d" as const, label: "30D" },
            { id: "90d" as const, label: "90D" },
            { id: "fy" as const, label: "FY" },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap flex-1 lg:flex-initial text-center ${
                activePreset === p.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 flex-1 min-w-0">
          <div
            className="flex items-center gap-1 sm:gap-1.5 border border-slate-200 rounded-xl bg-slate-50/70 focus-within:bg-white focus-within:border-indigo-500 px-1.5 sm:px-2.5 py-1.5 transition-colors min-w-0"
            title="From Date"
          >
            <span className="hidden sm:flex text-[10px] font-semibold text-slate-500 shrink-0 items-center gap-1 uppercase">
              <Calendar className="w-3 h-3 text-indigo-600" />
              From
            </span>
            <input
              type="date"
              aria-label="From Date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setActivePreset("custom");
              }}
              className="w-full min-w-0 text-[10px] sm:text-xs bg-transparent focus:outline-none font-mono text-slate-900"
            />
          </div>

          <div
            className="flex items-center gap-1 sm:gap-1.5 border border-slate-200 rounded-xl bg-slate-50/70 focus-within:bg-white focus-within:border-indigo-500 px-1.5 sm:px-2.5 py-1.5 transition-colors min-w-0"
            title="To Date"
          >
            <span className="hidden sm:flex text-[10px] font-semibold text-slate-500 shrink-0 items-center gap-1 uppercase">
              <Calendar className="w-3 h-3 text-indigo-600" />
              To
            </span>
            <input
              type="date"
              aria-label="To Date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setActivePreset("custom");
              }}
              className="w-full min-w-0 text-[10px] sm:text-xs bg-transparent focus:outline-none font-mono text-slate-900"
            />
          </div>

          <div
            className="flex items-center gap-1 sm:gap-1.5 border border-slate-200 rounded-xl bg-slate-50/70 focus-within:bg-white focus-within:border-indigo-500 px-1.5 sm:px-2.5 py-1.5 transition-colors min-w-0"
            title="Party / Supplier"
          >
            <span className="hidden sm:inline text-[10px] font-semibold text-slate-500 shrink-0 uppercase">
              Party
            </span>
            <select
              aria-label="Party / Supplier"
              value={selectedPartyFilter || "all"}
              onChange={(e) => onSelectParty?.(e.target.value === "all" ? null : e.target.value)}
              className="w-full min-w-0 text-[11px] sm:text-xs bg-transparent focus:outline-none text-slate-900 font-semibold cursor-pointer truncate"
            >
              <option value="all">All Parties ({allParties.length})</option>
              {allParties.map((party) => (
                <option key={party} value={party}>
                  {party}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Inverted Date Range Warning */}
      {fromDate && toDate && fromDate > toDate && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>Date range inverted:</strong> From ({fromDate}) is after To ({toDate}).
          </span>
          <button
            type="button"
            onClick={() => {
              const nextFrom = toDate;
              const nextTo = fromDate;
              setFromDate(nextFrom);
              setToDate(nextTo);
            }}
            className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg font-semibold text-[11px] cursor-pointer shrink-0"
          >
            Swap Dates
          </button>
        </div>
      )}

      {/* Horizontal Row of 4 Compact Interactive Procurement Mini-Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Mini-Card 1: Procured Tonnage */}
        <div
          role="button"
          tabIndex={0}
          onMouseEnter={() => setHoveredKpi("procured")}
          onMouseLeave={() => setHoveredKpi((k) => (k === "procured" ? null : k))}
          onFocus={() => setHoveredKpi("procured")}
          onBlur={() => setHoveredKpi((k) => (k === "procured" ? null : k))}
          onClick={() => setStatusFilter((s) => (s === "all" ? "delivered" : "all"))}
          className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer outline-none ${
            hoveredKpi === "procured"
              ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
              : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1">
              <PackageCheck className="w-3 h-3 text-indigo-600 shrink-0" />
              Procured
            </span>
            <span className="font-mono text-slate-500 normal-case">
              {partyRows.length} {partyRows.length === 1 ? "party" : "parties"}
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-mono font-bold text-slate-950 tabular-nums leading-none">
              {summary.totalQty.toFixed(2)}
            </span>
            <span className="text-[11px] font-mono font-semibold text-slate-400">MT</span>
          </div>
          <div className="text-[10px] truncate">
            {hoveredKpi === "procured" ? (
              <span className="font-semibold text-indigo-700 font-mono">
                {statusFilter === "delivered" ? "Click to include Pending ↗" : "Click for Delivered Only ↗"}
              </span>
            ) : (
              <span className="text-slate-500 font-mono">
                {summary.deliveriesCount} {summary.deliveriesCount === 1 ? "delivery" : "deliveries"}
              </span>
            )}
          </div>
        </div>

        {/* Mini-Card 2: Effective Landed Avg */}
        <div
          role="button"
          tabIndex={0}
          onMouseEnter={() => setHoveredKpi("landed")}
          onMouseLeave={() => setHoveredKpi((k) => (k === "landed" ? null : k))}
          onFocus={() => setHoveredKpi("landed")}
          onBlur={() => setHoveredKpi((k) => (k === "landed" ? null : k))}
          className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer outline-none ${
            hoveredKpi === "landed"
              ? "bg-white border-emerald-400 ring-2 ring-emerald-500/15 shadow-md -translate-y-0.5"
              : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-600 shrink-0" />
              Landed Avg
            </span>
            <span className="font-mono text-emerald-700 normal-case">
              {summary.pricedQty.toFixed(0)}/{summary.totalQty.toFixed(0)}t
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-mono font-bold text-indigo-700 tabular-nums leading-none">
              {summary.weightedAvgLandedRate !== null ? formatINR(summary.weightedAvgLandedRate) : "—"}
            </span>
            <span className="text-[11px] font-mono font-semibold text-slate-400">/MT</span>
          </div>
          <div className="text-[10px] font-mono truncate">
            {hoveredKpi === "landed" ? (
              <span className="font-semibold text-emerald-700">
                Base + Comm/Frt · {formatINR(summary.totalSpend)}
              </span>
            ) : (
              <span className="text-slate-500">
                Spend: <strong className="text-slate-800">{formatINR(summary.totalSpend)}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Mini-Card 3: Comm. + Freight */}
        <div
          role="button"
          tabIndex={0}
          onMouseEnter={() => setHoveredKpi("comm")}
          onMouseLeave={() => setHoveredKpi((k) => (k === "comm" ? null : k))}
          onFocus={() => setHoveredKpi("comm")}
          onBlur={() => setHoveredKpi((k) => (k === "comm" ? null : k))}
          className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer outline-none ${
            hoveredKpi === "comm"
              ? "bg-white border-amber-400 ring-2 ring-amber-500/15 shadow-md -translate-y-0.5"
              : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1">
              <Percent className="w-3 h-3 text-amber-600 shrink-0" />
              Comm.+Frt.
            </span>
            <span className="font-mono text-amber-700 normal-case">
              {formatINR(summary.weightedAvgCommission)}/MT
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-mono font-bold text-slate-950 tabular-nums leading-none">
              {formatINR(summary.totalCommission)}
            </span>
          </div>
          <div className="text-[10px] font-mono truncate">
            {hoveredKpi === "comm" ? (
              <span className="font-semibold text-amber-700">
                {summary.totalSpend > 0
                  ? `${((summary.totalCommission / summary.totalSpend) * 100).toFixed(1)}% share of spend`
                  : "No spend in range"}
              </span>
            ) : (
              <span className="text-slate-500">
                Avg {formatINR(summary.weightedAvgCommission)}/MT
              </span>
            )}
          </div>
        </div>

        {/* Mini-Card 4: Top Supplier / Share */}
        <div
          role="button"
          tabIndex={0}
          onMouseEnter={() => setHoveredKpi("leader")}
          onMouseLeave={() => setHoveredKpi((k) => (k === "leader" ? null : k))}
          onFocus={() => setHoveredKpi("leader")}
          onBlur={() => setHoveredKpi((k) => (k === "leader" ? null : k))}
          onClick={() => {
            if (summary.topParty) {
              const isAlreadySelected =
                selectedPartyFilter?.trim().toLowerCase() === summary.topParty.key;
              onSelectParty?.(isAlreadySelected ? null : summary.topParty.supplier);
            }
          }}
          className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer outline-none ${
            hoveredKpi === "leader"
              ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
              : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1">
              <Building2 className="w-3 h-3 text-indigo-600 shrink-0" />
              Top Party
            </span>
            {summary.topParty && (
              <span className="font-mono font-bold text-indigo-700 normal-case">
                {summary.topPartyShare.toFixed(0)}%
              </span>
            )}
          </div>
          <div className="text-sm font-bold text-slate-950 truncate leading-tight">
            {summary.topParty ? summary.topParty.supplier : "—"}
          </div>
          <div>
            {summary.topParty ? (
              <div className="space-y-1">
                <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(4, summary.topPartyShare))}%` }}
                  />
                </div>
                <div className="text-[10px] font-mono truncate">
                  {hoveredKpi === "leader" ? (
                    <span className="font-semibold text-indigo-700">
                      Click to filter {summary.topParty.supplier} ↗
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      {summary.topParty.totalQty.toFixed(1)} MT &middot; {summary.topParty.deliveriesCount} runs
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <span className="text-[10px] text-slate-400">No supplier data</span>
            )}
          </div>
        </div>
      </div>

      {/* Live Interactive Procurement Telemetry Strip */}
      <div className="min-h-[26px] px-3 py-1 rounded-xl bg-slate-50/85 border border-slate-200/60 flex items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="font-mono truncate">
          {hoveredKpi === "procured" &&
            `Volume Scope: ${summary.totalQty.toFixed(2)} MT across ${summary.deliveriesCount} deliveries from ${partyRows.length} ${partyRows.length === 1 ? "party" : "parties"} (${statusFilter} mode)`}
          {hoveredKpi === "landed" &&
            `Landed Cost: ${summary.weightedAvgLandedRate !== null ? `${formatINR(summary.weightedAvgLandedRate)}/MT` : "N/A"} across ${summary.pricedQty.toFixed(2)} MT priced · Total Spend ${formatINR(summary.totalSpend)}`}
          {hoveredKpi === "comm" &&
            `Comm. + Freight: ${formatINR(summary.totalCommission)} total (avg ${formatINR(summary.weightedAvgCommission)}/MT · ${summary.totalSpend > 0 ? `${((summary.totalCommission / summary.totalSpend) * 100).toFixed(1)}%` : "0%"} of total spend)`}
          {hoveredKpi === "leader" &&
            (summary.topParty
              ? `Top Supplier: ${summary.topParty.supplier} supplied ${summary.topParty.totalQty.toFixed(2)} MT (${summary.topPartyShare.toFixed(1)}% share, last delivery ${summary.topParty.lastDate})`
              : "Top Supplier: No supplier entries in the selected range")}
          {!hoveredKpi &&
            (summary.totalQty > 0 && summary.pricedQty < summary.totalQty
              ? `Rate covers ${summary.pricedQty.toFixed(1)}/${summary.totalQty.toFixed(1)} MT priced · Hover cards or click a party row to filter Deliveries`
              : "Hover any procurement card for details · Click a party row below to filter Raw Deliveries")}
        </span>
      </div>

      {/* Compact Party-Wise Breakdown Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50/80">
              <th className="py-2.5 px-3.5">Party / Supplier</th>
              <th className="py-2.5 px-2.5 text-right">Runs</th>
              <th className="py-2.5 px-2.5 text-right">Qty (MT)</th>
              <th className="py-2.5 px-2.5 text-right">Comm.+Frt.</th>
              <th className="py-2.5 px-2.5 text-right">Effective Landed Avg</th>
              <th className="py-2.5 px-2.5 text-right">Total Spend</th>
              <th className="py-2.5 px-3.5 text-right">Last Delivery</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {partyRows.map((row) => {
              const share = summary.totalQty > 0 ? (row.totalQty / summary.totalQty) * 100 : 0;
              const avgComm = row.totalQty > 0 ? row.totalCommission / row.totalQty : 0;
              const landedAvg =
                row.pricedQty > 0 ? (row.baseSpend + row.pricedCommissionSpend) / row.pricedQty : null;
              const totalSpend = row.baseSpend + row.totalCommission;
              const isSelected =
                selectedPartyFilter &&
                selectedPartyFilter.trim().toLowerCase() === row.key;
              const isHovered = hoveredPartyKey === row.key;

              return (
                <tr
                  key={row.key}
                  onMouseEnter={() => setHoveredPartyKey(row.key)}
                  onMouseLeave={() => setHoveredPartyKey((k) => (k === row.key ? null : k))}
                  onClick={() => onSelectParty?.(isSelected ? null : row.supplier)}
                  className={`transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-indigo-50/80"
                      : isHovered
                      ? "bg-slate-50"
                      : "hover:bg-slate-50/80"
                  }`}
                  title="Click to filter Raw Deliveries by this party"
                >
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold text-slate-900 flex items-center gap-2">
                      <span>{row.supplier}</span>
                      {isSelected && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                          Filtered
                        </span>
                      )}
                      {!isSelected && isHovered && (
                        <span className="text-[10px] font-mono text-indigo-600">
                          Filter &rarr;
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 max-w-[160px]">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(3, share))}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 font-semibold">
                        {share.toFixed(1)}%
                      </span>
                    </div>
                  </td>

                  <td className="py-2.5 px-2.5 text-right font-mono text-slate-700 font-semibold">
                    {row.deliveriesCount}
                  </td>

                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                    {row.totalQty.toFixed(2)} MT
                  </td>

                  <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap">
                    {row.totalCommission > 0 ? (
                      <div>
                        <span className="font-semibold text-amber-700">{formatINR(avgComm)}/MT</span>
                        <span className="text-[10px] text-slate-400 ml-1">({formatINR(row.totalCommission)})</span>
                      </div>
                    ) : (
                      <span className="text-slate-400">₹0/MT</span>
                    )}
                  </td>

                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                    {landedAvg !== null ? `${formatINR(landedAvg)}/MT` : "—"}
                  </td>

                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                    {totalSpend > 0 ? formatINR(totalSpend) : "—"}
                  </td>

                  <td className="py-2.5 px-3.5 text-right font-mono text-slate-500 whitespace-nowrap">
                    {row.lastDate}
                  </td>
                </tr>
              );
            })}

            {partyRows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-slate-400 font-mono">
                  No purchase records found for the selected date range and filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
