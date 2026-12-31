import { useEffect, useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Copy, Check, Download, Share2, X } from "lucide-react";
import { OrderType, TradeOrder } from "./types";
import { computeOrderProgress } from "./utils";
import { generatePendingOrdersSummaryImage } from "./orderImage";

interface PendingSummaryImageModalProps {
  isOpen: boolean;
  initialType: OrderType;
  orders: TradeOrder[];
  onClose: () => void;
  onNotify?: (message: string, type?: "success" | "info" | "warning" | "error") => void;
}

export default function PendingSummaryImageModal({
  isOpen,
  initialType,
  orders,
  onClose,
  onNotify,
}: PendingSummaryImageModalProps) {
  const [activeType, setActiveType] = useState<OrderType>(initialType);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string>("pending_orders.png");
  const [copied, setCopied] = useState(false);
  const [canNativeShareFile, setCanNativeShareFile] = useState(false);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setActiveType(initialType);
    }
  }, [isOpen, initialType]);

  const { pendingPurchaseCount, pendingSalesCount } = useMemo(() => {
    let po = 0;
    let so = 0;
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      if (computeOrderProgress(o).remainingQty > 0) {
        if (o.orderType === "purchase") po++;
        else so++;
      }
    }
    return { pendingPurchaseCount: po, pendingSalesCount: so };
  }, [orders]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setCopied(false);
    setImageUrl("");
    setImageBlob(null);

    generatePendingOrdersSummaryImage(orders, activeType)
      .then(({ blob, dataUrl, fileName: fName }) => {
        if (!active) return;
        setImageUrl(dataUrl);
        setImageBlob(blob);
        setFileName(fName);

        try {
          const file = new File([blob], fName, { type: "image/png" });
          const navAny = navigator as Navigator & {
            canShare?: (data?: ShareData) => boolean;
          };
          setCanNativeShareFile(
            Boolean(navAny.share && navAny.canShare && navAny.canShare({ files: [file] }))
          );
        } catch {
          setCanNativeShareFile(false);
        }
      })
      .catch((err) => {
        console.error("Failed to generate pending orders summary image:", err);
        onNotifyRef.current?.("Could not generate summary image.", "error");
      });

    return () => {
      active = false;
    };
  }, [isOpen, orders, activeType]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotifyRef.current?.(`Downloaded ${fileName}.`, "success");
  };

  const handleCopyImage = async () => {
    if (!imageBlob) return;
    try {
      const ClipboardItemCtor = window.ClipboardItem;
      if (!ClipboardItemCtor || !navigator.clipboard?.write) {
        throw new Error("Clipboard image write unavailable");
      }
      await navigator.clipboard.write([new ClipboardItemCtor({ "image/png": imageBlob })]);
      setCopied(true);
      onNotifyRef.current?.(
        `Pending ${activeType === "purchase" ? "Purchase" : "Sales"} Orders image copied! Paste in WhatsApp group.`,
        "success"
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 3000);
    } catch {
      handleDownload();
      onNotifyRef.current?.("Downloaded PNG image so you can share it in WhatsApp.", "info");
    }
  };

  const handleNativeShare = async () => {
    if (!imageBlob) return;
    try {
      const file = new File([imageBlob], fileName, { type: "image/png" });
      await navigator.share({
        files: [file],
        title:
          activeType === "purchase"
            ? "Pending Purchase Orders Summary"
            : "Pending Sales Orders Summary",
      });
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        handleDownload();
      }
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden animate-fade-in flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Share Pending Orders with Team (Image)
              </h3>
              <p className="text-xs text-slate-500">
                Switch tabs below to share all Pending Purchase Orders or all Pending Sales Orders separately
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Switcher between Pending POs Image & Pending SOs Image */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveType("purchase")}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              activeType === "purchase"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
            }`}
          >
            Pending Purchase Orders ({pendingPurchaseCount})
          </button>

          <button
            type="button"
            onClick={() => setActiveType("sales")}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              activeType === "sales"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
            }`}
          >
            Pending Sales Orders ({pendingSalesCount})
          </button>
        </div>

        {/* Image Preview */}
        <div className="p-5 bg-slate-100 overflow-y-auto flex-1">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={
                activeType === "purchase"
                  ? "Pending Purchase Orders summary image"
                  : "Pending Sales Orders summary image"
              }
              className="w-full rounded-xl border border-slate-200 shadow-sm bg-white"
            />
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Generating summary image...
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
          >
            Close
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!imageUrl}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Image</span>
            </button>

            <button
              type="button"
              onClick={handleCopyImage}
              disabled={!imageBlob}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied! Paste in WhatsApp</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Image for WhatsApp</span>
                </>
              )}
            </button>

            {canNativeShareFile && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
