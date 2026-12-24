import { useMemo } from "react";
import {
  Boxes,
  Search,
  Download,
  Printer,
  Calendar,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  Edit2,
  Trash2,
  X,
  Building2,
  RefreshCw,
  FileSpreadsheet,
  User,
} from "lucide-react";
import { STORE_NAMES, Shelf, StoreEntry, StoreSummaryMetrics } from "./types";
import { formatQty, formatUnitBreakdown, normalizeToISO, normalizeUnitDisplay } from "./utils";
import { formatLocalISO } from "../../utils/production";

interface StoreRecordsTableProps {
  isLight: boolean;
  canEdit: boolean;
  items: StoreEntry[];
  shelves: Shelf[];
  filteredRecords: StoreEntry[];
  summaryMetrics: StoreSummaryMetrics;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filterStore: string;
  setFilterStore: (s: string) => void;
  filterShelf: string;
  setFilterShelf: (s: string) => void;
  filterType: "all" | "inward" | "outward";
  setFilterType: (t: "all" | "inward" | "outward") => void;
  fromDate: string;
  setFromDate: (d: string) => void;
  toDate: string;
  setToDate: (d: string) => void;
  onEditRecord: (item: StoreEntry) => void;
  onDeleteRecord: (item: StoreEntry) => void;
  onOpenPrintRecords: () => void;
  onSwitchToStockView: () => void;
  showToast: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export function StoreRecordsTable({
  isLight,
  canEdit,
  items,
  shelves,
  filteredRecords,
  summaryMetrics,
  searchQuery,
  setSearchQuery,
  filterStore,
  setFilterStore,
  filterShelf,
  setFilterShelf,
  filterType,
  setFilterType,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  onEditRecord,
  onDeleteRecord,
  onOpenPrintRecords,
  onSwitchToStockView,
  showToast,
}: StoreRecordsTableProps) {
  const shelfCodeById = useMemo(
    () => new Map(shelves.map((s) => [s.id, s.code])),
    [shelves]
  );

  // Net balance grouped strictly by unit (never sums Pcs + Liters + Kg + MT)
  const filteredNetByUnit = useMemo(() => {
    const byUnit: Record<string, number> = {};
    for (const item of filteredRecords) {
      const unit = normalizeUnitDisplay(item.unit);
      const delta = item.type === "inward" ? item.quantity : -item.quantity;
      byUnit[unit] = (byUnit[unit] || 0) + delta;
    }
    return byUnit;
  }, [filteredRecords]);

  const resetAllFilters = () => {
    setFilterStore("all");
    setFilterShelf("all");
    setFilterType("all");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* SECTION 1: STORE ROOM INVENTORY INSIGHTS CARD */}
      <div
        className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-4 transition-all ${
          isLight
            ? "bg-white border-slate-200/90 shadow-slate-200/50"
            : "bg-[#161920] border-slate-800 shadow-xl"
        }`}
      >
        <div className="flex items-center justify-between pb-1">
          <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${isLight ? "text-slate-800" : "text-slate-200"}`}>
            <Boxes className="w-4 h-4 text-amber-500" />
            <span>STORE ROOM INVENTORY INSIGHTS</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Unit-Safe Plant Metrics
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. ACTIVE SKUS & UNIT TOTALS */}
          <div
            onClick={onSwitchToStockView}
            className={`group rounded-2xl p-4 border transition-all duration-150 cursor-pointer flex flex-col justify-between ${
              isLight
                ? "bg-slate-50/70 border-slate-200/80 hover:bg-white hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5"
                : "bg-[#0F1115] border-slate-800 hover:bg-slate-900 hover:border-amber-500/60 hover:-translate-y-0.5"
            }`}
            title="Click to inspect Current Stock Balance table"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500">
                  ACTIVE STOCK SKUS
                </span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-3xl font-black font-mono tabular-nums ${isLight ? "text-slate-900" : "text-white"}`}>
                    {summaryMetrics.activeSkusCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    / {summaryMetrics.totalTrackedSkus} tracked
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-slate-950 flex items-center justify-center text-amber-400 shadow-xs">
                <Boxes className="w-5 h-5 text-amber-400" />
              </div>
            </div>
            <div className={`pt-3 mt-2 border-t space-y-1 text-xs ${isLight ? "border-slate-200/80" : "border-slate-800"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`font-medium ${isLight ? "text-slate-600" : "text-slate-400"}`}>Ledger Entries:</span>
                <span className={`font-mono font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                  {summaryMetrics.totalRecords}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={`font-medium ${isLight ? "text-slate-600" : "text-slate-400"}`}>Zero/Deficit SKUs:</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    summaryMetrics.lowOrZeroStockCount > 0
                      ? isLight
                        ? "bg-rose-100 text-rose-800"
                        : "bg-rose-950/60 text-rose-300"
                      : isLight
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-emerald-950/60 text-emerald-300"
                  }`}
                >
                  {summaryMetrics.lowOrZeroStockCount}
                </span>
              </div>
              <div className={`text-[11px] font-mono truncate pt-0.5 ${isLight ? "text-slate-600" : "text-slate-400"}`} title={formatUnitBreakdown(summaryMetrics.unitBalances)}>
                <span className="group-hover:hidden">
                  {formatUnitBreakdown(summaryMetrics.unitBalances, { emptyLabel: "No stock" })}
                </span>
                <span className="hidden group-hover:inline text-amber-700 font-semibold">
                  Open Stock Summary &rarr;
                </span>
              </div>
            </div>
          </div>

          {/* 2. TOTAL ITEMS PER STORE (GROUPED BY UNIT) */}
          <div
            className={`rounded-2xl p-4 border transition-all duration-150 flex flex-col justify-between ${
              isLight
                ? "bg-slate-50/70 border-slate-200/80 hover:bg-white hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5"
                : "bg-[#0F1115] border-slate-800 hover:border-blue-500/50 hover:-translate-y-0.5"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-500" />
                BALANCES PER STORE
              </span>
              <span className="text-[9px] font-mono text-slate-400">Click to filter</span>
            </div>
            <div className="space-y-1.5">
              {STORE_NAMES.map((storeName) => {
                const stats = summaryMetrics.storeStats[storeName];
                const unitLabel = formatUnitBreakdown(stats.unitBalances, { emptyLabel: "0" });
                const isSelected = filterStore === storeName;
                const colorClass =
                  storeName === "Store A"
                    ? isSelected
                      ? "bg-blue-100/70 border-blue-400 text-blue-950 ring-1 ring-blue-400"
                      : isLight
                      ? "bg-blue-50/60 hover:bg-blue-100/50 border-blue-200/70 text-blue-900"
                      : "bg-blue-950/20 hover:bg-blue-950/40 border-blue-900/40 text-blue-300"
                    : storeName === "Store B"
                    ? isSelected
                      ? "bg-amber-100/70 border-amber-400 text-amber-950 ring-1 ring-amber-400"
                      : isLight
                      ? "bg-amber-50/60 hover:bg-amber-100/50 border-amber-200/70 text-amber-900"
                      : "bg-amber-950/20 hover:bg-amber-950/40 border-amber-900/40 text-amber-300"
                    : storeName === "Repairing / Sizing"
                    ? isSelected
                      ? "bg-emerald-100/70 border-emerald-400 text-emerald-950 ring-1 ring-emerald-400"
                      : isLight
                      ? "bg-emerald-50/60 hover:bg-emerald-100/50 border-emerald-200/70 text-emerald-900"
                      : "bg-emerald-950/20 hover:bg-emerald-950/40 border-emerald-900/40 text-emerald-300"
                    : isSelected
                    ? "bg-indigo-100/70 border-indigo-400 text-indigo-950 ring-1 ring-indigo-400"
                    : isLight
                    ? "bg-indigo-50/60 hover:bg-indigo-100/50 border-indigo-200/70 text-indigo-900"
                    : "bg-indigo-950/20 hover:bg-indigo-950/40 border-indigo-900/40 text-indigo-300";

                return (
                  <div
                    key={storeName}
                    onClick={() => {
                      setFilterStore(isSelected ? "all" : storeName);
                      setFilterShelf("all");
                    }}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${colorClass}`}
                    title={`${storeName}: ${stats.recordCount} logs, ${stats.activeSkus} active SKUs (${unitLabel})`}
                  >
                    <span className="font-bold shrink-0">{storeName}</span>
                    <span className="font-mono text-[10px] font-semibold truncate">
                      {stats.activeSkus} SKUs &bull; {unitLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. ADDED THIS WEEK (GROUPED BY UNIT) */}
          <div
            onClick={() => setFilterType("inward")}
            className={`group rounded-2xl p-4 border transition-all duration-150 cursor-pointer flex flex-col justify-between ${
              isLight
                ? "bg-slate-50/70 border-slate-200/80 hover:bg-white hover:border-emerald-400 hover:shadow-md hover:-translate-y-0.5"
                : "bg-[#0F1115] border-slate-800 hover:bg-slate-900 hover:border-emerald-500/60 hover:-translate-y-0.5"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <span className={`text-[10px] font-mono uppercase tracking-wider font-bold flex items-center gap-1 ${isLight ? "text-emerald-700" : "text-emerald-400"}`}>
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  ADDED THIS WEEK
                </span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-3xl font-black font-mono tabular-nums ${isLight ? "text-emerald-600" : "text-emerald-400"}`}>
                    {summaryMetrics.inwardBatchesCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">inward logs</span>
                </div>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-xs shrink-0 ${isLight ? "bg-emerald-100 text-emerald-700" : "bg-emerald-950/60 text-emerald-400"}`}>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-center justify-between text-xs my-2 gap-2">
              <span
                className={`font-mono font-bold text-[11px] truncate ${isLight ? "text-slate-600" : "text-slate-400"}`}
                title={formatUnitBreakdown(summaryMetrics.addedThisWeekByUnit, { signed: true, emptyLabel: "None" })}
              >
                {formatUnitBreakdown(summaryMetrics.addedThisWeekByUnit, { signed: true, emptyLabel: "No inward" })}
              </span>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold shrink-0 ${isLight ? "border-emerald-300 text-emerald-800 bg-emerald-50" : "border-emerald-700 text-emerald-300 bg-emerald-950/30"}`}>
                Last 7D
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFilterType("inward")}
              className="w-full mt-1 py-1.5 px-3 rounded-xl border border-emerald-300 hover:border-emerald-400 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Filter Added Items</span>
            </button>
          </div>

          {/* 4. REMOVED THIS WEEK (GROUPED BY UNIT) */}
          <div
            onClick={() => setFilterType("outward")}
            className={`group rounded-2xl p-4 border transition-all duration-150 cursor-pointer flex flex-col justify-between ${
              isLight
                ? "bg-slate-50/70 border-slate-200/80 hover:bg-white hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5"
                : "bg-[#0F1115] border-slate-800 hover:bg-slate-900 hover:border-amber-500/60 hover:-translate-y-0.5"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <span className={`text-[10px] font-mono uppercase tracking-wider font-bold flex items-center gap-1 ${isLight ? "text-amber-700" : "text-amber-400"}`}>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  REMOVED THIS WEEK
                </span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-3xl font-black font-mono tabular-nums ${isLight ? "text-amber-700" : "text-amber-400"}`}>
                    {summaryMetrics.outwardLogsCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">issue logs</span>
                </div>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-xs shrink-0 ${isLight ? "bg-amber-100 text-amber-700" : "bg-amber-950/60 text-amber-400"}`}>
                <ArrowDownLeft className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-center justify-between text-xs my-2 gap-2">
              <span
                className={`font-mono font-bold text-[11px] truncate ${isLight ? "text-slate-600" : "text-slate-400"}`}
                title={formatUnitBreakdown(summaryMetrics.removedThisWeekByUnit, { emptyLabel: "None" })}
              >
                {formatUnitBreakdown(summaryMetrics.removedThisWeekByUnit, { emptyLabel: "No outward" })}
              </span>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold shrink-0 ${isLight ? "border-amber-300 text-amber-800 bg-amber-50" : "border-amber-700 text-amber-300 bg-amber-950/30"}`}>
                Last 7D
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFilterType("outward")}
              className="w-full mt-1 py-1.5 px-3 rounded-xl border border-amber-300 hover:border-amber-400 bg-amber-50/80 hover:bg-amber-100 text-amber-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Search When Removed</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: SEARCH STORE INVENTORY & ENTRY REGISTER CARD */}
      <div
        className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-5 transition-all ${
          isLight
            ? "bg-white border-slate-200/90 shadow-slate-200/50"
            : "bg-[#161920] border-slate-800 shadow-xl"
        }`}
      >
        <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b ${isLight ? "border-slate-200" : "border-slate-800"}`}>
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${isLight ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-blue-950/50 text-blue-400 border-blue-800"}`}>
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-lg font-bold tracking-tight ${isLight ? "text-slate-900" : "text-white"}`}>
                Search Store Inventory &amp; Entry Register
              </h3>
              <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                Instant search by product removal date, store room, shelf location, or daily ledger
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetAllFilters}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-2xs transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Table Search</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const toStr = formatLocalISO(now);
                const past = formatLocalISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3));
                setFromDate(past);
                setToDate(toStr);
                showToast("Filtered by last 3 days register entries.", "info");
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isLight
                  ? "bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700"
                  : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>Daily Entry Register (3 Days)</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrintRecords}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm transition-all cursor-pointer font-sans"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Daily Log Sheet (PDF)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (filteredRecords.length === 0) return;
                const headers = ["Date", "Type", "Store", "Shelf Code", "Product Name", "Quantity", "Unit", "Person Name", "Remarks", "Created At"];
                const rows = filteredRecords.map((r) => [
                  normalizeToISO(r.date) || r.date,
                  r.type.toUpperCase(),
                  r.store,
                  shelfCodeById.get(r.shelfId) || r.shelfCode,
                  `"${(r.productName || "").replace(/"/g, '""')}"`,
                  r.quantity,
                  r.unit,
                  `"${(r.personName || "").replace(/"/g, '""')}"`,
                  `"${(r.remarks || "").replace(/"/g, '""')}"`,
                  r.createdAt || "",
                ]);
                const csvContent = [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
                const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.setAttribute("href", url);
                link.setAttribute("download", `bhagwati_store_ledger_${formatLocalISO(new Date())}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-2xs transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Movement Filter Row */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-slate-500">
            MOVEMENT FILTER:
          </span>
          <button
            type="button"
            onClick={() => setFilterType("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              filterType === "all"
                ? "bg-slate-900 text-white shadow-2xs"
                : isLight
                ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                : "bg-slate-800 hover:bg-slate-700 text-slate-300"
            }`}
          >
            All Records ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("outward")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              filterType === "outward"
                ? "bg-amber-500 text-slate-950 border-amber-600 shadow-2xs"
                : isLight
                ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900"
                : "bg-amber-950/30 hover:bg-amber-950/50 border-amber-500/40 text-amber-300"
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
            <span>Removed from Store ({items.filter((i) => i.type === "outward").length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterType("inward")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              filterType === "inward"
                ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs"
                : isLight
                ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900"
                : "bg-emerald-950/30 hover:bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
            <span>Added to Store ({items.filter((i) => i.type === "inward").length})</span>
          </button>
        </div>

        {/* 4 Stepped Columns: Date, Store, Shelf, Product/Item */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5 mb-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>1. SELECT DATE</span>
            </label>
            <div className="relative">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setToDate(e.target.value);
                }}
                className={`w-full rounded-xl px-3 py-2 text-xs font-mono border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  isLight
                    ? "bg-slate-50/70 border-slate-300 text-slate-800"
                    : "bg-[#0F1115] border-slate-700 text-white"
                }`}
              />
              {fromDate && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate("");
                    setToDate("");
                  }}
                  className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-mono">
              {fromDate ? (fromDate === toDate ? `Filtered on ${fromDate}` : `${fromDate} to ${toDate}`) : "Showing all dates"}
            </p>
          </div>

          <div>
            <label className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>2. SELECT STORE</span>
            </label>
            <select
              value={filterStore}
              onChange={(e) => {
                setFilterStore(e.target.value);
                setFilterShelf("all");
              }}
              className={`w-full rounded-xl px-3 py-2 text-xs font-medium border focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                isLight
                  ? "bg-slate-50/70 border-slate-300 text-slate-800"
                  : "bg-[#0F1115] border-slate-700 text-white"
              }`}
            >
              <option value="all">All Stores ({STORE_NAMES.length})</option>
              {STORE_NAMES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1 font-mono">Filter by store</p>
          </div>

          <div>
            <label className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mb-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>3. SELECT SHELF</span>
            </label>
            <select
              value={filterShelf}
              onChange={(e) => setFilterShelf(e.target.value)}
              className={`w-full rounded-xl px-3 py-2 text-xs font-mono text-[11px] border focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                isLight
                  ? "bg-slate-50/70 border-slate-300 text-slate-800"
                  : "bg-[#0F1115] border-slate-700 text-white"
              }`}
            >
              <option value="all">
                All Shelves ({shelves.filter((s) => filterStore === "all" || s.store === filterStore).length})
              </option>
              {shelves
                .filter((s) => filterStore === "all" || s.store === filterStore)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} {s.description ? `(${s.description})` : ""}
                  </option>
                ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1 font-mono">Specific rack or shelf bin</p>
          </div>

          <div>
            <label className="text-[11px] font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5 mb-1.5">
              <Boxes className="w-3.5 h-3.5" />
              <span>4. PRODUCT / ITEM</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, person, specs..."
                className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                  isLight
                    ? "bg-slate-50/70 border-slate-300 text-slate-800 placeholder-slate-400"
                    : "bg-[#0F1115] border-slate-700 text-white placeholder-slate-500"
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-mono">
              Instant search across materials &amp; staff
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 3: SEARCH RESULTS & LEDGER TABLE CARD */}
      <div
        className={`rounded-2xl shadow-sm border overflow-hidden transition-all ${
          isLight
            ? "bg-white border-slate-200/90 shadow-slate-200/50"
            : "bg-[#161920] border-slate-800 shadow-xl"
        }`}
      >
        <div className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2 ${isLight ? "border-slate-200" : "border-slate-800"}`}>
          <div className="flex items-center gap-2">
            <span className={`text-sm font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
              Search Results:
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-amber-400 font-bold text-xs font-mono shadow-xs">
              {filteredRecords.length} records found
            </span>
          </div>
          <div className={`text-xs font-medium ${isLight ? "text-slate-600" : "text-slate-400"}`}>
            Net Balance by Unit:{" "}
            <strong className={`font-mono font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
              {formatUnitBreakdown(filteredNetByUnit, { signed: true, emptyLabel: "0" })}
            </strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr
                className={`border-b font-mono uppercase text-[11px] tracking-wider ${
                  isLight
                    ? "bg-slate-50 text-slate-700 border-slate-200"
                    : "bg-[#12151C] text-slate-400 border-slate-800"
                }`}
              >
                <th className="py-3 px-3 w-28 font-bold">DATE</th>
                <th className="py-3 px-3 w-32 font-bold">TYPE</th>
                <th className="py-3 px-3 w-24 font-bold">STORE</th>
                <th className="py-3 px-3 min-w-[150px] font-bold">SHELF</th>
                <th className="py-3 px-3 min-w-[220px] font-bold">PRODUCT / MATERIAL</th>
                <th className="py-3 px-3 w-28 text-right font-bold">QUANTITY</th>
                <th className="py-3 px-3 min-w-[160px] font-bold">PERSON TAKING / PUTTING</th>
                <th className="py-3 px-3 min-w-[180px] font-bold">REMARKS / DETAILS</th>
                <th className="py-3 px-3 w-20 text-center font-bold">ACTIONS</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y font-sans ${
                isLight ? "divide-slate-100" : "divide-slate-800/60"
              }`}
            >
              {filteredRecords.map((item) => (
                <tr
                  key={item.id}
                  className={`transition-colors ${
                    isLight ? "hover:bg-slate-50/80" : "hover:bg-slate-800/40"
                  }`}
                >
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-block px-2 py-0.5 rounded border border-amber-300 bg-amber-50/80 text-slate-800 font-mono text-xs font-medium">
                      {normalizeToISO(item.date) || item.date}
                    </span>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    {item.type === "inward" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold text-xs">
                        <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                        IN (Added)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 font-bold text-xs">
                        <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
                        OUT (Removed)
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold border ${
                        item.store === "Store A"
                          ? "bg-blue-50 text-blue-700 border-blue-300"
                          : item.store === "Store B"
                          ? "bg-amber-50 text-amber-800 border-amber-300"
                          : item.store === "Repairing / Sizing"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                          : "bg-indigo-50 text-indigo-700 border-indigo-300"
                      }`}
                    >
                      {item.store}
                    </span>
                  </td>

                  <td className="py-3 px-3">
                    <div
                      className={`inline-block px-2 py-1 rounded border font-mono text-xs leading-tight ${
                        isLight
                          ? "border-slate-300 bg-white text-slate-800"
                          : "border-slate-700 bg-[#0F1115] text-slate-200"
                      }`}
                    >
                      {shelfCodeById.get(item.shelfId) || item.shelfCode}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className={`font-bold text-xs ${isLight ? "text-slate-900" : "text-white"}`}>
                      {item.productName}
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold text-xs whitespace-nowrap">
                    <span
                      className={
                        item.type === "inward"
                          ? isLight
                            ? "text-emerald-700"
                            : "text-emerald-400"
                          : isLight
                          ? "text-amber-700"
                          : "text-amber-400"
                      }
                    >
                      {item.type === "inward" ? "+" : "-"} {formatQty(item.quantity)}{" "}
                      <span className="text-[10px] text-slate-500 font-normal uppercase">{item.unit}</span>
                    </span>
                  </td>

                  <td className={`py-3 px-3 text-xs ${isLight ? "text-slate-800" : "text-slate-200"}`}>
                    {item.personName ? (
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{item.personName}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400">&mdash;</span>
                    )}
                  </td>

                  <td className={`py-3 px-3 text-xs ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                    {item.remarks || "\u2014"}
                  </td>

                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    {canEdit && (
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditRecord(item)}
                          className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                          title="Edit Record"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(item)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete Record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}

              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Boxes className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-xs font-medium">No store inventory records matched your filters.</p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Clear All Filters</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
