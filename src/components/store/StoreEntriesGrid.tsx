import {
  Plus,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  X,
  Check,
  FileSpreadsheet,
  Printer,
} from "lucide-react";
import { STORE_NAMES, Shelf, SpreadsheetRow, StoreName } from "./types";
import { STANDARD_UNITS, formatQty, normalizeDateInput } from "./utils";

interface StoreEntriesGridProps {
  isLight: boolean;
  canEdit: boolean;
  isSaving: boolean;
  entryMode: "inward" | "outward";
  setEntryMode: (mode: "inward" | "outward") => void;
  shelves: Shelf[];
  spreadsheetRows: SpreadsheetRow[];
  todayDDMMYY: string;
  currentStockMap: Map<string, number>;
  onUpdateRow: (rowId: string, field: keyof SpreadsheetRow, value: string) => void;
  onAddRow: () => void;
  onAddFiveRows: () => void;
  onDeleteRow: (rowId: string) => void;
  onClearAllRows: () => void;
  onBatchSave: () => void;
  onOpenCreateShelf: () => void;
  onOpenPrintBlank: () => void;
}

export function StoreEntriesGrid({
  isLight,
  canEdit,
  isSaving,
  entryMode,
  setEntryMode,
  shelves,
  spreadsheetRows,
  todayDDMMYY,
  currentStockMap,
  onUpdateRow,
  onAddRow,
  onAddFiveRows,
  onDeleteRow,
  onClearAllRows,
  onBatchSave,
  onOpenCreateShelf,
  onOpenPrintBlank,
}: StoreEntriesGridProps) {
  const getRowStockInfo = (row: SpreadsheetRow) => {
    if (!row.productName.trim()) return null;
    const key = `${row.store}::${row.productName.trim().toLowerCase()}::${row.unit.trim().toLowerCase()}`;
    const available = currentStockMap.get(key) ?? 0;
    const requestedQty = parseFloat(row.quantity) || 0;
    const isExceeded = entryMode === "outward" && requestedQty > 0 && requestedQty > available;
    return { available, isExceeded, requestedQty };
  };

  return (
    <div
      className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-5 transition-all ${
        isLight
          ? "bg-white border-slate-200/90 shadow-slate-200/50"
          : "bg-[#161920] border-slate-800 shadow-xl"
      }`}
    >
      {/* Header & Inward / Outward Toggle Switch */}
      <div
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b ${
          isLight ? "border-slate-200" : "border-slate-800"
        }`}
      >
        <div>
          <h3
            className={`text-base font-bold flex items-center gap-2 uppercase tracking-wide ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            <FileSpreadsheet className="w-5 h-5 text-amber-600" />
            Spreadsheet Mode &bull; Rapid Multi-Row Entry
          </h3>
          <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
            Type or paste multiple lines. Available shelf stock is automatically verified for Outward issues.
          </p>
        </div>

        {/* Toggle Switch */}
        <div
          className={`grid grid-cols-2 sm:flex items-center p-1 rounded-xl border shrink-0 w-full sm:w-auto gap-1 ${
            isLight ? "bg-slate-100 border-slate-200" : "bg-[#0F1115] border-slate-800"
          }`}
        >
          <button
            type="button"
            onClick={() => setEntryMode("inward")}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
              entryMode === "inward"
                ? "bg-emerald-600 text-white shadow-sm border border-emerald-500"
                : isLight
                ? "text-slate-600 hover:text-slate-900"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ArrowDownLeft className="w-4 h-4 text-emerald-100 shrink-0" />
            <span className="truncate">Inward (+ Add)</span>
          </button>

          <button
            type="button"
            onClick={() => setEntryMode("outward")}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
              entryMode === "outward"
                ? "bg-rose-600 text-white shadow-sm border border-rose-500"
                : isLight
                ? "text-slate-600 hover:text-slate-900"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ArrowUpRight className="w-4 h-4 text-rose-100 shrink-0" />
            <span className="truncate">Outward (- Issue)</span>
          </button>
        </div>
      </div>

      {/* Mode Context Notice */}
      <div
        className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium ${
          entryMode === "inward"
            ? isLight
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
            : isLight
            ? "bg-rose-50 border-rose-200 text-rose-900"
            : "bg-rose-950/30 border-rose-500/30 text-rose-200"
        }`}
      >
        <div className="flex items-center gap-2.5">
          {entryMode === "inward" ? (
            <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>
            {entryMode === "inward" ? (
              <>
                <strong>Inward Mode Active:</strong> Increases store inventory. Fill rows below with received tooling, spares, raw coils, or packaging materials.
              </>
            ) : (
              <>
                <strong>Outward Mode Active:</strong> Deducts stock from shelves. Enter item name &amp; unit to view available quantity. Warning badge appears if removal quantity exceeds available stock.
              </>
            )}
          </span>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={onOpenCreateShelf}
            className={`text-[11px] underline hover:no-underline font-bold font-mono ml-3 shrink-0 cursor-pointer ${
              isLight ? "text-slate-700 hover:text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            + Create New Shelf
          </button>
        )}
      </div>

      {/* Spreadsheet Table Container */}
      <div
        className={`overflow-x-auto rounded-xl border ${
          isLight ? "border-slate-200 bg-white" : "border-slate-800 bg-[#0F1115]"
        }`}
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr
              className={`border-b font-mono uppercase text-[11px] tracking-wider ${
                isLight
                  ? "bg-slate-50 text-slate-700 border-slate-200"
                  : "bg-[#12151C] text-slate-400 border-slate-800"
              }`}
            >
              <th className="py-3 px-2 w-9 text-center font-bold">#</th>
              <th className="py-3 px-2 w-24 text-center font-bold">
                Date
                <span className="block text-[9px] font-normal opacity-70">DD/MM/YY</span>
              </th>
              <th className="py-3 px-3 w-36 font-bold">Store</th>
              <th className="py-3 px-3 w-64 font-bold">Shelf / Rack</th>
              <th className="py-3 px-3 min-w-[190px] font-bold">Product / Item Name</th>
              <th className="py-3 px-3 w-24 font-bold">Quantity</th>
              <th className="py-3 px-3 w-24 font-bold">Unit</th>
              <th className="py-3 px-2 w-36 font-bold">
                {entryMode === "inward" ? "Received By" : "Person Name"}
              </th>
              <th className="py-3 px-2 w-40 font-bold">Remarks</th>
              <th className="py-3 px-2 w-10 text-center font-bold">Action</th>
            </tr>
          </thead>
          <tbody
            className={`divide-y font-sans ${
              isLight ? "divide-slate-100" : "divide-slate-800/60"
            }`}
          >
            {spreadsheetRows.map((row, idx) => {
              const storeShelves = shelves.filter((s) => s.store === row.store);
              const stockCheck = getRowStockInfo(row);

              return (
                <tr
                  key={row.rowId}
                  className={`transition-colors ${
                    stockCheck?.isExceeded
                      ? isLight
                        ? "bg-rose-50/70"
                        : "bg-rose-950/20"
                      : isLight
                      ? "hover:bg-slate-50/80"
                      : "hover:bg-slate-800/40"
                  }`}
                >
                  {/* Row Index */}
                  <td
                    className={`py-2.5 px-2 w-9 text-center font-mono text-[11px] font-semibold ${
                      isLight ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    {idx + 1}
                  </td>

                  {/* Date (Compact DD/MM/YY) */}
                  <td className="py-2 px-1 w-24">
                    <input
                      type="text"
                      value={row.date}
                      onChange={(e) => onUpdateRow(row.rowId, "date", e.target.value)}
                      onBlur={(e) => onUpdateRow(row.rowId, "date", normalizeDateInput(e.target.value, todayDDMMYY))}
                      placeholder="DD/MM/YY"
                      maxLength={10}
                      disabled={!canEdit}
                      className={`w-full rounded-lg px-1.5 py-1.5 text-xs text-center font-mono font-medium focus:outline-none border disabled:opacity-60 ${
                        isLight
                          ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                          : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                      }`}
                      title="Date in DD/MM/YY format (e.g. 29/10/26 or 291026)"
                    />
                  </td>

                  {/* Store Selector */}
                  <td className="py-2 px-2 w-36">
                    <select
                      value={row.store}
                      onChange={(e) => onUpdateRow(row.rowId, "store", e.target.value as StoreName)}
                      disabled={!canEdit}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-bold focus:outline-none border disabled:opacity-60 ${
                        isLight
                          ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                          : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                      }`}
                    >
                      {STORE_NAMES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* Shelf Selection */}
                  <td className="py-2 px-2 w-64">
                    <select
                      value={row.shelfId}
                      onChange={(e) => onUpdateRow(row.rowId, "shelfId", e.target.value)}
                      disabled={!canEdit}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono text-[11px] focus:outline-none border truncate disabled:opacity-60 ${
                        isLight
                          ? "bg-white border-slate-300 text-slate-800 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                          : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                      }`}
                      title={storeShelves.find((s) => s.id === row.shelfId)?.code || "Select shelf"}
                    >
                      {storeShelves.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code}
                        </option>
                      ))}
                      {storeShelves.length === 0 && (
                        <option value="">No shelves created for {row.store}</option>
                      )}
                    </select>
                  </td>

                  {/* Product Name (Autocomplete) */}
                  <td className="py-2 px-2 min-w-[190px]">
                    <div className="relative">
                      <input
                        type="text"
                        list="store-known-products"
                        value={row.productName}
                        onChange={(e) => onUpdateRow(row.rowId, "productName", e.target.value)}
                        placeholder="e.g. Tungsten Punch, Oil 68..."
                        disabled={!canEdit}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border disabled:opacity-60 ${
                          isLight
                            ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                            : "bg-[#161920] border-slate-700/80 text-white placeholder-slate-500 focus:border-amber-500"
                        }`}
                      />
                      {entryMode === "outward" && stockCheck && stockCheck.available !== undefined && (
                        <div className="mt-1 flex items-center justify-between text-[10px] font-mono px-1">
                          <span className={isLight ? "text-slate-500" : "text-slate-400"}>
                            Stock in {row.store}:
                          </span>
                          <span
                            className={`font-bold ${
                              stockCheck.available <= 0
                                ? "text-rose-600"
                                : stockCheck.isExceeded
                                ? "text-amber-600"
                                : "text-emerald-700"
                            }`}
                          >
                            {formatQty(stockCheck.available)} {row.unit}
                          </span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Quantity */}
                  <td className="py-2 px-2 w-24">
                    <div>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.quantity}
                        onChange={(e) => onUpdateRow(row.rowId, "quantity", e.target.value)}
                        placeholder="0"
                        disabled={!canEdit}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none border disabled:opacity-60 ${
                          stockCheck?.isExceeded
                            ? isLight
                              ? "border-rose-400 bg-rose-50 text-rose-800 focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                              : "border-rose-500 text-rose-300 focus:border-rose-400"
                            : isLight
                            ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                            : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                        }`}
                      />
                      {stockCheck?.isExceeded && (
                        <span className="text-[10px] text-rose-600 font-mono font-bold block mt-1">
                          Exceeds balance ({formatQty(stockCheck.available)})
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Unit */}
                  <td className="py-2 px-2 w-24">
                    <select
                      value={row.unit}
                      onChange={(e) => onUpdateRow(row.rowId, "unit", e.target.value)}
                      disabled={!canEdit}
                      className={`w-full rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none border disabled:opacity-60 ${
                        isLight
                          ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                          : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                      }`}
                    >
                      {STANDARD_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* Person Name */}
                  <td className="py-2 px-2 w-36">
                    <input
                      type="text"
                      value={row.personName}
                      onChange={(e) => onUpdateRow(row.rowId, "personName", e.target.value)}
                      placeholder={entryMode === "inward" ? "Receiver name" : "Person name"}
                      disabled={!canEdit}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border disabled:opacity-60 ${
                        isLight
                          ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                          : "bg-[#161920] border-slate-700/80 text-white placeholder-slate-500 focus:border-amber-500"
                      }`}
                    />
                  </td>

                  {/* Remarks (strictly separate from Person Name) */}
                  <td className="py-2 px-2 w-40">
                    <input
                      type="text"
                      value={row.remarks}
                      onChange={(e) => onUpdateRow(row.rowId, "remarks", e.target.value)}
                      placeholder="Job card / notes"
                      disabled={!canEdit}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border disabled:opacity-60 ${
                        isLight
                          ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                          : "bg-[#161920] border-slate-700/80 text-white placeholder-slate-500 focus:border-amber-500"
                      }`}
                    />
                  </td>

                  {/* Delete Row Button */}
                  <td className="py-2 px-2 w-10 text-center">
                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.rowId)}
                      disabled={!canEdit}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-40 ${
                        isLight
                          ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          : "text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                      }`}
                      title="Delete Row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Spreadsheet Controls & Batch Save Action */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={onAddRow}
            disabled={!canEdit}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs disabled:opacity-50 ${
              isLight
                ? "bg-white hover:bg-slate-50 border-slate-300 text-slate-800"
                : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200"
            }`}
          >
            <Plus className="w-3.5 h-3.5 text-amber-600" />
            <span>Add Row</span>
          </button>

          <button
            type="button"
            onClick={onAddFiveRows}
            disabled={!canEdit}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs disabled:opacity-50 ${
              isLight
                ? "bg-white hover:bg-slate-50 border-slate-300 text-indigo-700"
                : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300"
            }`}
          >
            <Plus className="w-3.5 h-3.5 text-indigo-600" />
            <span>+5 Rows</span>
          </button>

          <button
            type="button"
            onClick={onClearAllRows}
            disabled={!canEdit}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl transition-all cursor-pointer border disabled:opacity-50 ${
              isLight
                ? "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600"
                : "bg-slate-900/60 hover:bg-slate-800/80 border-slate-800 text-slate-400"
            }`}
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear All</span>
          </button>

          <button
            type="button"
            onClick={onOpenPrintBlank}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
              isLight
                ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900 shadow-xs"
                : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300"
            }`}
            title="Print blank empty spreadsheet for daily handwriting logbook"
          >
            <Printer className="w-3.5 h-3.5 text-amber-600" />
            <span>Print Empty Logbook</span>
          </button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <span
            className={`text-xs font-mono hidden md:inline ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            {spreadsheetRows.length} rows staged
          </span>

          <button
            type="button"
            onClick={onBatchSave}
            disabled={!canEdit || isSaving}
            className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md w-full sm:w-auto disabled:opacity-50 ${
              entryMode === "inward"
                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                : "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20"
            }`}
          >
            <Check className="w-4 h-4" />
            <span>
              {isSaving
                ? "Saving..."
                : `Batch Save ${entryMode === "inward" ? "Inward (+)" : "Outward (-)"} Entries`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
