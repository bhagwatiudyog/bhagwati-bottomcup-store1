import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Copy, Check, Download, Share2, X } from "lucide-react";
import { TradeOrder } from "./types";
import { generateOrderImage } from "./orderImage";

interface OrderImageShareModalProps {
  order: TradeOrder | null;
  onClose: () => void;
  onNotify?: (message: string, type?: "success" | "info" | "warning" | "error") => void;
}

export default function OrderImageShareModal({
  order,
  onClose,
  onNotify,
}: OrderImageShareModalProps) {
  const [imageUrl, setImageUrl] = useState<string>("");
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string>("order_slip.png");
  const [copied, setCopied] = useState(false);
  const [canNativeShareFile, setCanNativeShareFile] = useState(false);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    if (!order) return;
    let active = true;
    setCopied(false);

    generateOrderImage(order)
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
          setCanNativeShareFile(Boolean(navAny.share && navAny.canShare && navAny.canShare({ files: [file] })));
        } catch {
          setCanNativeShareFile(false);
        }
      })
      .catch((err) => {
        console.error("Failed to generate order image:", err);
        onNotifyRef.current?.("Could not generate order image.", "error");
      });

    return () => {
      active = false;
    };
  }, [order]);

  if (!order) return null;

  const handleCopyImage = async () => {
    if (!imageBlob) return;
    try {
      const ClipboardItemCtor = window.ClipboardItem;
      if (!ClipboardItemCtor || !navigator.clipboard?.write) {
        throw new Error("Clipboard image write unavailable");
      }
      await navigator.clipboard.write([new ClipboardItemCtor({ "image/png": imageBlob })]);
      setCopied(true);
      onNotify?.("Order image copied! Paste (Ctrl+V) directly into WhatsApp.", "success");
      setTimeout(() => setCopied(false), 3000);
    } catch {
      handleDownload();
      onNotify?.("Downloaded PNG image so you can attach it in WhatsApp.", "info");
    }
  };

  const handleNativeShare = async () => {
    if (!imageBlob) return;
    try {
      const file = new File([imageBlob], fileName, { type: "image/png" });
      await navigator.share({
        files: [file],
        title: `${order.orderType === "purchase" ? "Purchase" : "Sales"} Order - ${order.partyName}`,
      });
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        handleDownload();
      }
    }
  };

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify?.(`Downloaded ${fileName}.`, "success");
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden animate-fade-in">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Share Order as Image
              </h3>
              <p className="text-xs text-slate-500">
                {order.partyName} &middot; Copy and paste directly into WhatsApp, or download the PNG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 bg-slate-50">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`Order slip for ${order.partyName}`}
              className="w-full rounded-xl border border-slate-200 shadow-sm bg-white"
            />
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Preparing order image...
            </div>
          )}
        </div>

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
                  <span>Image Copied! Paste in WhatsApp</span>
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
