import { useMemo, useState } from "react";
import { Boxes, Search, Building2, Layers, AlertTriangle, CheckCircle2, X, ExternalLink } from "lucide-react";
import { STORE_NAMES, Shelf, StockBalanceRow, StoreName } from "./types";
import { formatQty, formatUnitBreakdown } from "./utils";

interface StoreStockSummaryProps {
  isLight: boolean;
  shelves: Shelf[];
  stockRows: StockBalanceRow[];
  onInspectLedger: (store: StoreName, productName: string) => void;
}

export function StoreStockSummary({
  isLight,
  shelves,
  stockRows,
  onInspectLedger,
}: StoreStockSummaryProps) {
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [shelfFilter, setShelfFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "in-stock" | "zero-or-negative">("all");
  const [searchTerm, setSearchTerm] = useState("");

  const filteredStock = useMemo(() => {
    return stockRows.filter((row) => {
      if (storeFilter !== "all" && row.store !== storeFilter) return false;
      if (shelfFilter !== "all" && row.shelfId !== shelfFilter) return false;
      if (statusFilter === "in-stock" && row.balance <= 0) return false;
      if (statusFilter === "zero-or-negative" && row.balance > 0) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchProd = row.productName.toLowerCase().includes(q);
        const matchShelf = row.shelfCode.toLowerCase().includes(q);
        const matchUnit = row.unit.toLowerCase().includes(q);
        if (!matchProd && !matchShelf && !matchUnit) return false;
      }
      return true;
    });
  }, [stockRows, storeFilter, shelfFilter, statusFilter, searchTerm]);

  const filteredUnitTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const row of filteredStock) {
      totals[row.unit] = (totals[row.unit] || 0) + row.balance;
    }
    return totals;
  }, [filteredStock]);

  const inStockCount = useMemo(() => stockRows.filter((r) => r.balance > 0).length, [stockRows]);
  const zeroOrNegativeCount = useMemo(() => stockRows.filter((r) => r.balance <= 0).length, [stockRows]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Summary Strip */}
      <div
        className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-5 transition-all ${
          isLight
            ? "bg-white border-slate-200/90 shadow-slate-200/50"
            : "bg-[#161920] border-slate-800 shadow-xl"
        }`}
      >
        <div
          className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b ${
            isLight ? "border-slate-200" : "border-slate-800"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                isLight
                  ? "bg-indigo-50 text-indigo-600 border-indigo-200"
                  : "bg-indigo-950/50 text-indigo-400 border-indigo-800"
              }`}
            >
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-lg font-bold tracking-tight ${isLight ? "text-slate-900" : "text-white"}`}>
                Current Shelf Stock Balance
              </h3>
              <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                Net stock aggregated per (Store, Shelf, Product, Unit) from all inward minus outward ledger entries
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-3 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
                statusFilter === "all"
                  ? "bg-slate-900 text-white"
                  : isLight
                  ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              All SKUs ({stockRows.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("in-stock")}
              className={`px-3 py-1.5 rounded-full font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFilter === "in-stock"
                  ? "bg-emerald-600 text-white border-emerald-700"
                  : isLight
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                  : "bg-emerald-950/30 text-emerald-300 border-emerald-500/40"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>In Stock ({inStockCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("zero-or-negative")}
              className={`px-3 py-1.5 rounded-full font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFilter === "zero-or-negative"
                  ? "bg-rose-600 text-white border-rose-700"
                  : isLight
                  ? "bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100"
                  : "bg-rose-950/30 text-rose-300 border-rose-500/40"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Zero / Deficit ({zeroOrNegativeCount})</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>STORE</span>
            </label>
            <select
              value={storeFilter}
              onChange={(e) => {
                setStoreFilter(e.target.value);
                setShelfFilter("all");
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
          </div>

          <div>
            <label className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mb-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>SHELF / RACK</span>
            </label>
            <select
              value={shelfFilter}
              onChange={(e) => setShelfFilter(e.target.value)}
              className={`w-full rounded-xl px-3 py-2 text-xs font-mono text-[11px] border focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                isLight
                  ? "bg-slate-50/70 border-slate-300 text-slate-800"
                  : "bg-[#0F1115] border-slate-700 text-white"
              }`}
            >
              <option value="all">
                All Shelves ({shelves.filter((s) => storeFilter === "all" || s.store === storeFilter).length})
              </option>
              {shelves
                .filter((s) => storeFilter === "all" || s.store === storeFilter)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 mb-1.5">
              <Search className="w-3.5 h-3.5" />
              <span>PRODUCT / UNIT</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search SKU, shelf, or unit..."
                className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                  isLight
                    ? "bg-slate-50/70 border-slate-300 text-slate-800 placeholder-slate-400"
                    : "bg-[#0F1115] border-slate-700 text-white placeholder-slate-500"
                }`}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Balance Table */}
      <div
        className={`rounded-2xl shadow-sm border overflow-hidden transition-all ${
          isLight
            ? "bg-white border-slate-200/90 shadow-slate-200/50"
            : "bg-[#161920] border-slate-800 shadow-xl"
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2 ${
            isLight ? "border-slate-200" : "border-slate-800"
          }`}
        >
          <div className="flex items-center gap-2">
            <span className={`text-sm font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
              Stock Balances:
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-amber-400 font-bold text-xs font-mono shadow-xs">
              {filteredStock.length} SKUs
            </span>
          </div>
          <div className={`text-xs font-medium ${isLight ? "text-slate-600" : "text-slate-400"}`}>
            Totals by Unit:{" "}
            <strong className={`font-mono font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
              {formatUnitBreakdown(filteredUnitTotals, { emptyLabel: "0" })}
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
                <th className="py-3 px-3 w-24 font-bold">STORE</th>
                <th className="py-3 px-3 min-w-[160px] font-bold">SHELF / RACK</th>
                <th className="py-3 px-3 min-w-[220px] font-bold">PRODUCT / MATERIAL</th>
                <th className="py-3 px-3 w-28 text-right font-bold">TOTAL IN</th>
                <th className="py-3 px-3 w-28 text-right font-bold">TOTAL OUT</th>
                <th className="py-3 px-3 w-32 text-right font-bold">CURRENT STOCK</th>
                <th className="py-3 px-3 w-28 font-bold">STATUS</th>
                <th className="py-3 px-3 w-28 font-bold">LAST ACTIVITY</th>
                <th className="py-3 px-3 w-24 text-center font-bold">LEDGER</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y font-sans ${
                isLight ? "divide-slate-100" : "divide-slate-800/60"
              }`}
            >
              {filteredStock.map((row) => (
                <tr
                  key={row.key}
                  className={`transition-colors ${
                    isLight ? "hover:bg-slate-50/80" : "hover:bg-slate-800/40"
                  }`}
                >
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold border ${
                        row.store === "Store A"
                          ? "bg-blue-50 text-blue-700 border-blue-300"
                          : row.store === "Store B"
                          ? "bg-amber-50 text-amber-800 border-amber-300"
                          : row.store === "Repairing / Sizing"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                          : "bg-indigo-50 text-indigo-700 border-indigo-300"
                      }`}
                    >
                      {row.store}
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
                      {row.shelfCode}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className={`font-bold text-xs ${isLight ? "text-slate-900" : "text-white"}`}>
                      {row.productName}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {row.entryCount} {row.entryCount === 1 ? "entry" : "entries"}
                    </div>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-semibold whitespace-nowrap ${
                      isLight ? "text-emerald-700" : "text-emerald-400"
                    }`}
                  >
                    +{formatQty(row.totalInward)} <span className="text-[10px] text-slate-400">{row.unit}</span>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-semibold whitespace-nowrap ${
                      isLight ? "text-amber-700" : "text-amber-400"
                    }`}
                  >
                    -{formatQty(row.totalOutward)} <span className="text-[10px] text-slate-400">{row.unit}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-black whitespace-nowrap">
                    <span
                      className={
                        row.balance > 0
                          ? isLight
                            ? "text-slate-900"
                            : "text-white"
                          : isLight
                          ? "text-rose-600"
                          : "text-rose-400"
                      }
                    >
                      {formatQty(row.balance)}{" "}
                      <span className="text-[10px] font-normal uppercase text-slate-500">
                        {row.unit}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {row.balance > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        In Stock
                      </span>
                    ) : row.balance === 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 font-bold text-[11px]">
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Zero Stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-300 bg-rose-50 text-rose-800 font-bold text-[11px]">
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        Deficit
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {row.lastMovementDate || "—"}
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onInspectLedger(row.store, row.productName)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        isLight
                          ? "bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700"
                          : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                      }`}
                      title="View transactions for this SKU"
                    >
                      <span>Logs</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredStock.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Boxes className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-xs font-medium">No stock balances match your current filters.</p>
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
