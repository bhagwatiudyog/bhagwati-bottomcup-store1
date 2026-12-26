import React, { useState, useEffect, useRef } from "react";
import {
  Receipt,
  Upload,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Link2,
} from "lucide-react";
import {
  ExtractedOrderDraft,
  OrderFirm,
  OrderType,
  PaymentStatus,
  TradeBill,
  TradeOrder,
} from "./types";
import { ORDER_UNITS, computeOrderProgress, formatINR, formatQty } from "./utils";
import { formatLocalISO } from "../../utils/production";

interface BillEntryModalProps {
  isOpen: boolean;
  editingBill: TradeBill | null;
  prelinkedOrder: TradeOrder | null;
  firms: OrderFirm[];
  orders: TradeOrder[];
  canEdit: boolean;
  onClose: () => void;
  onSaveBill: (
    bill: Omit<TradeBill, "id">,
    options: { existingId?: string; syncOrderFulfillment: boolean }
  ) => Promise<void> | void;
}

export default function BillEntryModal({
  isOpen,
  editingBill,
  prelinkedOrder,
  firms,
  orders,
  canEdit,
  onClose,
  onSaveBill,
}: BillEntryModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [billType, setBillType] = useState<OrderType>("purchase");
  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState(() => formatLocalISO(new Date()));
  const [linkedOrderId, setLinkedOrderId] = useState<string>("");
  const [firmId, setFirmId] = useState<string>("");
  const [partyName, setPartyName] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [quantity, setQuantity] = useState<string>("");
  const [unit, setUnit] = useState<string>("MT");
  const [subtotal, setSubtotal] = useState<string>("");
  const [taxAmount, setTaxAmount] = useState<string>("");
  const [totalAmount, setTotalAmount] = useState<string>("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [notes, setNotes] = useState("");
  const [syncOrderFulfillment, setSyncOrderFulfillment] = useState<boolean>(true);

  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [attachmentMimeType, setAttachmentMimeType] = useState<string | undefined>(undefined);
  const [attachmentData, setAttachmentData] = useState<string | undefined>(undefined);

  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const applyOrderLink = (orderId: string, overrideOrder?: TradeOrder | null) => {
    setLinkedOrderId(orderId);
    const ord = overrideOrder || orders.find((o) => o.id === orderId);
    if (!ord) return;

    setBillType(ord.orderType);
    setPartyName(ord.partyName);
    setPartyGstin(ord.partyGstin || "");
    if (ord.primaryFirmId) {
      setFirmId(ord.primaryFirmId);
    }
    const prog = computeOrderProgress(ord);
    const suggestedQty = prog.remainingQty > 0 ? prog.remainingQty : prog.orderedQty;
    setQuantity(String(suggestedQty));
    setUnit(prog.unit === "Units" ? ord.items[0]?.unit || "MT" : prog.unit);

    const ratio = prog.orderedQty > 0 ? suggestedQty / prog.orderedQty : 1;
    const estSub = Math.round(ord.subtotal * ratio * 100) / 100;
    const estTax = Math.round(ord.taxAmount * ratio * 100) / 100;
    setSubtotal(String(estSub));
    setTaxAmount(String(estTax));
    setTotalAmount(String(Math.round((estSub + estTax) * 100) / 100));
  };

  useEffect(() => {
    if (!isOpen) return;
    setExtractStatus(null);
    setExtractError(null);
    setFormError(null);

    if (editingBill) {
      setBillType(editingBill.billType);
      setBillNumber(editingBill.billNumber);
      setBillDate(editingBill.billDate);
      setLinkedOrderId(editingBill.linkedOrderId || "");
      setFirmId(editingBill.firmId || firms[0]?.id || "");
      setPartyName(editingBill.partyName);
      setPartyGstin(editingBill.partyGstin || "");
      setQuantity(String(editingBill.quantity || ""));
      setUnit(editingBill.unit || "MT");
      setSubtotal(String(editingBill.subtotal || ""));
      setTaxAmount(String(editingBill.taxAmount || ""));
      setTotalAmount(String(editingBill.totalAmount || ""));
      setPaymentStatus(editingBill.paymentStatus || "unpaid");
      setNotes(editingBill.notes || "");
      setAttachmentName(editingBill.attachmentName);
      setAttachmentMimeType(editingBill.attachmentMimeType);
      setAttachmentData(editingBill.attachmentData);
      setSyncOrderFulfillment(Boolean(editingBill.linkedOrderId));
    } else if (prelinkedOrder) {
      const today = formatLocalISO(new Date());
      setBillNumber("");
      setBillDate(today);
      setPaymentStatus("unpaid");
      setNotes("");
      setAttachmentName(undefined);
      setAttachmentMimeType(undefined);
      setAttachmentData(undefined);
      setSyncOrderFulfillment(true);
      setFirmId(prelinkedOrder.primaryFirmId || firms[0]?.id || "");
      applyOrderLink(prelinkedOrder.id, prelinkedOrder);
    } else {
      const today = formatLocalISO(new Date());
      setBillType("purchase");
      setBillNumber("");
      setBillDate(today);
      setLinkedOrderId("");
      setFirmId(firms[0]?.id || "");
      setPartyName("");
      setPartyGstin("");
      setQuantity("");
      setUnit("MT");
      setSubtotal("");
      setTaxAmount("");
      setTotalAmount("");
      setPaymentStatus("unpaid");
      setNotes("");
      setAttachmentName(undefined);
      setAttachmentMimeType(undefined);
      setAttachmentData(undefined);
      setSyncOrderFulfillment(true);
    }
  }, [isOpen, editingBill, prelinkedOrder, firms]);

  if (!isOpen) return null;

  const matchingOrders = orders.filter((o) => o.orderType === billType);

  const handleSubtotalOrTaxChange = (nextSub: string, nextTax: string) => {
    setSubtotal(nextSub);
    setTaxAmount(nextTax);
    const sNum = parseFloat(nextSub) || 0;
    const tNum = parseFloat(nextTax) || 0;
    if (nextSub !== "" || nextTax !== "") {
      setTotalAmount(String(Math.round((sNum + tNum) * 100) / 100));
    }
  };

  const handleBillUpload = async (file: File) => {
    setExtractError(null);
    setExtractStatus(null);
    if (file.size > 10 * 1024 * 1024) {
      setExtractError("File is larger than 10 MB. Please upload a smaller PDF or image.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      setAttachmentName(file.name);
      setAttachmentMimeType(file.type || "application/octet-stream");
      if (dataUrl.length < 1.8 * 1024 * 1024) {
        setAttachmentData(dataUrl);
      } else {
        setAttachmentData(undefined);
      }

      setExtracting(true);
      try {
        const res = await fetch("/api/orders/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png"),
            base64Data: dataUrl,
            knownFirms: firms.map((f) => f.name),
          }),
        });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error || "Could not extract bill details.");

        const draft: ExtractedOrderDraft = payload.extracted || {};
        if (draft.orderType && !prelinkedOrder) setBillType(draft.orderType);
        if (draft.orderNumber) setBillNumber(draft.orderNumber);
        if (draft.orderDate) setBillDate(draft.orderDate);
        if (draft.partyName && !linkedOrderId) setPartyName(draft.partyName);
        if (draft.partyGstin && !linkedOrderId) setPartyGstin(draft.partyGstin);
        if (draft.notes) setNotes(draft.notes);

        if (draft.firmName) {
          const lower = draft.firmName.toLowerCase();
          const matchedFirm = firms.find(
            (f) => f.name.toLowerCase().includes(lower) || lower.includes(f.name.toLowerCase())
          );
          if (matchedFirm) setFirmId(matchedFirm.id);
        }

        if (Array.isArray(draft.items) && draft.items.length > 0) {
          const totalQty = draft.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
          if (totalQty > 0) setQuantity(String(totalQty));
          if (draft.items[0].unit) setUnit(draft.items[0].unit);
        }

        if (draft.subtotal) setSubtotal(String(draft.subtotal));
        if (draft.taxAmount) setTaxAmount(String(draft.taxAmount));
        if (draft.totalAmount) setTotalAmount(String(draft.totalAmount));

        setExtractStatus(
          draft.confidenceSummary ||
            `Extracted bill details from "${file.name}". Link to a PO/SO or save directly.`
        );
      } catch (err: any) {
        setExtractError(err?.message || "Bill extraction failed — enter bill details manually below.");
      } finally {
        setExtracting(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!canEdit) return;

    if (!billNumber.trim()) {
      setFormError("Bill / Invoice Number is required.");
      return;
    }
    if (!partyName.trim()) {
      setFormError("Party / Supplier / Customer name is required.");
      return;
    }
    const qtyNum = parseFloat(quantity) || 0;
    if (qtyNum <= 0) {
      setFormError("Billed quantity must be greater than 0.");
      return;
    }

    const subNum = parseFloat(subtotal) || 0;
    const taxNum = parseFloat(taxAmount) || 0;
    const totNum = parseFloat(totalAmount) || subNum + taxNum;
    if (totNum <= 0) {
      setFormError("Bill total amount must be greater than 0.");
      return;
    }

    const selectedFirm = firms.find((f) => f.id === firmId) || firms[0];
    const linkedOrder = orders.find((o) => o.id === linkedOrderId);

    setSaving(true);
    try {
      await onSaveBill(
        {
          billType,
          billNumber: billNumber.trim(),
          billDate: billDate || formatLocalISO(new Date()),
          linkedOrderId: linkedOrder?.id,
          linkedOrderNumber: linkedOrder?.orderNumber,
          firmId: selectedFirm?.id,
          firmName: selectedFirm?.name || "Bhagwati Udyog",
          partyName: partyName.trim(),
          partyGstin: partyGstin.trim().toUpperCase() || undefined,
          quantity: qtyNum,
          unit: unit || "MT",
          subtotal: subNum > 0 ? subNum : totNum,
          taxAmount: taxNum,
          totalAmount: totNum,
          paymentStatus,
          attachmentName,
          attachmentMimeType,
          attachmentData,
          notes: notes.trim() || undefined,
        },
        {
          existingId: editingBill?.id,
          syncOrderFulfillment: Boolean(linkedOrder && syncOrderFulfillment),
        }
      );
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
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden animate-fade-in max-h-[93vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingBill
                  ? `Edit ${editingBill.billType === "purchase" ? "Purchase" : "Sales"} Bill · ${editingBill.billNumber}`
                  : "Log Purchase / Sales Bill"}
              </h3>
              <p className="text-xs text-slate-500">
                Record a Purchase or Sales invoice and track it against a Purchase / Sales Order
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Upload Bill PDF / Image */}
          <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                {extracting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {extracting
                    ? "Extracting bill details with AI..."
                    : attachmentName
                    ? `Uploaded: ${attachmentName}`
                    : "Optional: Upload Bill PDF / Image for Auto-Fill"}
                </div>
                <p className="text-[11px] text-slate-500">
                  Reads Bill #, Date, Party, Qty, Taxable &amp; GST automatically
                </p>
              </div>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) handleBillUpload(f);
                }}
              />
              <button
                type="button"
                disabled={extracting || !canEdit}
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{attachmentName ? "Replace File" : "Upload Bill"}</span>
              </button>
            </div>
          </div>

          {extractStatus && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{extractStatus}</span>
            </div>
          )}

          {extractError && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{extractError}</span>
            </div>
          )}

          {formError && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 text-xs text-rose-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Row 1: Bill Type + Billing Firm + Linked Order */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bill Type *</label>
              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setBillType("purchase");
                    setLinkedOrderId("");
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    billType === "purchase"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Purchase Bill
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBillType("sales");
                    setLinkedOrderId("");
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    billType === "sales"
                      ? "bg-white text-emerald-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sales Bill
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Firm *</label>
              <select
                value={firmId}
                onChange={(e) => setFirmId(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-semibold text-slate-900"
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
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Link2 className="w-3 h-3 text-indigo-600" />
                Track Against {billType === "purchase" ? "PO" : "SO"}
              </label>
              <select
                value={linkedOrderId}
                onChange={(e) => applyOrderLink(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-semibold text-slate-900"
              >
                <option value="">Direct / Unlinked Bill</option>
                {matchingOrders.map((o) => {
                  const p = computeOrderProgress(o);
                  return (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} · {o.partyName} ({formatQty(p.remainingQty)}/{formatQty(p.orderedQty)}{" "}
                      {p.unit} left)
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Row 2: Bill Number + Date + Payment Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Bill / Invoice No. *
              </label>
              <input
                type="text"
                required
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                placeholder="e.g. INV-2627-905"
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bill Date *</label>
              <input
                type="date"
                required
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-semibold text-slate-900"
              >
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partially Paid</option>
                <option value="paid">Paid</option>
              </select>
            </div>
          </div>

          {/* Row 3: Party + GSTIN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {billType === "purchase" ? "Supplier / Vendor *" : "Customer / Buyer *"}
              </label>
              <input
                type="text"
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Party name"
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Party GSTIN <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={partyGstin}
                onChange={(e) => setPartyGstin(e.target.value)}
                placeholder="15-digit GSTIN"
                maxLength={15}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono uppercase text-slate-900"
              />
            </div>
          </div>

          {/* Row 4: Qty + Unit + Taxable + GST + Total */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Billed Qty *</label>
              <input
                type="number"
                step="any"
                min="0.001"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono text-slate-900"
              >
                {ORDER_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Taxable (₹)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={subtotal}
                onChange={(e) => handleSubtotalOrTaxChange(e.target.value, taxAmount)}
                placeholder="0"
                className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">GST (₹)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={taxAmount}
                onChange={(e) => handleSubtotalOrTaxChange(subtotal, e.target.value)}
                placeholder="0"
                className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono text-slate-900"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bill Total (₹) *</label>
              <input
                type="number"
                step="any"
                min="1"
                required
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="0"
                className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-mono font-bold text-indigo-700"
              />
            </div>
          </div>

          {linkedOrderId && (
            <label className="flex items-center gap-2 p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 text-xs text-indigo-950 cursor-pointer">
              <input
                type="checkbox"
                checked={syncOrderFulfillment}
                onChange={(e) => setSyncOrderFulfillment(e.target.checked)}
                className="rounded border-indigo-300 text-indigo-600"
              />
              <span>
                Also record this billed quantity under the linked Order&rsquo;s <strong>Firm Fulfillment</strong> tracker ({formatINR(parseFloat(totalAmount) || 0)})
              </span>
            </label>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Transport, LR No., or invoice remarks..."
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving || extracting}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                {saving ? "Saving..." : editingBill ? "Update Bill" : "Save Bill Entry"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
