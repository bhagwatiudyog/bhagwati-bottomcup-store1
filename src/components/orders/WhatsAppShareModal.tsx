import { useState, useEffect } from "react";
import { MessageCircle, Copy, Check, ExternalLink, X, Phone } from "lucide-react";
import { TradeOrder } from "./types";
import { buildOrderWhatsAppMessage, buildWhatsAppShareUrl } from "./utils";

interface WhatsAppShareModalProps {
  order: TradeOrder | null;
  onClose: () => void;
  onCopied?: (msg: string) => void;
}

export default function WhatsAppShareModal({
  order,
  onClose,
  onCopied,
}: WhatsAppShareModalProps) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!order) return;
    setMessage(buildOrderWhatsAppMessage(order));
    setPhone("");
    setCopied(false);
  }, [order]);

  if (!order) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onCopied?.("WhatsApp confirmation message copied to clipboard.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy if clipboard blocked
      onCopied?.("Could not auto-copy. Select the text box and press Ctrl+C.");
    }
  };

  const handleOpenWhatsApp = () => {
    const url = buildWhatsAppShareUrl(message, phone);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-fade-in max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-200 flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Confirm Order on WhatsApp &middot; {order.orderNumber}
              </h3>
              <p className="text-xs text-slate-500">
                Share {order.orderType === "purchase" ? "PO" : "SO"} details with{" "}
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
          {/* Optional Party WhatsApp Number */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Party WhatsApp Number <span className="text-slate-400 font-normal">(optional — leave blank to pick contact in WhatsApp)</span>
            </label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210 or +91 98765 43210"
                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono text-slate-900"
              />
            </div>
          </div>

          {/* Editable Confirmation Message */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-slate-600">
                WhatsApp Confirmation Message
              </label>
              <button
                type="button"
                onClick={() => setMessage(buildOrderWhatsAppMessage(order))}
                className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Reset text
              </button>
            </div>
            <textarea
              rows={11}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono text-slate-800 leading-relaxed resize-y"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Text</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
