import {
  FirmColor,
  FirmFulfillmentAllocation,
  OrderFirm,
  OrderLineItem,
  OrderStatus,
  TradeBill,
  TradeOrder,
} from "./types";

export const ORDERS_STORAGE_KEY_FIRMS = "bu_order_firms_v1";
export const ORDERS_STORAGE_KEY_LIST = "bu_trade_orders_v1";
export const ORDERS_STORAGE_KEY_BILLS = "bu_trade_bills_v1";

export const ORDER_UNITS = [
  "MT",
  "Kg",
  "Pcs",
  "Boxes",
  "Rolls",
  "Sets",
  "Bundles",
  "Liters",
  "Packets",
];

export const DEFAULT_ORDER_FIRMS: OrderFirm[] = [
  {
    id: "firm-1",
    name: "Bhagwati Udyog",
    shortCode: "BU",
    color: "indigo",
    createdAt: "2026-10-01",
  },
  {
    id: "firm-2",
    name: "KK Fasteners",
    shortCode: "KKF",
    color: "emerald",
    createdAt: "2026-10-01",
  },
  {
    id: "firm-3",
    name: "Others",
    shortCode: "OTH",
    color: "amber",
    createdAt: "2026-10-01",
  },
];

export const INITIAL_SAMPLE_ORDERS: TradeOrder[] = [
  {
    id: "ord-1",
    orderType: "purchase",
    orderNumber: "PO/26-27/104",
    orderDate: "2026-12-18",
    expectedDeliveryDate: "2026-12-28",
    partyName: "Apex Steel & Alloys",
    partyGstin: "27AABCA1234F1Z5",
    primaryFirmId: "firm-1",
    primaryFirmName: "Bhagwati Udyog",
    items: [
      {
        id: "li-1",
        itemName: "CRCA Steel Sheet Coils (0.25mm)",
        hsnCode: "7209",
        quantity: 30,
        unit: "MT",
        rate: 66500,
        taxPercent: 18,
        lineTotal: 1995000,
      },
    ],
    allocations: [
      {
        id: "alloc-1",
        firmId: "firm-1",
        firmName: "Bhagwati Udyog",
        quantity: 18,
        amount: 1412460,
        completedDate: "2026-12-22",
        invoiceNumber: "INV-AX-881",
        billId: "bill-1",
        notes: "Batch 1 received at Press Floor",
      },
      {
        id: "alloc-2",
        firmId: "firm-2",
        firmName: "KK Fasteners",
        quantity: 7,
        amount: 549290,
        completedDate: "2026-12-24",
        invoiceNumber: "INV-AX-904",
        billId: "bill-2",
        notes: "Split fulfillment via KK Fasteners",
      },
    ],
    subtotal: 1995000,
    taxAmount: 359100,
    totalAmount: 2354100,
    status: "partial",
    paymentTerms: "30 Days Credit",
    paymentStatus: "partial",
    notes: "5 MT remaining to be completed by Others or Bhagwati Udyog.",
    createdAt: "2026-12-18T10:00:00Z",
  },
  {
    id: "ord-2",
    orderType: "sales",
    orderNumber: "SO/26-27/312",
    orderDate: "2026-12-20",
    expectedDeliveryDate: "2026-12-27",
    partyName: "Mahalaxmi Agro Foods",
    partyGstin: "27AAACM9811K1Z2",
    primaryFirmId: "firm-2",
    primaryFirmName: "KK Fasteners",
    items: [
      {
        id: "li-2",
        itemName: "Finished Bottom Cups (52mm Standard)",
        hsnCode: "7310",
        quantity: 12,
        unit: "MT",
        rate: 108000,
        taxPercent: 18,
        lineTotal: 1296000,
      },
    ],
    allocations: [
      {
        id: "alloc-3",
        firmId: "firm-2",
        firmName: "KK Fasteners",
        quantity: 12,
        amount: 1529280,
        completedDate: "2026-12-23",
        invoiceNumber: "KKF/26-27/519",
        billId: "bill-3",
        notes: "Dispatched full lot",
      },
    ],
    subtotal: 1296000,
    taxAmount: 233280,
    totalAmount: 1529280,
    status: "completed",
    paymentTerms: "Against Delivery",
    paymentStatus: "paid",
    notes: "Full sales dispatch completed.",
    createdAt: "2026-12-20T14:30:00Z",
  },
  {
    id: "ord-3",
    orderType: "purchase",
    orderNumber: "PO/26-27/109",
    orderDate: "2026-12-24",
    expectedDeliveryDate: "2026-12-30",
    partyName: "Vanguard Metals",
    primaryFirmId: "firm-3",
    primaryFirmName: "Others",
    items: [
      {
        id: "li-3",
        itemName: "Slit Tinplate Coils (Gauge 0.22mm)",
        hsnCode: "7210",
        quantity: 20,
        unit: "MT",
        rate: 69000,
        taxPercent: 18,
        lineTotal: 1380000,
      },
    ],
    allocations: [],
    subtotal: 1380000,
    taxAmount: 248400,
    totalAmount: 1628400,
    status: "pending",
    paymentTerms: "15 Days",
    paymentStatus: "unpaid",
    notes: "Awaiting inward allocation across sister firms.",
    createdAt: "2026-12-24T09:15:00Z",
  },
];

export const formatINR = (amount: number, decimals = 0): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};

export const formatQty = (val: number): string => {
  if (!Number.isFinite(val)) return "0";
  return Number.isInteger(val) ? val.toString() : Number(val.toFixed(3)).toString();
};

export function computeOrderTotals(items: OrderLineItem[]): {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  totalQty: number;
  primaryUnit: string;
} {
  let subtotal = 0;
  let taxAmount = 0;
  let totalQty = 0;
  const units = new Set<string>();

  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const taxPct = Number(item.taxPercent) || 0;
    const base = qty * rate;
    const tax = base * (taxPct / 100);
    subtotal += base;
    taxAmount += tax;
    totalQty += qty;
    if (item.unit?.trim()) units.add(item.unit.trim());
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    totalAmount: Math.round((subtotal + taxAmount) * 100) / 100,
    totalQty: Math.round(totalQty * 1000) / 1000,
    primaryUnit: units.size === 1 ? Array.from(units)[0] : units.size > 1 ? "Mixed" : "MT",
  };
}

export function computeOrderProgress(order: Pick<TradeOrder, "items" | "allocations" | "status">): {
  orderedQty: number;
  completedQty: number;
  remainingQty: number;
  percent: number;
  unit: string;
  derivedStatus: OrderStatus;
} {
  const orderedQty = order.items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  const completedQty = order.allocations.reduce((sum, a) => sum + (Number(a.quantity) || 0), 0);
  const remainingQty = Math.max(0, Math.round((orderedQty - completedQty) * 1000) / 1000);
  const percent =
    orderedQty > 0 ? Math.min(100, Math.round((completedQty / orderedQty) * 1000) / 10) : 0;

  const units = new Set(order.items.map((i) => i.unit?.trim()).filter(Boolean));
  const unit = units.size === 1 ? Array.from(units)[0] : units.size > 1 ? "Units" : "MT";

  let derivedStatus: OrderStatus = order.status;
  if (order.status !== "cancelled") {
    if (orderedQty > 0 && completedQty >= orderedQty - 1e-6) {
      derivedStatus = "completed";
    } else if (completedQty > 0) {
      derivedStatus = "partial";
    } else {
      derivedStatus = "pending";
    }
  }

  return {
    orderedQty: Math.round(orderedQty * 1000) / 1000,
    completedQty: Math.round(completedQty * 1000) / 1000,
    remainingQty,
    percent,
    unit,
    derivedStatus,
  };
}

export const FIRM_BADGE_CLASSES: Record<
  FirmColor,
  { pill: string; bar: string; dot: string; active: string }
> = {
  indigo: {
    pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
    bar: "bg-indigo-600",
    dot: "bg-indigo-500",
    active: "bg-indigo-600 text-white border-indigo-600",
  },
  emerald: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    bar: "bg-emerald-600",
    dot: "bg-emerald-500",
    active: "bg-emerald-600 text-white border-emerald-600",
  },
  amber: {
    pill: "bg-amber-50 text-amber-800 border-amber-200",
    bar: "bg-amber-500",
    dot: "bg-amber-500",
    active: "bg-amber-500 text-slate-950 border-amber-500",
  },
  blue: {
    pill: "bg-blue-50 text-blue-700 border-blue-200",
    bar: "bg-blue-600",
    dot: "bg-blue-500",
    active: "bg-blue-600 text-white border-blue-600",
  },
  rose: {
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    bar: "bg-rose-600",
    dot: "bg-rose-500",
    active: "bg-rose-600 text-white border-rose-600",
  },
};

export function getFirmColorClasses(color?: string) {
  if (color && color in FIRM_BADGE_CLASSES) {
    return FIRM_BADGE_CLASSES[color as FirmColor];
  }
  return FIRM_BADGE_CLASSES.indigo;
}

export function buildOrderWhatsAppMessage(order: TradeOrder): string {
  const isPO = order.orderType === "purchase";
  const progress = computeOrderProgress(order);
  const lines: string[] = [
    isPO ? `*PURCHASE ORDER CONFIRMATION*` : `*SALES ORDER CONFIRMATION*`,
    `Order No: *${order.orderNumber}*`,
    `Date: ${order.orderDate}${order.expectedDeliveryDate ? ` | Expected Delivery: ${order.expectedDeliveryDate}` : ""}`,
    `Party: *${order.partyName}*${order.partyGstin ? ` (GSTIN: ${order.partyGstin})` : ""}`,
    `Firm: *${order.primaryFirmName}*`,
    ``,
    `*Order Items:*`,
  ];

  order.items.forEach((it, idx) => {
    const lineAmt = (Number(it.quantity) || 0) * (Number(it.rate) || 0);
    const ratePart = Number(it.rate) > 0 ? ` @ ${formatINR(it.rate)}/${it.unit}` : "";
    const gstPart = Number(it.taxPercent) > 0 ? ` (+${it.taxPercent}% GST)` : "";
    lines.push(
      `${idx + 1}. ${it.itemName} — *${formatQty(it.quantity)} ${it.unit}*${ratePart}${gstPart}${
        lineAmt > 0 ? ` = ${formatINR(lineAmt)}` : ""
      }`
    );
  });

  if (order.totalAmount > 0) {
    lines.push(
      ``,
      `Subtotal: ${formatINR(order.subtotal)} | GST: ${formatINR(order.taxAmount)}`,
      `*Grand Total: ${formatINR(order.totalAmount)}*`
    );
  }

  if (order.allocations.length > 0) {
    lines.push(``, `*Firm-wise Fulfillment (${progress.percent.toFixed(0)}%):*`);
    order.allocations.forEach((a) => {
      lines.push(
        `• ${a.firmName}: ${formatQty(a.quantity)} ${progress.unit} (${a.completedDate}${
          a.invoiceNumber ? `, Bill ${a.invoiceNumber}` : ""
        })`
      );
    });
    if (progress.remainingQty > 0) {
      lines.push(`Remaining: ${formatQty(progress.remainingQty)} ${progress.unit}`);
    }
  }

  if (order.paymentTerms) {
    lines.push(``, `Payment Terms: ${order.paymentTerms}`);
  }
  if (order.notes) {
    lines.push(`Notes: ${order.notes}`);
  }

  lines.push(
    ``,
    isPO
      ? `Kindly confirm this Purchase Order and share the dispatch schedule.`
      : `Thank you for your business! Your Sales Order is confirmed.`
  );

  return lines.join("\n");
}

export function buildWhatsAppShareUrl(message: string, phone?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  const normalizedPhone =
    digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : "";
  const encoded = encodeURIComponent(message);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export const INITIAL_SAMPLE_BILLS: TradeBill[] = [
  {
    id: "bill-1",
    billType: "purchase",
    billNumber: "INV-AX-881",
    billDate: "2026-12-22",
    linkedOrderId: "ord-1",
    linkedOrderNumber: "PO/26-27/104",
    firmId: "firm-1",
    firmName: "Bhagwati Udyog",
    partyName: "Apex Steel & Alloys",
    partyGstin: "27AABCA1234F1Z5",
    quantity: 18,
    unit: "MT",
    subtotal: 1197000,
    taxAmount: 215460,
    totalAmount: 1412460,
    paymentStatus: "paid",
    notes: "Linked to PO/26-27/104 — Batch 1 received at Press Floor",
    createdAt: "2026-12-22T12:00:00Z",
  },
  {
    id: "bill-2",
    billType: "purchase",
    billNumber: "INV-AX-904",
    billDate: "2026-12-24",
    linkedOrderId: "ord-1",
    linkedOrderNumber: "PO/26-27/104",
    firmId: "firm-2",
    firmName: "KK Fasteners",
    partyName: "Apex Steel & Alloys",
    partyGstin: "27AABCA1234F1Z5",
    quantity: 7,
    unit: "MT",
    subtotal: 465500,
    taxAmount: 83790,
    totalAmount: 549290,
    paymentStatus: "unpaid",
    notes: "Linked to PO/26-27/104 — Split bill via KK Fasteners",
    createdAt: "2026-12-24T15:00:00Z",
  },
  {
    id: "bill-3",
    billType: "sales",
    billNumber: "KKF/26-27/519",
    billDate: "2026-12-23",
    linkedOrderId: "ord-2",
    linkedOrderNumber: "SO/26-27/312",
    firmId: "firm-2",
    firmName: "KK Fasteners",
    partyName: "Mahalaxmi Agro Foods",
    partyGstin: "27AAACM9811K1Z2",
    quantity: 12,
    unit: "MT",
    subtotal: 1296000,
    taxAmount: 233280,
    totalAmount: 1529280,
    paymentStatus: "paid",
    notes: "Full sales dispatch bill against SO/26-27/312",
    createdAt: "2026-12-23T16:30:00Z",
  },
];
