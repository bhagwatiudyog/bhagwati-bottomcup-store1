import React, { useEffect, useState } from "react";
import { X, CheckCircle2, Truck, Trash2 } from "lucide-react";
import { TradeOrder, FirmFulfillmentAllocation } from "./types";
import { computeOrderProgress, formatINR, formatQty } from "./utils";

interface OrderFulfillModalProps {
  order: TradeOrder | null;
  canEdit: boolean;
  onClose: () => void;
  onSaveAllocations: (
    order: TradeOrder,
    allocations: FirmFulfillmentAllocation[]
  ) => Promise<void> | void;
}

function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().split("T")[0];
}

export const OrderFulfillModal: React.FC<OrderFulfillModalProps> = ({
  order,
  canEdit,
  onClose,
  onSaveAllocations,
}) => {
  const [allocations, setAllocations] = useState<FirmFulfillmentAllocation[]>([]);
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!order) return;
    setAllocations(order.allocations || []);
    setDate(getTodayISO());
    setNote("");
    setError(null);
    const prog = computeOrderProgress(order);
    setQuantity(prog.remainingQty > 0 ? String(prog.remainingQty) : "");
  }, [order]);

  if (!order) return null;

  const progress = computeOrderProgress({ ...order, allocations });
  const unit = progress.unit || "MT";
  const primaryItem = order.items[0];
  const isPurchase = order.orderType === "purchase";

  const handleAddDelivery = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEdit) return;
    setError(null);

    const numQty = Number(quantity);
    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError("Please enter a delivery quantity greater than 0.");
      return;
    }

    const rate = Number(primaryItem?.rate) || 0;
    const nextEntry: FirmFulfillmentAllocation = {
      id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      firmId: "shared",
      firmName: "Delivered",
      quantity: numQty,
      amount: rate > 0 ? Math.round(numQty * rate * 100) / 100 : undefined,
      completedDate: date || getTodayISO(),
      notes: note.trim() || undefined,
    };

    const updated = [...allocations, nextEntry];
    setSaving(true);
    try {
      await onSaveAllocations(order, updated);
      setAllocations(updated);
      setQuantity("");
      setNote("");
      onClose();
    } catch (err: any) {
      setError(err?.message || "Could not save delivery.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!canEdit) return;
    const updated = allocations.filter((a) => a.id !== id);
    setSaving(true);
    setError(null);
    try {
      await onSaveAllocations(order, updated);
      setAllocations(updated);
    } catch (err: any) {
      setError(err?.message || "Could not remove delivery entry.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Record Delivery</h3>
              <p className="text-xs text-slate-600 font-medium">
                {isPurchase ? "Purchase Order" : "Sales Order"} • {order.partyName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Product & Summary strip */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">
                {primaryItem?.itemName || "Order Item"}
              </span>
              <span className="text-xs font-semibold text-slate-600">
                Rate: {formatINR(primaryItem?.rate || 0)} / {unit}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Ordered
                </div>
                <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatQty(progress.orderedQty)} {unit}
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg py-2.5 px-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Fulfilled
                </div>
                <div className="text-base font-bold text-emerald-800 mt-0.5 tabular-nums">
                  {formatQty(progress.completedQty)} {unit}
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg py-2.5 px-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                  Pending
                </div>
                <div className="text-base font-bold text-amber-900 mt-0.5 tabular-nums">
                  {formatQty(progress.remainingQty)} {unit}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Simple Delivery Entry */}
          {canEdit && (
            <form onSubmit={handleAddDelivery} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-slate-800">
                    Delivered Quantity ({unit})
                  </label>
                  {progress.remainingQty > 0 && (
                    <button
                      type="button"
                      onClick={() => setQuantity(String(progress.remainingQty))}
                      className="text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      Fill Full Pending ({formatQty(progress.remainingQty)} {unit})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder={`Enter quantity in ${unit}`}
                  className="w-full px-4 py-3 text-base font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Delivery Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g., Vehicle / Challan no."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? "Saving..." : "Save Delivery"}
                </button>
              </div>
            </form>
          )}

          {/* Past Deliveries */}
          {allocations.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Recorded Deliveries ({allocations.length})
              </h4>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {allocations.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  >
                    <div>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatQty(entry.quantity)} {unit}
                      </span>
                      {entry.completedDate && (
                        <span className="text-xs text-slate-500 ml-2">
                          on {entry.completedDate}
                        </span>
                      )}
                      {entry.notes && (
                        <p className="text-xs text-slate-600 mt-0.5">{entry.notes}</p>
                      )}
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteEntry(entry.id)}
                        title="Remove delivery entry"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
