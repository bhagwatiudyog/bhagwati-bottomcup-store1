import { FileText, Printer, X, Download, Building2, MessageCircle } from "lucide-react";
import { OrderFirm, TradeOrder } from "./types";
import { computeOrderProgress, formatINR, formatQty, getFirmColorClasses } from "./utils";

interface OrderDetailModalProps {
  order: TradeOrder | null;
  firms: OrderFirm[];
  onClose: () => void;
  onShareWhatsApp?: (order: TradeOrder) => void;
}

export default function OrderDetailModal({ order, firms, onClose, onShareWhatsApp }: OrderDetailModalProps) {
  if (!order) return null;
  const progress = computeOrderProgress(order);
  const isImageAttachment =
    order.attachmentData && order.attachmentMimeType?.startsWith("image/");
  const isPdfAttachment =
    order.attachmentData && order.attachmentMimeType === "application/pdf";

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden animate-fade-in max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    order.orderType === "purchase"
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  {order.orderType === "purchase" ? "Purchase Order" : "Sales Order"}
                </span>
                <h3 className="text-sm font-bold text-slate-900 font-mono">{order.orderNumber}</h3>
              </div>
              <p className="text-xs text-slate-500">
                Party: <strong className="text-slate-800">{order.partyName}</strong>
                {order.partyGstin ? ` · GSTIN ${order.partyGstin}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onShareWhatsApp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onShareWhatsApp(order);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto flex-1 text-xs">
          {/* Metadata grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Primary Firm</span>
              <span className="font-bold text-slate-900">{order.primaryFirmName}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Order Date</span>
              <span className="font-mono font-semibold text-slate-800">{order.orderDate}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Expected Delivery</span>
              <span className="font-mono font-semibold text-slate-800">
                {order.expectedDeliveryDate || "—"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Payment</span>
              <span className="font-semibold text-slate-800 capitalize">
                {order.paymentStatus}
                {order.paymentTerms ? ` · ${order.paymentTerms}` : ""}
              </span>
            </div>
          </div>

          {/* Line Items */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-2.5">HSN</th>
                  <th className="py-2.5 px-2.5 text-right">Qty</th>
                  <th className="py-2.5 px-2.5 text-right">Rate</th>
                  <th className="py-2.5 px-2.5 text-right">GST %</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{item.itemName}</td>
                    <td className="py-2.5 px-2.5 font-mono text-slate-500">{item.hsnCode || "—"}</td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-semibold">
                      {formatQty(item.quantity)} {item.unit}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono">{formatINR(item.rate, 2)}</td>
                    <td className="py-2.5 px-2.5 text-right font-mono">{item.taxPercent ?? 0}%</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatINR((Number(item.quantity) || 0) * (Number(item.rate) || 0), 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 flex flex-wrap justify-end gap-6 font-mono text-xs">
              <span>
                Subtotal: <strong className="text-slate-900">{formatINR(order.subtotal, 2)}</strong>
              </span>
              <span>
                GST: <strong className="text-slate-900">{formatINR(order.taxAmount, 2)}</strong>
              </span>
              <span>
                Grand Total:{" "}
                <strong className="text-indigo-700 text-sm">{formatINR(order.totalAmount, 2)}</strong>
              </span>
            </div>
          </div>

          {/* Multi-Firm Fulfillment Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                Multi-Firm Completion Breakdown ({progress.percent.toFixed(0)}%)
              </span>
              <span className="font-mono text-slate-600">
                {formatQty(progress.completedQty)} / {formatQty(progress.orderedQty)} {progress.unit}
              </span>
            </div>
            {order.allocations.length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500">
                Pending — no firm completion recorded yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {order.allocations.map((alloc) => {
                  const f = firms.find((x) => x.id === alloc.firmId || x.name === alloc.firmName);
                  const cls = getFirmColorClasses(f?.color);
                  return (
                    <div
                      key={alloc.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold border ${cls.pill}`}>
                          {alloc.firmName}
                        </span>
                        <div className="text-[11px] font-mono text-slate-500 mt-1">
                          {alloc.completedDate}
                          {alloc.invoiceNumber ? ` · Bill ${alloc.invoiceNumber}` : ""}
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold text-slate-900">
                        {formatQty(alloc.quantity)} {progress.unit}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {order.notes && (
            <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 text-slate-700">
              <strong className="text-amber-900">Notes:</strong> {order.notes}
            </div>
          )}

          {/* Attached PO / SO Preview */}
          {order.attachmentName && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">
                  Uploaded Document: <span className="font-mono">{order.attachmentName}</span>
                </span>
                {order.attachmentData && (
                  <a
                    href={order.attachmentData}
                    download={order.attachmentName}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                  >
                    <Download className="w-3 h-3" /> Download
                  </a>
                )}
              </div>
              {isImageAttachment && (
                <img
                  src={order.attachmentData}
                  alt={order.attachmentName}
                  className="max-h-72 rounded-xl border border-slate-200 object-contain bg-slate-50 mx-auto"
                />
              )}
              {isPdfAttachment && (
                <iframe
                  src={order.attachmentData}
                  title={order.attachmentName}
                  className="w-full h-72 rounded-xl border border-slate-200"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
