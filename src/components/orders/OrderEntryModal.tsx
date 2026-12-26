import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Upload,
  Plus,
  Trash2,
  X,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
} from "lucide-react";
import {
  ExtractedOrderDraft,
  FirmFulfillmentAllocation,
  OrderFirm,
  OrderLineItem,
  OrderType,
  PaymentStatus,
  TradeOrder,
} from "./types";
import { ORDER_UNITS, computeOrderTotals, formatINR, formatQty } from "./utils";
import { formatLocalISO } from "../../utils/production";

interface OrderEntryModalProps {
  isOpen: boolean;
  initialUploadPrompt?: boolean;
  editingOrder: TradeOrder | null;
  firms: OrderFirm[];
  canEdit: boolean;
  onClose: () => void;
  onSaveOrder: (order: Omit<TradeOrder, "id">, existingId?: string) => Promise<void> | void;
}

type FulfillmentMode = "pending" | "single" | "split";

export default function OrderEntryModal({
  isOpen,
  initialUploadPrompt = false,
  editingOrder,
  firms,
  canEdit,
  onClose,
  onSaveOrder,
}: OrderEntryModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [orderType, setOrderType] = useState<OrderType>("purchase");
  const [orderNumber, setOrderNumber] = useState("");
  const [orderDate, setOrderDate] = useState(() => formatLocalISO(new Date()));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [primaryFirmId, setPrimaryFirmId] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [notes, setNotes] = useState("");

  const [items, setItems] = useState<OrderLineItem[]>([]);
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>("pending");
  const [singleFirmId, setSingleFirmId] = useState("");
  const [singleInvoiceNo, setSingleInvoiceNo] = useState("");
  const [singleCompletedDate, setSingleCompletedDate] = useState(() => formatLocalISO(new Date()));
  const [splitAllocations, setSplitAllocations] = useState<FirmFulfillmentAllocation[]>([]);

  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [attachmentMimeType, setAttachmentMimeType] = useState<string | undefined>(undefined);
  const [attachmentData, setAttachmentData] = useState<string | undefined>(undefined);

  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const makeBlankItem = (): OrderLineItem => ({
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemName: "",
    hsnCode: "",
    quantity: 1,
    unit: "MT",
    rate: 0,
    taxPercent: 18,
    lineTotal: 0,
  });

  useEffect(() => {
    if (!isOpen) return;
    setExtractStatus(null);
    setExtractError(null);
    setFormError(null);

    if (editingOrder) {
      setOrderType(editingOrder.orderType);
      setOrderNumber(editingOrder.orderNumber);
      setOrderDate(editingOrder.orderDate);
      setExpectedDeliveryDate(editingOrder.expectedDeliveryDate || "");
      setPartyName(editingOrder.partyName);
      setPartyGstin(editingOrder.partyGstin || "");
      setPrimaryFirmId(editingOrder.primaryFirmId || firms[0]?.id || "");
      setPaymentTerms(editingOrder.paymentTerms || "");
      setPaymentStatus(editingOrder.paymentStatus || "unpaid");
      setNotes(editingOrder.notes || "");
      setItems(editingOrder.items.length > 0 ? editingOrder.items : [makeBlankItem()]);
      setAttachmentName(editingOrder.attachmentName);
      setAttachmentMimeType(editingOrder.attachmentMimeType);
      setAttachmentData(editingOrder.attachmentData);

      const allocs = editingOrder.allocations || [];
      if (allocs.length === 0) {
        setFulfillmentMode("pending");
        setSingleFirmId(firms[0]?.id || "");
        setSplitAllocations([]);
      } else if (allocs.length === 1 && editingOrder.status === "completed") {
        setFulfillmentMode("single");
        setSingleFirmId(allocs[0].firmId || firms[0]?.id || "");
        setSingleInvoiceNo(allocs[0].invoiceNumber || "");
        setSingleCompletedDate(allocs[0].completedDate || formatLocalISO(new Date()));
        setSplitAllocations(allocs);
      } else {
        setFulfillmentMode("split");
        setSplitAllocations(allocs);
        setSingleFirmId(firms[0]?.id || "");
      }
    } else {
      const today = formatLocalISO(new Date());
      setOrderType("purchase");
      setOrderNumber(`PO/${today.slice(2, 4)}-${Number(today.slice(2, 4)) + 1}/${String(Date.now()).slice(-3)}`);
      setOrderDate(today);
      setExpectedDeliveryDate("");
      setPartyName("");
      setPartyGstin("");
      setPrimaryFirmId(firms[0]?.id || "");
      setPaymentTerms("");
      setPaymentStatus("unpaid");
      setNotes("");
      setItems([makeBlankItem()]);
      setFulfillmentMode("pending");
      setSingleFirmId(firms[0]?.id || "");
      setSingleInvoiceNo("");
      setSingleCompletedDate(today);
      setSplitAllocations([]);
      setAttachmentName(undefined);
      setAttachmentMimeType(undefined);
      setAttachmentData(undefined);

      if (initialUploadPrompt) {
        setTimeout(() => fileInputRef.current?.click(), 120);
      }
    }
  }, [isOpen, editingOrder, firms, initialUploadPrompt]);

  if (!isOpen) return null;

  const totals = computeOrderTotals(items);

  const handleFileUpload = async (file: File) => {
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
      // Only store inline preview if reasonably compact (< 1.5 MB) to keep Cloud SQL / localStorage snappy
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
        if (!res.ok) {
          throw new Error(payload.error || "Could not extract document details.");
        }

        const draft: ExtractedOrderDraft = payload.extracted || {};
        if (draft.orderType) setOrderType(draft.orderType);
        if (draft.orderNumber) setOrderNumber(draft.orderNumber);
        if (draft.orderDate) setOrderDate(draft.orderDate);
        if (draft.expectedDeliveryDate) setExpectedDeliveryDate(draft.expectedDeliveryDate);
        if (draft.partyName) setPartyName(draft.partyName);
        if (draft.partyGstin) setPartyGstin(draft.partyGstin);
        if (draft.paymentTerms) setPaymentTerms(draft.paymentTerms);
        if (draft.notes) setNotes(draft.notes);

        if (draft.firmName) {
          const lower = draft.firmName.toLowerCase();
          const matchedFirm = firms.find(
            (f) => f.name.toLowerCase().includes(lower) || lower.includes(f.name.toLowerCase())
          );
          if (matchedFirm) {
            setPrimaryFirmId(matchedFirm.id);
            setSingleFirmId(matchedFirm.id);
          }
        }

        if (Array.isArray(draft.items) && draft.items.length > 0) {
          setItems(
            draft.items.map((it, idx) => ({
              id: `li-ai-${Date.now()}-${idx}`,
              itemName: it.itemName || "Item",
              hsnCode: it.hsnCode || "",
              quantity: Number(it.quantity) || 1,
              unit: it.unit || "MT",
              rate: Number(it.rate) || 0,
              taxPercent: it.taxPercent ?? 18,
              lineTotal: Number(it.lineTotal) || (Number(it.quantity) || 1) * (Number(it.rate) || 0),
            }))
          );
        }

        setExtractStatus(
          draft.confidenceSummary ||
            `Extracted details from "${file.name}". Review the fields below and pick your firm(s).`
        );
      } catch (err: any) {
        setExtractError(
          err?.message || "Document extraction failed — you can still fill or adjust all fields manually below."
        );
      } finally {
        setExtracting(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const updateItem = (id: string, field: keyof OrderLineItem, val: string | number) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, [field]: val };
        next.lineTotal = (Number(next.quantity) || 0) * (Number(next.rate) || 0);
        return next;
      })
    );
  };

  const addSplitRow = () => {
    const allocatedSoFar = splitAllocations.reduce((s, a) => s + (Number(a.quantity) || 0), 0);
    const remaining = Math.max(0, Math.round((totals.totalQty - allocatedSoFar) * 1000) / 1000);
    const usedFirmIds = new Set(splitAllocations.map((a) => a.firmId));
    const nextFirm = firms.find((f) => !usedFirmIds.has(f.id)) || firms[0];
    if (!nextFirm) return;
    setSplitAllocations((prev) => [
      ...prev,
      {
        id: `alloc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        firmId: nextFirm.id,
        firmName: nextFirm.name,
        quantity: remaining > 0 ? remaining : 0,
        completedDate: formatLocalISO(new Date()),
      },
    ]);
  };

  const updateSplitRow = (
    id: string,
    field: keyof FirmFulfillmentAllocation,
    val: string | number
  ) => {
    setSplitAllocations((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (field === "firmId") {
          const f = firms.find((x) => x.id === val);
          return { ...row, firmId: String(val), firmName: f?.name || row.firmName };
        }
        return { ...row, [field]: val };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!canEdit) return;

    if (!orderNumber.trim()) {
      setFormError("Order / Reference number is required.");
      return;
    }
    if (!partyName.trim()) {
      setFormError("Party / Supplier / Customer name is required.");
      return;
    }

    const cleanItems = items
      .filter((it) => it.itemName.trim() && Number(it.quantity) > 0)
      .map((it) => ({
        ...it,
        itemName: it.itemName.trim(),
        quantity: Number(it.quantity) || 0,
        rate: Number(it.rate) || 0,
        taxPercent: Number(it.taxPercent) || 0,
        lineTotal: (Number(it.quantity) || 0) * (Number(it.rate) || 0),
      }));

    if (cleanItems.length === 0) {
      setFormError("Please enter at least one line item with a name and positive quantity.");
      return;
    }

    const primaryFirm = firms.find((f) => f.id === primaryFirmId) || firms[0];
    const finalTotals = computeOrderTotals(cleanItems);

    let finalAllocations: FirmFulfillmentAllocation[] = [];
    if (fulfillmentMode === "single") {
      const f = firms.find((x) => x.id === singleFirmId) || primaryFirm;
      if (f) {
        finalAllocations = [
          {
            id: `alloc-${Date.now()}`,
            firmId: f.id,
            firmName: f.name,
            quantity: finalTotals.totalQty,
            amount: finalTotals.totalAmount,
            completedDate: singleCompletedDate || formatLocalISO(new Date()),
            invoiceNumber: singleInvoiceNo.trim() || undefined,
          },
        ];
      }
    } else if (fulfillmentMode === "split") {
      finalAllocations = splitAllocations
        .filter((a) => Number(a.quantity) > 0)
        .map((a) => ({
          ...a,
          quantity: Number(a.quantity) || 0,
          amount:
            finalTotals.totalQty > 0
              ? Math.round(((Number(a.quantity) || 0) / finalTotals.totalQty) * finalTotals.totalAmount * 100) / 100
              : 0,
        }));
    }

    const completedQty = finalAllocations.reduce((s, a) => s + a.quantity, 0);
    const derivedStatus =
      completedQty >= finalTotals.totalQty - 1e-6 && finalTotals.totalQty > 0
        ? "completed"
        : completedQty > 0
        ? "partial"
        : "pending";

    setSaving(true);
    try {
      await onSaveOrder(
        {
          orderType,
          orderNumber: orderNumber.trim(),
          orderDate: orderDate || formatLocalISO(new Date()),
          expectedDeliveryDate: expectedDeliveryDate || undefined,
          partyName: partyName.trim(),
          partyGstin: partyGstin.trim().toUpperCase() || undefined,
          primaryFirmId: primaryFirm?.id,
          primaryFirmName: primaryFirm?.name || "Multi-Firm",
          items: cleanItems,
          allocations: finalAllocations,
          subtotal: finalTotals.subtotal,
          taxAmount: finalTotals.taxAmount,
          totalAmount: finalTotals.totalAmount,
          status: derivedStatus,
          paymentTerms: paymentTerms.trim() || undefined,
          paymentStatus,
          attachmentName,
          attachmentMimeType,
          attachmentData,
          notes: notes.trim() || undefined,
        },
        editingOrder?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const splitAllocatedQty = splitAllocations.reduce((s, a) => s + (Number(a.quantity) || 0), 0);
  const splitRemainingQty = Math.max(0, Math.round((totals.totalQty - splitAllocatedQty) * 1000) / 1000);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden animate-fade-in max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingOrder ? `Edit Order · ${editingOrder.orderNumber}` : "New Purchase / Sales Order"}
              </h3>
              <p className="text-xs text-slate-500">
                Upload a PDF/Image for instant AI extraction, or enter all details manually below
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Document Upload + AI Extraction Zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleFileUpload(f);
            }}
            className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 flex flex-col sm:flex-row items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
                {extracting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Sparkles className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {extracting
                    ? "Reading uploaded PO / SO document with AI..."
                    : attachmentName
                    ? `Uploaded: ${attachmentName}`
                    : "Upload Purchase or Sales Order (PDF / Image)"}
                </div>
                <p className="text-[11px] text-slate-500">
                  Auto-fills order number, party, GSTIN, items, rates &amp; totals — you can still edit any field
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) handleFileUpload(f);
                }}
              />
              <button
                type="button"
                disabled={extracting || !canEdit}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{attachmentName ? "Replace File" : "Upload PDF / Image"}</span>
              </button>
            </div>
          </div>

          {extractStatus && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{extractStatus}</span>
            </div>
          )}

          {extractError && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{extractError}</span>
            </div>
          )}

          {formError && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 text-xs text-rose-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Core Order Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Order Type *</label>
              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setOrderType("purchase")}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    orderType === "purchase"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Purchase (PO)
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("sales")}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    orderType === "sales"
                      ? "bg-white text-emerald-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sales (SO)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {orderType === "purchase" ? "PO Number *" : "SO Number *"}
              </label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. PO/26-27/105"
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Order Date *</label>
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Expected Delivery
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono text-slate-900"
              />
            </div>
          </div>

          {/* Party & Firm */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {orderType === "purchase" ? "Supplier / Vendor Party *" : "Customer / Buyer Party *"}
              </label>
              <input
                type="text"
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder={orderType === "purchase" ? "e.g. Apex Steel & Alloys" : "e.g. Mahalaxmi Agro"}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-900 font-semibold"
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
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono uppercase text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Primary Order Firm
              </label>
              <select
                value={primaryFirmId}
                onChange={(e) => setPrimaryFirmId(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 font-semibold text-slate-900"
              >
                {firms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Order Items &amp; Pricing
              </span>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, makeBlankItem()])}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                    <th className="py-2 px-2.5 min-w-[180px]">Item Description *</th>
                    <th className="py-2 px-2 w-24">HSN</th>
                    <th className="py-2 px-2 w-24">Qty *</th>
                    <th className="py-2 px-2 w-24">Unit</th>
                    <th className="py-2 px-2 w-28">Rate (₹)</th>
                    <th className="py-2 px-2 w-20">GST %</th>
                    <th className="py-2 px-2.5 text-right w-28">Line Total</th>
                    <th className="py-2 px-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-1.5">
                        <input
                          type="text"
                          required
                          value={item.itemName}
                          onChange={(e) => updateItem(item.id, "itemName", e.target.value)}
                          placeholder="e.g. CRCA Sheet Coils"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={item.hsnCode || ""}
                          onChange={(e) => updateItem(item.id, "hsnCode", e.target.value)}
                          placeholder="7209"
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono text-slate-900"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0.001"
                          required
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, "quantity", parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono font-bold text-slate-900"
                        />
                      </td>
                      <td className="p-1.5">
                        <select
                          value={item.unit}
                          onChange={(e) => updateItem(item.id, "unit", e.target.value)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono text-slate-900"
                        >
                          {ORDER_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={item.rate}
                          onChange={(e) => updateItem(item.id, "rate", parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono text-slate-900"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          max="100"
                          value={item.taxPercent ?? 18}
                          onChange={(e) => updateItem(item.id, "taxPercent", parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono text-slate-900"
                        />
                      </td>
                      <td className="p-2 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatINR((Number(item.quantity) || 0) * (Number(item.rate) || 0))}
                      </td>
                      <td className="p-1 text-center">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap justify-end gap-5 text-xs font-mono text-slate-600 px-1">
              <span>
                Total Qty: <strong className="text-slate-900">{formatQty(totals.totalQty)} {totals.primaryUnit}</strong>
              </span>
              <span>
                Subtotal: <strong className="text-slate-900">{formatINR(totals.subtotal, 2)}</strong>
              </span>
              <span>
                GST: <strong className="text-slate-900">{formatINR(totals.taxAmount, 2)}</strong>
              </span>
              <span>
                Grand Total: <strong className="text-indigo-700 font-bold">{formatINR(totals.totalAmount, 2)}</strong>
              </span>
            </div>
          </div>

          {/* Multi-Firm Fulfillment / Completion Selector */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-bold text-slate-900">
                  Which Firm(s) Are Completing This Order?
                </span>
              </div>

              <div className="grid grid-cols-3 bg-slate-200/80 p-0.5 rounded-xl text-[11px] font-semibold gap-0.5">
                {[
                  { id: "pending" as const, label: "Pending Later" },
                  { id: "single" as const, label: "1 Firm (100%)" },
                  { id: "split" as const, label: "Split Across Firms" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setFulfillmentMode(m.id);
                      if (m.id === "split" && splitAllocations.length === 0 && firms[0]) {
                        setSplitAllocations([
                          {
                            id: `alloc-${Date.now()}-1`,
                            firmId: primaryFirmId || firms[0].id,
                            firmName: (firms.find((f) => f.id === primaryFirmId) || firms[0]).name,
                            quantity: totals.totalQty,
                            completedDate: formatLocalISO(new Date()),
                          },
                        ]);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                      fulfillmentMode === m.id
                        ? "bg-white text-slate-950 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {fulfillmentMode === "pending" && (
              <p className="text-[11px] text-slate-500">
                Order stays <strong>Pending</strong>. You can assign or split completion across your firms anytime using the <strong>Complete / Split</strong> button in the Orders table.
              </p>
            )}

            {fulfillmentMode === "single" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Completed By Firm *
                  </label>
                  <select
                    value={singleFirmId}
                    onChange={(e) => setSingleFirmId(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-semibold"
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
                    Invoice / Bill No.
                  </label>
                  <input
                    type="text"
                    value={singleInvoiceNo}
                    onChange={(e) => setSingleInvoiceNo(e.target.value)}
                    placeholder="e.g. INV-884"
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Completion Date
                  </label>
                  <input
                    type="date"
                    value={singleCompletedDate}
                    onChange={(e) => setSingleCompletedDate(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono"
                  />
                </div>
              </div>
            )}

            {fulfillmentMode === "split" && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-slate-600">
                    Allocated:{" "}
                    <strong className="text-slate-900">
                      {formatQty(splitAllocatedQty)} / {formatQty(totals.totalQty)} {totals.primaryUnit}
                    </strong>{" "}
                    &middot; Remaining:{" "}
                    <strong className={splitRemainingQty > 0 ? "text-amber-700" : "text-emerald-700"}>
                      {formatQty(splitRemainingQty)} {totals.primaryUnit}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={addSplitRow}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Another Firm
                  </button>
                </div>

                {splitAllocations.map((alloc) => (
                  <div key={alloc.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                    <div className="sm:col-span-4">
                      <select
                        value={alloc.firmId}
                        onChange={(e) => updateSplitRow(alloc.id, "firmId", e.target.value)}
                        className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-900"
                      >
                        {firms.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={alloc.quantity}
                        onChange={(e) => updateSplitRow(alloc.id, "quantity", parseFloat(e.target.value) || 0)}
                        placeholder="Qty"
                        className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={alloc.invoiceNumber || ""}
                        onChange={(e) => updateSplitRow(alloc.id, "invoiceNumber", e.target.value)}
                        placeholder="Bill / Challan #"
                        className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="date"
                        value={alloc.completedDate}
                        onChange={(e) => updateSplitRow(alloc.id, "completedDate", e.target.value)}
                        className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => setSplitAllocations((prev) => prev.filter((x) => x.id !== alloc.id))}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Payment Terms</label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="e.g. 30 Days Credit / Advance"
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900"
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
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Remarks / Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery instructions or notes..."
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900"
              />
            </div>
          </div>

          {/* Footer Submit */}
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
                {saving ? "Saving..." : editingOrder ? "Update Order" : "Save Order"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
