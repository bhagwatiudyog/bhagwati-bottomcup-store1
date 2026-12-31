import { OrderType, TradeOrder } from "./types";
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

/**
 * Renders a crisp multi-row PNG summary image listing ALL pending Purchase Orders
 * or ALL pending Sales Orders so it can be shared cleanly in a WhatsApp group.
 */
export async function generatePendingOrdersSummaryImage(
  orders: TradeOrder[],
  orderType: OrderType
): Promise<{
  blob: Blob;
  dataUrl: string;
  fileName: string;
  pendingCount: number;
}> {
  const isPO = orderType === "purchase";

  const rows = orders
    .filter((o) => o.orderType === orderType && o.status !== "cancelled")
    .map((o) => {
      const prog = computeOrderProgress(o);
      const item = o.items[0];
      return {
        order: o,
        prog,
        product: item?.itemName || "Order Item",
        rate: Number(item?.rate) || 0,
      };
    })
    .filter((r) => r.prog.remainingQty > 0)
    .sort((a, b) => {
      // Earliest last date or order date first so urgent pending orders appear at top
      const aDate = a.order.expectedDeliveryDate || a.order.orderDate || "";
      const bDate = b.order.expectedDeliveryDate || b.order.orderDate || "";
      return aDate.localeCompare(bDate);
    });

  // Group total pending quantity by unit
  const byUnit = new Map<string, number>();
  for (const r of rows) {
    const u = r.prog.unit || "MT";
    byUnit.set(u, (byUnit.get(u) || 0) + r.prog.remainingQty);
  }
  const totalPendingText =
    byUnit.size === 0
      ? "0"
      : Array.from(byUnit.entries())
          .map(([u, qty]) => `${formatQty(Math.round(qty * 1000) / 1000)} ${u}`)
          .join(" + ");

  const width = 1040;
  const rowH = 74;
  const headerH = 112;
  const tableHeaderH = rows.length > 0 ? 46 : 0;
  const bodyPadTop = 20;
  const bodyPadBottom = 20;
  const emptyBoxH = 160;
  const footerH = 58;
  const cardTop = 24;
  const bodyContentH = rows.length > 0 ? tableHeaderH + rows.length * rowH : emptyBoxH;
  const cardH = headerH + bodyPadTop + bodyContentH + bodyPadBottom + footerH;
  const height = cardTop * 2 + cardH;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is not available.");
  }

  // Background
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(0, 0, width, height);

  // Outer Card
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 24, cardTop, width - 48, cardH, 22);
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Banner Header
  ctx.fillStyle = isPO ? "#4338CA" : "#047857";
  roundRectTop(ctx, 24, cardTop, width - 48, headerH, 22);
  ctx.fill();

  const todayStr = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    isPO ? "PENDING PURCHASE ORDERS" : "PENDING SALES ORDERS",
    54,
    cardTop + 48
  );

  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `As of ${todayStr}   •   ${rows.length} Pending ${
      rows.length === 1 ? "Order" : "Orders"
    }`,
    54,
    cardTop + 82
  );

  // Right Total Pending Pill
  const badgeText = `TOTAL PENDING: ${totalPendingText}`;
  ctx.font = "bold 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  const badgeW = Math.min(360, ctx.measureText(badgeText).width + 36);
  const badgeX = width - 54 - badgeW;
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  roundRect(ctx, badgeX, cardTop + 34, badgeW, 44, 14);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(truncateText(ctx, badgeText, badgeW - 24), badgeX + 18, cardTop + 62);

  let cursorY = cardTop + headerH + bodyPadTop;

  if (rows.length === 0) {
    ctx.fillStyle = "#F8FAFC";
    roundRect(ctx, 54, cursorY, width - 108, emptyBoxH, 16);
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      isPO ? "All Purchase Orders Fulfilled!" : "All Sales Orders Fulfilled!",
      84,
      cursorY + 72
    );
    ctx.fillStyle = "#64748B";
    ctx.font = "500 16px system-ui, -apple-system, sans-serif";
    ctx.fillText("There are currently 0 pending quantities to show.", 84, cursorY + 106);
  } else {
    // Table Header Bar
    ctx.fillStyle = "#F8FAFC";
    roundRect(ctx, 48, cursorY, width - 96, tableHeaderH, 10);
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
    const colY = cursorY + 28;
    ctx.fillText("#", 64, colY);
    ctx.fillText("PARTY NAME", 104, colY);
    ctx.fillText("PRODUCT & RATE", 384, colY);
    ctx.fillText("ORDERED", 674, colY);
    ctx.fillText("FULFILLED", 778, colY);
    ctx.fillText("PENDING", 884, colY);

    cursorY += tableHeaderH;

    rows.forEach((r, idx) => {
      const y = cursorY + idx * rowH;
      const unit = r.prog.unit || "MT";

      if (idx % 2 === 1) {
        ctx.fillStyle = "#FAFAFA";
        ctx.fillRect(48, y, width - 96, rowH);
      }

      // Row divider
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(48, y + rowH);
      ctx.lineTo(width - 48, y + rowH);
      ctx.stroke();

      // Index
      ctx.fillStyle = "#64748B";
      ctx.font = "bold 15px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(String(idx + 1), 64, y + 34);

      // Party Name + Sub-info (Order date / Last Date)
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
      ctx.fillText(truncateText(ctx, r.order.partyName, 265), 104, y + 32);

      const subPartyParts = [r.order.orderDate];
      if (r.order.expectedDeliveryDate) {
        subPartyParts.push(`Last: ${r.order.expectedDeliveryDate}`);
      }
      ctx.fillStyle = r.order.expectedDeliveryDate ? "#B45309" : "#64748B";
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(truncateText(ctx, subPartyParts.join("  •  "), 265), 104, y + 54);

      // Product + Rate / Comment
      ctx.fillStyle = "#1E293B";
      ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
      ctx.fillText(truncateText(ctx, r.product, 275), 384, y + 32);

      const subProdParts: string[] = [];
      if (r.rate > 0) subProdParts.push(`Rate: ${formatINR(r.rate)}/${unit}`);
      if (r.order.notes?.trim()) subProdParts.push(r.order.notes.trim());
      ctx.fillStyle = "#64748B";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        truncateText(ctx, subProdParts.join("  •  ") || r.order.orderNumber, 275),
        384,
        y + 54
      );

      // Ordered
      ctx.fillStyle = "#334155";
      ctx.font = "bold 16px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(truncateText(ctx, `${formatQty(r.prog.orderedQty)} ${unit}`, 96), 674, y + 40);

      // Fulfilled
      ctx.fillStyle = "#047857";
      ctx.font = "bold 16px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(truncateText(ctx, `${formatQty(r.prog.completedQty)} ${unit}`, 96), 778, y + 40);

      // Pending Highlight Pill
      ctx.fillStyle = "#FEF3C7";
      roundRect(ctx, 878, y + 18, 96, 36, 10);
      ctx.fill();
      ctx.strokeStyle = "#FDE68A";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#92400E";
      ctx.font = "bold 16px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(
        truncateText(ctx, `${formatQty(r.prog.remainingQty)} ${unit}`, 82),
        886,
        y + 41
      );
    });
  }

  // Footer
  const footerY = cardTop + cardH - footerH;
  ctx.fillStyle = "#F8FAFC";
  roundRectBottom(ctx, 24, footerY, width - 48, footerH, 22);
  ctx.fill();

  ctx.fillStyle = "#475569";
  ctx.font = "600 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("Bhagwati Udyog  •  Team Pending Orders Summary", 54, footerY + 35);

  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 14px ui-monospace, SFMono-Regular, Menlo, monospace";
  const rightFooter = `Pending Total: ${totalPendingText}`;
  const rfW = ctx.measureText(rightFooter).width;
  ctx.fillText(rightFooter, width - 54 - rfW, footerY + 35);

  const dataUrl = canvas.toDataURL("image/png");
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Could not create PNG blob"));
    }, "image/png");
  });

  const now = new Date();
  const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];
  return {
    blob,
    dataUrl,
    fileName: `pending_${orderType}_orders_${localToday}.png`,
    pendingCount: rows.length,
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
