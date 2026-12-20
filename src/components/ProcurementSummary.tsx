import { useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Download,
  IndianRupee,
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
  const [includePending, setIncludePending] = useState(false);
  const [activePreset, setActivePreset] = useState<"all" | "month" | "30d" | "90d" | "fy" | "custom">("all");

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

  // Purchases filtered by date range, status, and optional party
  const dateFilteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (!includePending && isPending(p)) return false;
      if (fromDate && p.date < fromDate) return false;
      if (toDate && p.date > toDate) return false;
      if (selectedPartyFilter) {
        const name = (p.supplier || "Standard").trim().toLowerCase();
        if (name !== selectedPartyFilter.trim().toLowerCase()) return false;
      }
      return true;
    });
  }, [purchases, includePending, fromDate, toDate, selectedPartyFilter, todayStr]);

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
    let minRate: number | null = null;
    let maxRate: number | null = null;

    for (const row of partyRows) {
      totalQty += row.totalQty;
      pricedQty += row.pricedQty;
      baseSpend += row.baseSpend;
      totalCommission += row.totalCommission;
      pricedCommissionSpend += row.pricedCommissionSpend;
      if (row.minRate !== null) {
        minRate = minRate === null ? row.minRate : Math.min(minRate, row.minRate);
      }
      if (row.maxRate !== null) {
        maxRate = maxRate === null ? row.maxRate : Math.max(maxRate, row.maxRate);
      }
    }

    const weightedAvgBaseRate = pricedQty > 0 ? baseSpend / pricedQty : null;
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
      weightedAvgBaseRate,
      weightedAvgCommission,
      weightedAvgLandedRate,
      minRate,
      maxRate,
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
      "Weighted Avg Base Rate (INR/MT)",
      "Min Rate (INR/MT)",
      "Max Rate (INR/MT)",
      "Avg Commission (INR/MT)",
      "Total Commission (INR)",
      "Effective Landed Avg (INR/MT)",
      "Total Spend Incl Commission (INR)",
      "Last Delivery Date",
    ];
    const rows = partyRows.map((row) => {
      const share = summary.totalQty > 0 ? (row.totalQty / summary.totalQty) * 100 : 0;
      const avgBase = row.pricedQty > 0 ? row.baseSpend / row.pricedQty : 0;
      const avgComm = row.totalQty > 0 ? row.totalCommission / row.totalQty : 0;
      const landedAvg = row.pricedQty > 0 ? (row.baseSpend + row.pricedCommissionSpend) / row.pricedQty : 0;
      const totalSpend = row.baseSpend + row.totalCommission;
      return [
        `"${row.supplier.replace(/"/g, '""')}"`,
        row.deliveriesCount,
        row.totalQty.toFixed(2),
        share.toFixed(1),
        row.pricedQty.toFixed(2),
        avgBase.toFixed(2),
        row.minRate !== null ? row.minRate.toFixed(2) : "",
        row.maxRate !== null ? row.maxRate.toFixed(2) : "",
        avgComm.toFixed(2),
        row.totalCommission.toFixed(2),
        landedAvg.toFixed(2),
        totalSpend.toFixed(2),
        row.lastDate,
      ];
    });
    const csv = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute("download", `procurement_party_summary_${fromDate || "all"}_to_${toDate || todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div
      className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5"
      id="procurement-summary-panel"
    >
      {/* Header & Date-Range Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Procurement &amp; Party-Wise Purchase Analytics
            </h3>
            <p className="text-xs text-slate-500">
              Track tonnage sourced per supplier, commission, and quantity-weighted average rates by date range
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Date Range Presets */}
          <div className="flex flex-wrap bg-slate-100/90 p-1 rounded-xl text-[11px] font-semibold gap-1">
            {[
              { id: "all" as const, label: "All Time" },
              { id: "month" as const, label: "This Month" },
              { id: "30d" as const, label: "30D" },
              { id: "90d" as const, label: "90D" },
              { id: "fy" as const, label: "This FY" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  activePreset === p.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={partyRows.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range + Party + Status Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-indigo-600" />
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setActivePreset("custom");
            }}
            className="w-full text-xs p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono text-slate-900"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-indigo-600" />
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setActivePreset("custom");
            }}
            className="w-full text-xs p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono text-slate-900"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Party / Supplier
          </label>
          <div className="relative">
            <select
              value={selectedPartyFilter || "all"}
              onChange={(e) => onSelectParty?.(e.target.value === "all" ? null : e.target.value)}
              className="w-full text-xs p-2 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-900 font-medium"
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

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Consignment Status
          </label>
          <div className="grid grid-cols-2 bg-slate-100/90 p-1 rounded-xl text-[11px] font-semibold gap-1">
            <button
              type="button"
              onClick={() => setIncludePending(false)}
              className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                !includePending ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Delivered Only
            </button>
            <button
              type="button"
              onClick={() => setIncludePending(true)}
              className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                includePending ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              + Pending
            </button>
          </div>
        </div>
      </div>

      {/* Active filter chip */}
      {(fromDate || toDate || selectedPartyFilter) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200/80 px-3.5 py-2 rounded-xl">
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <span className="font-semibold text-slate-800">Active Scope:</span>
            <span>
              {fromDate || "Beginning"} &rarr; {toDate || "Today"}
            </span>
            {selectedPartyFilter && (
              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 font-semibold">
                Party: {selectedPartyFilter}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              applyPreset("all");
              onSelectParty?.(null);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-3 h-3" />
            Reset Filters
          </button>
        </div>
      )}

      {/* 4-Card KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Total Procured</span>
            <PackageCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold text-slate-950 tabular-nums">
              {summary.totalQty.toFixed(2)}
            </span>
            <span className="text-xs font-mono font-semibold text-slate-500">MT</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Across <strong className="text-slate-800 font-mono">{summary.deliveriesCount}</strong>{" "}
            {summary.deliveriesCount === 1 ? "delivery" : "deliveries"} &middot; {partyRows.length}{" "}
            {partyRows.length === 1 ? "party" : "parties"}
          </p>
        </div>

        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Weighted Avg Base Price</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold text-slate-950 tabular-nums">
              {summary.weightedAvgBaseRate !== null ? formatINR(summary.weightedAvgBaseRate) : "—"}
            </span>
            <span className="text-xs font-mono font-semibold text-slate-500">/MT</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">
            {summary.minRate !== null && summary.maxRate !== null
              ? `Range: ${formatINR(summary.minRate)} – ${formatINR(summary.maxRate)}`
              : "No rates logged in range"}
          </p>
        </div>

        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Total Commission</span>
            <Percent className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold text-slate-950 tabular-nums">
              {formatINR(summary.totalCommission)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">
            Avg: <strong className="text-slate-800">{formatINR(summary.weightedAvgCommission)}/MT</strong>
          </p>
        </div>

        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Effective Landed Avg</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold text-indigo-700 tabular-nums">
              {summary.weightedAvgLandedRate !== null ? formatINR(summary.weightedAvgLandedRate) : "—"}
            </span>
            <span className="text-xs font-mono font-semibold text-slate-500">/MT</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Total Spend: <strong className="text-slate-800 font-mono">{formatINR(summary.totalSpend)}</strong>
          </p>
        </div>
      </div>

      {/* Coverage Note when some deliveries lack rates */}
      {summary.totalQty > 0 && summary.pricedQty < summary.totalQty && (
        <div className="text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200/80 px-3.5 py-2 rounded-xl font-medium">
          Average rate is calculated across{" "}
          <strong className="font-mono">{summary.pricedQty.toFixed(2)} / {summary.totalQty.toFixed(2)} MT</strong>{" "}
          that have a rate entered (unpriced deliveries are excluded from the rate denominator).
        </div>
      )}

      {/* Party-Wise Breakdown Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/80">
              <th className="py-3 px-4">Party / Supplier</th>
              <th className="py-3 px-3 text-right">Deliveries</th>
              <th className="py-3 px-3 text-right">Qty Sourced (MT)</th>
              <th className="py-3 px-3 text-right">Avg Base Rate</th>
              <th className="py-3 px-3 text-right">Commission</th>
              <th className="py-3 px-3 text-right">Landed Avg</th>
              <th className="py-3 px-3 text-right">Total Spend</th>
              <th className="py-3 px-4 text-right">Last Delivery</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {partyRows.map((row) => {
              const share = summary.totalQty > 0 ? (row.totalQty / summary.totalQty) * 100 : 0;
              const avgBase = row.pricedQty > 0 ? row.baseSpend / row.pricedQty : null;
              const avgComm = row.totalQty > 0 ? row.totalCommission / row.totalQty : 0;
              const landedAvg =
                row.pricedQty > 0 ? (row.baseSpend + row.pricedCommissionSpend) / row.pricedQty : null;
              const totalSpend = row.baseSpend + row.totalCommission;
              const isSelected =
                selectedPartyFilter &&
                selectedPartyFilter.trim().toLowerCase() === row.key;

              return (
                <tr
                  key={row.key}
                  onClick={() => onSelectParty?.(isSelected ? null : row.supplier)}
                  className={`transition-colors cursor-pointer ${
                    isSelected ? "bg-indigo-50/70" : "hover:bg-slate-50/80"
                  }`}
                  title="Click to filter Raw Deliveries by this party"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 flex items-center gap-2">
                      <span>{row.supplier}</span>
                      {isSelected && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                          Filtered
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 max-w-[180px]">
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

                  <td className="py-3 px-3 text-right font-mono text-slate-700 font-semibold">
                    {row.deliveriesCount}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                    {row.totalQty.toFixed(2)} MT
                  </td>

                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                    {avgBase !== null ? (
                      <div>
                        <div className="font-semibold text-slate-900">{formatINR(avgBase)}/MT</div>
                        {row.minRate !== null && row.maxRate !== null && row.minRate !== row.maxRate && (
                          <div className="text-[10px] text-slate-400">
                            {formatINR(row.minRate)}–{formatINR(row.maxRate)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                    {row.totalCommission > 0 ? (
                      <div>
                        <div className="font-semibold text-amber-700">{formatINR(avgComm)}/MT</div>
                        <div className="text-[10px] text-slate-500">
                          Total {formatINR(row.totalCommission)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                    {landedAvg !== null ? `${formatINR(landedAvg)}/MT` : "—"}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                    {totalSpend > 0 ? formatINR(totalSpend) : "—"}
                  </td>

                  <td className="py-3 px-4 text-right font-mono text-slate-500 whitespace-nowrap">
                    {row.lastDate}
                  </td>
                </tr>
              );
            })}

            {partyRows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-slate-400 font-mono">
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
