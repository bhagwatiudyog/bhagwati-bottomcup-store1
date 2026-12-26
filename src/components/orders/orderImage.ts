import { TradeOrder } from "./types";
import { computeOrderProgress, formatINR, formatQty } from "./utils";

/**
 * Renders a crisp PNG order confirmation image using HTML5 Canvas.
 * Returns both a Blob (for Web Share / Clipboard) and a Data URL (for preview / download).
 */
export async function generateOrderImage(order: TradeOrder): Promise<{
  blob: Blob;
  dataUrl: string;
  fileName: string;
}> {
  const width = 960;
  const height = 580;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is not available.");
  }

  const isPO = order.orderType === "purchase";
  const prog = computeOrderProgress(order);
  const item = order.items[0];
  const productName = item?.itemName || "Order Item";
  const rate = Number(item?.rate) || 0;
  const unit = prog.unit || "MT";

  // Background
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, width, height);

  // Outer Card
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 28, 28, width - 56, height - 56, 24);
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Banner Strip
  ctx.fillStyle = isPO ? "#4338CA" : "#047857";
  roundRectTop(ctx, 28, 28, width - 56, 92, 24);
  ctx.fill();

  // Header Title
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 28px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(isPO ? "PURCHASE ORDER CONFIRMATION" : "SALES ORDER CONFIRMATION", 60, 74);

  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  const metaParts = [
    `Ref: ${order.orderNumber}`,
    `Date: ${order.orderDate}`,
    ...(order.expectedDeliveryDate ? [`Last Date: ${order.expectedDeliveryDate}`] : []),
  ];
  ctx.fillText(metaParts.join("   |   "), 60, 102);

  // Status Pill on right of banner
  const statusLabel =
    prog.derivedStatus === "completed"
      ? "COMPLETED"
      : prog.derivedStatus === "partial"
      ? "PARTIALLY DELIVERED"
      : "PENDING";
  ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
  const badgeW = ctx.measureText(statusLabel).width + 36;
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, width - 60 - badgeW, 56, badgeW, 36, 18);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(statusLabel, width - 60 - badgeW + 18, 80);

  // Party & Product Block
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 14px system-ui, -apple-system, sans-serif";
  ctx.fillText(isPO ? "SUPPLIER / PARTY" : "CUSTOMER / PARTY", 60, 162);

  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 30px system-ui, -apple-system, sans-serif";
  ctx.fillText(truncateText(ctx, order.partyName, width - 140), 60, 198);

  ctx.fillStyle = "#64748B";
  ctx.font = "bold 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("PRODUCT / MATERIAL", 60, 244);

  ctx.fillStyle = "#1E293B";
  ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(truncateText(ctx, productName, width - 140), 60, 276);

  // Divider
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(60, 304);
  ctx.lineTo(width - 60, 304);
  ctx.stroke();

  // 4 Big Stat Boxes: Ordered | Fulfilled | Pending | Rate & Total
  const boxY = 328;
  const boxH = 128;
  const gap = 16;
  const boxW = (width - 120 - gap * 3) / 4;

  const stats = [
    {
      label: "ORDERED QTY",
      val: `${formatQty(prog.orderedQty)} ${unit}`,
      sub: "Total ordered",
      bg: "#F8FAFC",
      border: "#CBD5E1",
      valColor: "#0F172A",
    },
    {
      label: "DELIVERED / FULFILLED",
      val: `${formatQty(prog.completedQty)} ${unit}`,
      sub: `${prog.percent.toFixed(0)}% Completed`,
      bg: "#ECFDF5",
      border: "#A7F3D0",
      valColor: "#047857",
    },
    {
      label: "PENDING QTY",
      val: `${formatQty(prog.remainingQty)} ${unit}`,
      sub: prog.remainingQty > 0 ? "Remaining to deliver" : "Fully delivered",
      bg: prog.remainingQty > 0 ? "#FFFBEB" : "#F0FDF4",
      border: prog.remainingQty > 0 ? "#FDE68A" : "#BBF7D0",
      valColor: prog.remainingQty > 0 ? "#B45309" : "#15803D",
    },
    {
      label: `RATE (PER ${unit.toUpperCase()})`,
      val: rate > 0 ? formatINR(rate) : "—",
      sub: rate > 0 ? `Per ${unit}` : "Rate not set",
      bg: "#EEF2FF",
      border: "#C7D2FE",
      valColor: "#3730A3",
    },
  ];

  stats.forEach((st, idx) => {
    const x = 60 + idx * (boxW + gap);
    ctx.fillStyle = st.bg;
    roundRect(ctx, x, boxY, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#64748B";
    ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(st.label, x + 16, boxY + 28);

    ctx.fillStyle = st.valColor;
    ctx.font = "bold 24px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(truncateText(ctx, st.val, boxW - 32), x + 16, boxY + 70);

    ctx.fillStyle = "#475569";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(truncateText(ctx, st.sub, boxW - 32), x + 16, boxY + 102);
  });

  // Footer Bar
  ctx.fillStyle = "#F1F5F9";
  roundRectBottom(ctx, 28, height - 86, width - 56, 58, 24);
  ctx.fill();

  ctx.fillStyle = "#475569";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  const footerText = order.notes?.trim()
    ? `Note: ${order.notes.trim()}`
    : isPO
    ? "Please confirm receipt of this Purchase Order."
    : "Thank you for your order. Dispatch schedule confirmed.";
  ctx.fillText(truncateText(ctx, footerText, width - 220), 60, height - 52);

  ctx.fillStyle = "#64748B";
  ctx.font = "600 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  const rightFooter = "Order Slip";
  const rfW = ctx.measureText(rightFooter).width;
  ctx.fillText(rightFooter, width - 60 - rfW, height - 52);

  const dataUrl = canvas.toDataURL("image/png");
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Could not create PNG blob"));
    }, "image/png");
  });

  const safeRef = (order.orderNumber || "order").replace(/[^a-zA-Z0-9_-]+/g, "_");
  return {
    blob,
    dataUrl,
    fileName: `${order.orderType}_${safeRef}.png`,
  };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const str = String(text || "");
  if (ctx.measureText(str).width <= maxWidth) return str;
  let out = str;
  while (out.length > 3 && ctx.measureText(out + "...").width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + "...";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roundRectTop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roundRectBottom(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.closePath();
}
