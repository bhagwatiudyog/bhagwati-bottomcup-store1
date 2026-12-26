import React, { useState, useEffect } from "react";
import { Building2, CheckCircle2, Plus, Trash2, X } from "lucide-react";
import { FirmFulfillmentAllocation, OrderFirm, TradeOrder } from "./types";
import { computeOrderProgress, formatINR, formatQty, getFirmColorClasses } from "./utils";
import { formatLocalISO } from "../../utils/production";

interface OrderFulfillModalProps {
  order: TradeOrder | null;
  firms: OrderFirm[];
  canEdit: boolean;
  onClose: () => void;
  onSaveAllocations: (order: TradeOrder, allocations: FirmFulfillmentAllocation[]) => Promise<void> | void;
}

export default function OrderFulfillModal({
  order,
  firms,
  canEdit,
  onClose,
  onSaveAllocations,
}: OrderFulfillModalProps) {
  const [allocations, setAllocations] = useState<FirmFulfillmentAllocation[]>([]);
  const [firmId, setFirmId] = useState<string>("");
  const [qty, setQty] = useState<string>("");
  const [completedDate, setCompletedDate] = useState<string>(() => formatLocalISO(new Date()));
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!order) return;
    setAllocations(order.allocations || []);
    const defaultFirm =
      firms.find((f) => f.id === order.primaryFirmId) || firms[0];
    setFirmId(defaultFirm?.id || "");
    const prog = computeOrderProgress(order);
    setQty(prog.remainingQty > 0 ? String(prog.remainingQty) : "");
    setCompletedDate(formatLocalISO(new Date()));
    setInvoiceNumber("");
    setNotes("");
  }, [order, firms]);

  if (!order) return null;

  const tempOrder = { ...order, allocations };
  const progress = computeOrderProgress(tempOrder);

  const handleAddAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const selectedFirm = firms.find((f) => f.id === firmId);
    const qtyNum = parseFloat(qty);
    if (!selectedFirm || isNaN(qtyNum) || qtyNum <= 0) return;

    const proportionalAmount =
      progress.orderedQty > 0
        ? Math.round((qtyNum / progress.orderedQty) * order.totalAmount * 100) / 100
        : 0;

    const nextAlloc: FirmFulfillmentAllocation = {
      id: `alloc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      firmId: selectedFirm.id,
      firmName: selectedFirm.name,
      quantity: qtyNum,
      amount: proportionalAmount,
      completedDate: completedDate || formatLocalISO(new Date()),
      invoiceNumber: invoiceNumber.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    const nextList = [...allocations, nextAlloc];
    setAllocations(nextList);
    const nextRemaining = Math.max(0, Math.round((progress.remainingQty - qtyNum) * 1000) / 1000);
    setQty(nextRemaining > 0 ? String(nextRemaining) : "");
    setInvoiceNumber("");
    setNotes("");
  };

  const handleRemoveAllocation = (id: string) => {
    setAllocations((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSaveAll = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      await onSaveAllocations(order, allocations);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden animate-fade-in max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Complete / Split Order Across Firms &middot; {order.orderNumber}
              </h3>
              <p className="text-xs text-slate-500">
                {order.orderType === "purchase" ? "Purchase Order from" : "Sales Order to"}{" "}
                <strong className="text-slate-700">{order.partyName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Progress Summary */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                Ordered:{" "}
                <strong className="font-mono text-slate-950">
                  {formatQty(progress.orderedQty)} {progress.unit}
                </strong>{" "}
                ({formatINR(order.totalAmount)})
              </span>
              <span className="font-mono font-bold text-indigo-700">
                Completed: {formatQty(progress.completedQty)} {progress.unit} ({progress.percent.toFixed(0)}%) &middot;
                Remaining: {formatQty(progress.remainingQty)} {progress.unit}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progress.derivedStatus === "completed"
                    ? "bg-emerald-600"
                    : progress.derivedStatus === "partial"
                    ? "bg-indigo-600"
                    : "bg-slate-400"
                }`}
                style={{ width: `${Math.min(100, progress.percent)}%` }}
              />
            </div>
          </div>

          {/* Recorded Firm Allocations */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Firm Completions ({allocations.length})
            </div>

            {allocations.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                No firm fulfillment recorded yet. Add one or more firms below to complete this order.
              </div>
            ) : (
              <div className="space-y-2">
                {allocations.map((alloc) => {
                  const matchedFirm = firms.find((f) => f.id === alloc.firmId || f.name === alloc.firmName);
                  const cls = getFirmColorClasses(matchedFirm?.color);
                  return (
                    <div
                      key={alloc.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${cls.pill}`}>
                            {alloc.firmName}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {formatQty(alloc.quantity)} {progress.unit}
                          </span>
                          {alloc.invoiceNumber && (
                            <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                              Bill: {alloc.invoiceNumber}
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-slate-500">{alloc.completedDate}</span>
                        </div>
                        {alloc.notes && <p className="text-[11px] text-slate-500 truncate">{alloc.notes}</p>}
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAllocation(alloc.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove this fulfillment entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add New Firm Fulfillment Form */}
          {canEdit && (
            <form onSubmit={handleAddAllocation} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  Select Firm Completing This Order
                </span>
                {progress.remainingQty > 0 && (
                  <button
                    type="button"
                    onClick={() => setQty(String(progress.remainingQty))}
                    className="text-[11px] font-mono font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Fill Remaining ({formatQty(progress.remainingQty)} {progress.unit})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Completing Firm *
                  </label>
                  <select
                    value={firmId}
                    onChange={(e) => setFirmId(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-semibold"
                    required
                  >
                    {firms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Qty Completed ({progress.unit}) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    placeholder={`e.g. ${progress.remainingQty || 10}`}
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Completion Date
                  </label>
                  <input
                    type="date"
                    value={completedDate}
                    onChange={(e) => setCompletedDate(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Invoice / Challan No.
                  </label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="e.g. INV-904"
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Note
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Truck / batch details..."
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Firm Split
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : "Save Firm Fulfillment"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
