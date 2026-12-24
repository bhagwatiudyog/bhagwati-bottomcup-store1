import { useState, useEffect } from "react";
import { ListFilter, Calendar, Trash2, Truck, Activity, Edit2, CheckCircle, Clock, Search, X, Check } from "lucide-react";
import { PurchaseLog, ProductionLog } from "../types";
import { getRawConsumedForRun, getEffectiveYieldPercent, formatLocalISO } from "../utils/production";

interface LogsTableProps {
  purchases: PurchaseLog[];
  production: ProductionLog[];
  onDeletePurchase: (id: string) => void;
  onDeleteProduction: (id: string) => void;
  onUpdatePurchase?: (updated: PurchaseLog) => void;
  onUpdateProduction?: (updated: ProductionLog) => void;
  knownSuppliers?: string[];
  partyFilter?: string | null;
  onClearPartyFilter?: () => void;
  canEdit?: boolean;
}

export default function LogsTable({
  purchases,
  production,
  onDeletePurchase,
  onDeleteProduction,
  onUpdatePurchase,
  onUpdateProduction,
  knownSuppliers = [],
  partyFilter = null,
  onClearPartyFilter,
  canEdit = true,
}: LogsTableProps) {
  const [activeTab, setActiveTab] = useState<"production" | "purchases">("production");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (partyFilter) {
      setActiveTab("purchases");
    }
  }, [partyFilter]);

  // Custom Confirmation Modal State for Deletion
  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: string;
    type: "production" | "purchase";
    date: string;
    detail: string;
  } | null>(null);

  // Modal Editing State for Purchase Logs
  const [editingPurchase, setEditingPurchase] = useState<PurchaseLog | null>(null);

  // Modal Editing State for Production Logs
  const [editingProduction, setEditingProduction] = useState<ProductionLog | null>(null);

  // Quick Inline Quantity Editing for Purchases
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [quickEditQty, setQuickEditQty] = useState<string>("");

  // Today's local calendar date string YYYY-MM-DD
  const todayStr = formatLocalISO(new Date());

  // Helper to check if purchase is pending
  const isPurchasePending = (log: PurchaseLog) => {
    return log.status === "pending" || (log.status !== "delivered" && log.date > todayStr);
  };

  // Safe Date Math for shifting dates without UTC timezone offset errors
  const shiftDateStr = (dateStr: string, days: number): string => {
    const parts = dateStr.split("-").map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    }
    return dateStr;
  };

  // Sorted & Filtered logs (newest first)
  const normalizedPartyFilter = partyFilter?.trim().toLowerCase() || "";
  const sortedPurchases = [...purchases]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .filter((p) => {
      if (normalizedPartyFilter && (p.supplier?.trim() || "Standard").toLowerCase() !== normalizedPartyFilter) {
        return false;
      }
      if (!searchTerm) return true;
      const s = searchTerm.toLowerCase();
      return (
        p.date.includes(s) ||
        p.supplier.toLowerCase().includes(s) ||
        (p.notes && p.notes.toLowerCase().includes(s)) ||
        p.quantity.toString().includes(s)
      );
    });

  const sortedProduction = [...production]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .filter((prod) => {
      if (!searchTerm) return true;
      const s = searchTerm.toLowerCase();
      return (
        prod.date.includes(s) ||
        (prod.productSpec && prod.productSpec.toLowerCase().includes(s)) ||
        (prod.notes && prod.notes.toLowerCase().includes(s)) ||
        prod.line1.toString().includes(s) ||
        prod.line2.toString().includes(s) ||
        prod.line3.toString().includes(s)
      );
    });

  // Handlers for pending consignments
  const handleMarkAsDelivered = (log: PurchaseLog, customDate?: string) => {
    onUpdatePurchase?.({
      ...log,
      status: "delivered",
      date: customDate || todayStr,
    });
  };

  const handleQuickSaveQty = (log: PurchaseLog) => {
    const qtyNum = parseFloat(quickEditQty);
    if (!isNaN(qtyNum) && qtyNum > 0) {
      onUpdatePurchase?.({
        ...log,
        quantity: qtyNum,
      });
      setQuickEditId(null);
    }
  };

  const handleIncreaseDeliveryTime = (log: PurchaseLog, days: number) => {
    const newDateStr = shiftDateStr(log.date, days);
    onUpdatePurchase?.({
      ...log,
      date: newDateStr,
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col h-full" id="audit-trail-panel">
      {/* Table Header */}
      <div className="p-5 bg-white border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <ListFilter className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Operational Audit Trails
            </h3>
            <p className="text-xs text-slate-500">
              Inspect, edit, or verify historical production and delivery logs
            </p>
          </div>
        </div>

        {/* Tab Swappers and Search */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-slate-50/70 border border-slate-200 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 font-mono w-36 sm:w-44 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex bg-slate-100/90 p-1 rounded-xl text-xs font-semibold self-start gap-1">
            <button
              onClick={() => setActiveTab("production")}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "production"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-indigo-600" />
              <span>Runs ({production.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("purchases")}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "purchases"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Truck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Deliveries ({purchases.length})</span>
            </button>
          </div>
          {activeTab === "purchases" && partyFilter && onClearPartyFilter && (
            <button
              onClick={onClearPartyFilter}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              title="Clear party filter"
            >
              <span>Party: {partyFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Table Content */}
      <div className="flex-1 overflow-x-auto overflow-y-auto max-h-[520px] bg-white">
        {activeTab === "production" ? (
          sortedProduction.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 font-medium font-mono">
              {searchTerm ? "No matching production records found." : "No production records in database."}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 sticky top-0 z-10">
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-3 text-right text-indigo-700 font-bold">Rajkumar (MT)</th>
                  <th className="py-3 px-3 text-right text-emerald-700 font-bold">Shatrughan (MT)</th>
                  <th className="py-3 px-3 text-right text-amber-700 font-bold">Shivkumar (MT)</th>
                  <th className="py-3 px-3 text-right text-slate-900 font-bold">Total Finished (MT)</th>
                  <th className="py-3 px-3 text-right text-amber-800 font-bold">Raw Consumed (MT)</th>
                  <th className="py-3 px-4 text-center font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {sortedProduction.map((log) => {
                  const dayTotal = log.line1 + log.line2 + log.line3;
                  const rawConsumed = getRawConsumedForRun(log);
                  const effYield = getEffectiveYieldPercent(log);
                  const hasCustomConsumption =
                    (log.rawConsumed !== undefined && log.rawConsumed !== null && log.rawConsumed > 0) ||
                    (log.yieldPercent !== undefined && log.yieldPercent !== null && Math.abs(log.yieldPercent - 50) > 0.05);

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="py-2.5 px-4 font-mono font-medium text-slate-800">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{log.date}</span>
                          {log.productSpec && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {log.productSpec}
                            </span>
                          )}
                        </div>
                        {log.notes && (
                          <p className="text-[11px] text-slate-500 font-sans italic mt-0.5 max-w-xs truncate" title={log.notes}>
                            {log.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-700 font-semibold">{log.line1.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-700 font-semibold">{log.line2.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-700 font-semibold">{log.line3.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">{dayTotal.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-amber-800">
                        <div>{rawConsumed.toFixed(2)}</div>
                        {hasCustomConsumption && (
                          <span className="text-[10px] font-normal text-slate-500">
                            ({effYield.toFixed(1)}% yield)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        {canEdit && (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setEditingProduction(log)}
                              className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all cursor-pointer"
                              title="Edit run"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setDeleteConfirm({
                                  id: log.id,
                                  type: "production",
                                  date: log.date,
                                  detail: `Total output: ${dayTotal.toFixed(2)} MT (Raw Consumed: ${rawConsumed.toFixed(2)} MT)`,
                                });
                              }}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                              title="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : (
          sortedPurchases.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 font-medium font-mono">
              {searchTerm ? "No matching raw material deliveries found." : "No raw material deliveries in database."}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 sticky top-0 z-10">
                  <th className="py-3 px-2.5 font-bold whitespace-nowrap">Date</th>
                  <th className="py-3 px-2 font-bold">Supplier</th>
                  <th className="py-3 px-2 text-right font-bold whitespace-nowrap" title="Commission + Freight (INR/MT)">
                    Comm.+Frt.
                  </th>
                  <th className="py-3 px-2 font-bold">Status</th>
                  <th className="py-3 px-2 text-right font-bold whitespace-nowrap">Qty</th>
                  <th className="py-3 px-2.5 text-center font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {sortedPurchases.map((log) => {
                  const isPending = isPurchasePending(log);
                  const isOverdue = isPending && log.date < todayStr;

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="py-2.5 px-2.5 font-mono font-medium text-slate-800 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="text-[11px]">{log.date}</span>
                        </div>
                        {log.notes && (
                          <p className="text-[10px] text-slate-500 font-sans italic mt-0.5 max-w-[105px] truncate" title={log.notes}>
                            {log.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-2 font-sans text-slate-700 font-medium">
                        <div className="truncate max-w-[115px] text-[11px]" title={log.supplier || "Standard"}>
                          {log.supplier || "Standard"}
                        </div>
                        {log.costPerTon !== undefined && log.costPerTon !== null && (
                          <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                            &#8377;{log.costPerTon.toLocaleString("en-IN")}/MT
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-600 whitespace-nowrap">
                        {log.commission !== undefined && log.commission !== null ? (
                          <span className="text-[11px] font-semibold text-amber-700">
                            &#8377;{log.commission.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {isPending ? (
                          isOverdue ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <Clock className="w-2.5 h-2.5 text-rose-600" /> Overdue
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-2.5 h-2.5 text-amber-600" /> Pending
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle className="w-2.5 h-2.5 text-emerald-600" /> Delivered
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {quickEditId === log.id ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              value={quickEditQty}
                              onChange={(e) => setQuickEditQty(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleQuickSaveQty(log);
                                } else if (e.key === "Escape") {
                                  setQuickEditId(null);
                                }
                              }}
                              className="w-20 px-2 py-0.5 border border-indigo-400 rounded text-xs bg-white text-slate-900 font-bold text-right"
                              autoFocus
                            />
                            <button
                              onClick={() => handleQuickSaveQty(log)}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                              title="Save"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setQuickEditId(null)}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <span className={`font-bold text-xs ${isPending ? (isOverdue ? 'text-rose-700' : 'text-amber-800') : 'text-emerald-800'}`}>
                              {log.quantity.toFixed(2)} MT
                            </span>
                            {canEdit && (
                              <button
                                onClick={() => {
                                  setQuickEditId(log.id);
                                  setQuickEditQty(log.quantity.toString());
                                }}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                                title="Quick edit quantity"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {isPending && canEdit && (
                            <div className="flex items-center gap-1 justify-center">
                              <button
                                onClick={() => handleMarkAsDelivered(log)}
                                className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer transition-all whitespace-nowrap"
                                title="Mark this consignment as received today"
                              >
                                <CheckCircle className="w-2.5 h-2.5 text-emerald-600" />
                                <span>Recvd</span>
                              </button>

                              <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded border border-slate-200">
                                <button
                                  onClick={() => handleIncreaseDeliveryTime(log, 1)}
                                  className="px-1 py-0.5 hover:bg-white text-amber-800 rounded text-[10px] font-bold cursor-pointer"
                                  title="Delay by +1 day"
                                >
                                  +1D
                                </button>
                                <button
                                  onClick={() => handleIncreaseDeliveryTime(log, 3)}
                                  className="px-1 py-0.5 hover:bg-white text-amber-800 rounded text-[10px] font-bold cursor-pointer"
                                  title="Delay by +3 days"
                                >
                                  +3D
                                </button>
                              </div>
                            </div>
                          )}

                          {canEdit && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setEditingPurchase(log)}
                                className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all cursor-pointer"
                                title="Full edit"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setDeleteConfirm({
                                    id: log.id,
                                    type: "purchase",
                                    date: log.date,
                                    detail: `${log.quantity.toFixed(2)} MT of Raw Material (${isPending ? 'Pending Consignment' : 'Delivered Stock'})`,
                                  });
                                }}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                                title="Delete entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        )}
      </div>

      {/* Full Edit Modal for Purchase Log */}
      {editingPurchase && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-600" />
                Edit Raw Material Log
              </h4>
              <button
                onClick={() => setEditingPurchase(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (editingPurchase && onUpdatePurchase) {
                  if (
                    editingPurchase.quantity <= 0 ||
                    editingPurchase.commission == null ||
                    isNaN(editingPurchase.commission) ||
                    editingPurchase.commission < 0
                  ) {
                    return;
                  }
                  onUpdatePurchase({
                    ...editingPurchase,
                    supplier: editingPurchase.supplier.trim() || "Standard",
                  });
                  setEditingPurchase(null);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Status
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEditingPurchase({ ...editingPurchase, status: "delivered" })}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                      editingPurchase.status === "delivered"
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Delivered Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPurchase({ ...editingPurchase, status: "pending" })}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                      editingPurchase.status === "pending"
                        ? "bg-white text-amber-800 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Pending Consignment
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={editingPurchase.date}
                  onChange={(e) => setEditingPurchase({ ...editingPurchase, date: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Quantity (MT)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={editingPurchase.quantity}
                  onChange={(e) => setEditingPurchase({ ...editingPurchase, quantity: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono font-bold"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Supplier
                  </label>
                  <input
                    type="text"
                    list="edit-known-suppliers"
                    value={editingPurchase.supplier}
                    onChange={(e) => setEditingPurchase({ ...editingPurchase, supplier: e.target.value })}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900"
                    required
                  />
                  {knownSuppliers.length > 0 && (
                    <datalist id="edit-known-suppliers">
                      {knownSuppliers.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Rate (&#8377; / MT)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="INR/MT"
                    value={editingPurchase.costPerTon ?? ""}
                    onChange={(e) =>
                      setEditingPurchase({
                        ...editingPurchase,
                        costPerTon: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Comm. + Freight (&#8377;/MT) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="INR/MT"
                    value={editingPurchase.commission ?? ""}
                    onChange={(e) =>
                      setEditingPurchase({
                        ...editingPurchase,
                        commission: e.target.value !== "" ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={editingPurchase.notes || ""}
                  onChange={(e) => setEditingPurchase({ ...editingPurchase, notes: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPurchase(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Edit Modal for Production Log */}
      {editingProduction && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600" />
                Edit Production Run
              </h4>
              <button
                onClick={() => setEditingProduction(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (editingProduction && onUpdateProduction) {
                  const totalOut =
                    (Number(editingProduction.line1) || 0) +
                    (Number(editingProduction.line2) || 0) +
                    (Number(editingProduction.line3) || 0);
                  if (totalOut <= 0) return;
                  onUpdateProduction({
                    ...editingProduction,
                    productSpec: editingProduction.productSpec?.trim() || undefined,
                    notes: editingProduction.notes?.trim() || undefined,
                  });
                  setEditingProduction(null);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Production Date
                </label>
                <input
                  type="date"
                  value={editingProduction.date}
                  onChange={(e) => setEditingProduction({ ...editingProduction, date: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-indigo-700 uppercase mb-1">
                    Rajkumar (MT)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduction.line1}
                    onChange={(e) => setEditingProduction({ ...editingProduction, line1: parseFloat(e.target.value) || 0 })}
                    className="w-full text-xs p-2 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono text-center font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-700 uppercase mb-1">
                    Shatrughan (MT)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduction.line2}
                    onChange={(e) => setEditingProduction({ ...editingProduction, line2: parseFloat(e.target.value) || 0 })}
                    className="w-full text-xs p-2 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono text-center font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-700 uppercase mb-1">
                    Shivkumar (MT)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduction.line3}
                    onChange={(e) => setEditingProduction({ ...editingProduction, line3: parseFloat(e.target.value) || 0 })}
                    className="w-full text-xs p-2 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono text-center font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Product / Size Spec
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 52mm / 0.25mm"
                    value={editingProduction.productSpec || ""}
                    onChange={(e) => setEditingProduction({ ...editingProduction, productSpec: e.target.value || undefined })}
                    className="w-full text-xs p-2 border border-slate-300 rounded-xl bg-slate-50 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Actual Raw Used (MT)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Auto (2.0x)"
                    value={editingProduction.rawConsumed ?? ""}
                    onChange={(e) =>
                      setEditingProduction({
                        ...editingProduction,
                        rawConsumed: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    className="w-full text-xs p-2 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Yield %
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="100"
                    placeholder="50"
                    value={editingProduction.yieldPercent ?? ""}
                    onChange={(e) =>
                      setEditingProduction({
                        ...editingProduction,
                        yieldPercent: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    disabled={Boolean(editingProduction.rawConsumed)}
                    className="w-full text-xs p-2 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 font-mono disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={editingProduction.notes || ""}
                  onChange={(e) => setEditingProduction({ ...editingProduction, notes: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduction(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal for Deletion */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4" id="custom-delete-modal">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center border border-rose-200">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Confirm Deletion</h4>
                <p className="text-xs text-rose-600 font-medium">
                  Record Removal
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-2">
              <p className="font-bold text-slate-900">Are you sure you want to permanently delete this operational record?</p>
              <div className="border-t border-slate-200 pt-2 font-mono space-y-1">
                <div>
                  <span className="text-slate-500 uppercase text-[10px] font-bold">Date:</span>{" "}
                  <span className="text-slate-900 font-bold">{deleteConfirm.date}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[10px] font-bold">Record:</span>{" "}
                  <span className="text-slate-900 font-semibold">{deleteConfirm.detail}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (deleteConfirm.type === "production") {
                    onDeleteProduction(deleteConfirm.id);
                  } else {
                    onDeletePurchase(deleteConfirm.id);
                  }
                  setDeleteConfirm(null);
                }}
                className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-sm"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
