import React, { useEffect, useState } from "react";
import { X, CheckCircle2, Truck, Trash2 } from "lucide-react";
import { TradeOrder, FirmFulfillmentAllocation } from "./types";
import { computeOrderProgress, formatINR, formatQty } from "./utils";

interface OrderFulfillModalProps {
  order: TradeOrder | null;
  canEdit: boolean;
  knownParties?: string[];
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
  knownParties = [],
  onClose,
  onSaveAllocations,
}) => {
  const [allocations, setAllocations] = useState<FirmFulfillmentAllocation[]>([]);
  const [deliveryParty, setDeliveryParty] = useState("");
  const [quantity, setQuantity] = useState("");
  const [deliveryRate, setDeliveryRate] = useState("");
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAllocations(order?.allocations || []);
  }, [order]);

  useEffect(() => {
    if (!order) return;
    setDeliveryParty("");
    setDate(getTodayISO());
    setNote("");
    setError(null);
    const prog = computeOrderProgress(order);
    setQuantity(prog.remainingQty > 0 ? String(prog.remainingQty) : "");
    const itemRate = Number(order.items[0]?.rate) || 0;
    setDeliveryRate(itemRate > 0 ? String(itemRate) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  if (!order) return null;

  const progress = computeOrderProgress({ ...order, allocations });
  const unit = progress.unit || "MT";
  const primaryItem = order.items[0];
  const orderRate = Number(primaryItem?.rate) || 0;
  const isPurchase = order.orderType === "purchase";

  const handleAddDelivery = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEdit) return;
    setError(null);

    const cleanParty = deliveryParty.trim();
    if (!cleanParty) {
      setError(
        isPurchase
          ? "Please enter the party name from which material is being supplied."
          : "Please enter the party name to which material is being loaded."
      );
      return;
    }

    const numQty = Number(quantity);
    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError("Please enter a delivery quantity greater than 0.");
      return;
    }

    const numRate = deliveryRate.trim() === "" ? orderRate : Number(deliveryRate);
    if (!Number.isFinite(numRate) || numRate < 0) {
      setError("Please enter a valid rate.");
      return;
    }

    const nextEntry: FirmFulfillmentAllocation = {
      id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      firmId: "shared",
      firmName: cleanParty,
      deliveryParty: cleanParty,
      quantity: numQty,
      rate: numRate,
      amount: numRate > 0 ? Math.round(numQty * numRate * 100) / 100 : undefined,
      completedDate: date || getTodayISO(),
      notes: note.trim() || undefined,
    };

    const updated = [...allocations, nextEntry];
    setSaving(true);
    try {
      await onSaveAllocations(order, updated);
      setAllocations(updated);
      setDeliveryParty("");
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

  const partySuggestions = Array.from(new Set([order.partyName, ...knownParties])).filter(
    Boolean
  );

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
                Order Rate: {formatINR(orderRate)} / {unit}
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

          {/* Delivery Entry Form */}
          {canEdit && (
            <form onSubmit={handleAddDelivery} className="space-y-4">
              <datalist id="delivery-party-suggestions">
                {partySuggestions.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>

              {/* Required Party Name (Supplied From / Loaded To) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-sm font-bold text-slate-800">
                    {isPurchase
                      ? "Supplied From (Party Name)"
                      : "Loaded To (Party Name)"}{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setDeliveryParty(order.partyName)}
                    className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    Use: {order.partyName}
                  </button>
                </div>
                <input
                  type="text"
                  list="delivery-party-suggestions"
                  value={deliveryParty}
                  onChange={(e) => setDeliveryParty(e.target.value)}
                  placeholder={
                    isPurchase
                      ? "Enter party supplying the material..."
                      : "Enter party to which material is loaded..."
                  }
                  className="w-full px-4 py-3 text-base font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-bold text-slate-800">
                      Quantity ({unit})
                    </label>
                    {progress.remainingQty > 0 && (
                      <button
                        type="button"
                        onClick={() => setQuantity(String(progress.remainingQty))}
                        className="text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-lg transition-colors"
                      >
                        Full ({formatQty(progress.remainingQty)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder={`Qty in ${unit}`}
                    className="w-full px-4 py-3 text-base font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Rate (₹ per {unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={deliveryRate}
                    onChange={(e) => setDeliveryRate(e.target.value)}
                    placeholder={`₹ per ${unit}`}
                    className="w-full px-4 py-3 text-base font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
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
                {allocations.map((entry) => {
                  const partyLabel =
                    entry.deliveryParty ||
                    (entry.firmName &&
                    entry.firmName !== "Delivered" &&
                    entry.firmName !== "Shared"
                      ? entry.firmName
                      : order.partyName);
                  const entryRate = entry.rate ?? orderRate;

                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatQty(entry.quantity)} {unit}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="font-semibold text-indigo-800 truncate">
                            {partyLabel}
                          </span>
                          {entryRate > 0 && (
                            <>
                              <span className="text-slate-400">•</span>
                              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                {formatINR(entryRate)}/{unit}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {entry.completedDate && <span>Date: {entry.completedDate}</span>}
                          {entry.notes && (
                            <span className="ml-2 text-slate-600">• {entry.notes}</span>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDeleteEntry(entry.id)}
                          title="Remove delivery entry"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
