import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User as FirebaseUser } from "firebase/auth";
import {
  Plus,
  Search,
  Truck,
  Image as ImageIcon,
  Pencil,
  Trash2,
  CheckCircle2,
  Cloud,
  Database,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  History,
} from "lucide-react";
import {
  TradeOrder,
  OrderType,
  FirmFulfillmentAllocation,
} from "./orders/types";
import {
  ORDERS_STORAGE_KEY_LIST,
  ORDER_UNITS,
  INITIAL_SAMPLE_ORDERS,
  computeOrderProgress,
  computeOrderTotals,
  formatINR,
  formatQty,
} from "./orders/utils";
const OrderFulfillModal = lazy(() =>
  import("./orders/OrderFulfillModal").then((m) => ({ default: m.OrderFulfillModal }))
);
const OrderImageShareModal = lazy(() => import("./orders/OrderImageShareModal"));
const PendingSummaryImageModal = lazy(() => import("./orders/PendingSummaryImageModal"));

interface OrdersManagementProps {
  user?: FirebaseUser | null;
  canEdit?: boolean;
}

function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().split("T")[0];
}

function generateOrderRef(orderType: OrderType): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(100 + Math.random() * 900);
  return `${orderType === "purchase" ? "PO" : "SO"}-${y}${m}${d}-${rand}`;
}

function loadLocalOrders(): TradeOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY_LIST);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  localStorage.setItem(ORDERS_STORAGE_KEY_LIST, JSON.stringify(INITIAL_SAMPLE_ORDERS));
  return INITIAL_SAMPLE_ORDERS;
}

function saveLocalOrders(orders: TradeOrder[]): void {
  try {
    localStorage.setItem(ORDERS_STORAGE_KEY_LIST, JSON.stringify(orders));
  } catch {
    // ignore storage errors
  }
}

function summarizePendingByType(
  orders: TradeOrder[],
  type: OrderType
): { display: string; orderCount: number } {
  const byUnit = new Map<string, number>();
  let orderCount = 0;

  for (const order of orders) {
    if (order.orderType !== type || order.status === "cancelled") continue;
    const prog = computeOrderProgress(order);
    if (prog.remainingQty > 0) {
      orderCount++;
      const unit = prog.unit || "MT";
      byUnit.set(unit, (byUnit.get(unit) || 0) + prog.remainingQty);
    }
  }

  if (byUnit.size === 0) {
    return { display: "0", orderCount: 0 };
  }

  const parts = Array.from(byUnit.entries()).map(
    ([u, total]) => `${formatQty(Math.round(total * 1000) / 1000)} ${u}`
  );
  return { display: parts.join(" + "), orderCount };
}

export default function OrdersManagement({
  user = null,
  canEdit = true,
}: OrdersManagementProps) {
  const [orders, setOrders] = useState<TradeOrder[]>(() => loadLocalOrders());
  const [syncMode, setSyncMode] = useState<"cloud" | "local">("local");
  const [loadingCloud, setLoadingCloud] = useState(false);

  // Seamless 4-field entry form state
  const [orderType, setOrderType] = useState<OrderType>("purchase");
  const [partyName, setPartyName] = useState("");
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("MT");
  const [rate, setRate] = useState("");
  const [lastDate, setLastDate] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // List filters
  const [typeFilter, setTypeFilter] = useState<"all" | OrderType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Active modals & inline confirmations (derived by ID to prevent stale snapshots)
  const [fulfillingOrderId, setFulfillingOrderId] = useState<string | null>(null);
  const [sharingOrderId, setSharingOrderId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [summaryExportType, setSummaryExportType] = useState<OrderType | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cloudSyncWarning, setCloudSyncWarning] = useState<string | null>(null);

  const fulfillingOrder = useMemo(
    () => orders.find((o) => o.id === fulfillingOrderId) || null,
    [orders, fulfillingOrderId]
  );
  const sharingOrder = useMemo(
    () => orders.find((o) => o.id === sharingOrderId) || null,
    [orders, sharingOrderId]
  );
  const editingOrder = useMemo(
    () => orders.find((o) => o.id === editingOrderId) || null,
    [orders, editingOrderId]
  );

  // Feedback toast
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "info" | "warning" | "error";
  } | null>(null);

  const partyInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback(
    (
      message: string,
      type: "success" | "info" | "warning" | "error" = "success"
    ) => {
      setToast({ message, type });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync with Cloud SQL when signed in
  const loadCloudOrders = useCallback(async () => {
    if (!user) {
      setSyncMode("local");
      setCloudSyncWarning(null);
      setOrders(loadLocalOrders());
      return;
    }

    setLoadingCloud(true);
    setCloudSyncWarning(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 503) {
        setSyncMode("local");
        setOrders(loadLocalOrders());
        setCloudSyncWarning(
          "Cloud orders database is not ready yet — currently showing local browser orders."
        );
        return;
      }
      if (!res.ok) throw new Error("Failed to load orders from server");
      const data = await res.json();
      if (Array.isArray(data)) {
        setOrders(data);
        setSyncMode("cloud");
        setCloudSyncWarning(null);
      }
    } catch {
      setSyncMode("local");
      setOrders(loadLocalOrders());
      setCloudSyncWarning(
        "Could not connect to Cloud sync. Changes are temporarily saved on this device."
      );
    } finally {
      setLoadingCloud(false);
    }
  }, [user]);

  useEffect(() => {
    loadCloudOrders();
  }, [loadCloudOrders]);

  // Autocomplete lists from existing orders
  const knownParties = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.partyName?.trim()) set.add(o.partyName.trim());
      o.allocations?.forEach((a) => {
        const dp = a.deliveryParty || a.firmName;
        if (dp?.trim() && dp !== "Delivered" && dp !== "Shared") {
          set.add(dp.trim());
        }
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [orders]);

  const knownProducts = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      o.items?.forEach((it) => {
        if (it.itemName?.trim()) set.add(it.itemName.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [orders]);

  // Filtered list + counters + total pending quantities
  const {
    filteredOrders,
    purchaseCount,
    salesCount,
    pendingCount,
    completedCount,
    pendingPurchaseSummary,
    pendingSalesSummary,
  } = useMemo(() => {
    let poCount = 0;
    let soCount = 0;
    let pendCount = 0;
    let compCount = 0;

    const q = searchQuery.trim().toLowerCase();
    const filtered: TradeOrder[] = [];

    for (const order of orders) {
      const prog = computeOrderProgress(order);
      const isComp = prog.derivedStatus === "completed";
      const isCancelled = order.status === "cancelled";
      if (order.orderType === "purchase") poCount++;
      else soCount++;
      if (isComp) compCount++;
      else if (!isCancelled) pendCount++;

      if (typeFilter !== "all" && order.orderType !== typeFilter) continue;
      if (statusFilter === "pending" && (isComp || isCancelled)) continue;
      if (statusFilter === "completed" && !isComp) continue;

      if (q) {
        const itemNames = order.items.map((i) => i.itemName).join(" ").toLowerCase();
        const notesText = (order.notes || "").toLowerCase();
        const deliveryParties = (order.allocations || [])
          .map((a) => `${a.deliveryParty || ""} ${a.firmName || ""}`)
          .join(" ")
          .toLowerCase();
        const match =
          order.partyName.toLowerCase().includes(q) ||
          itemNames.includes(q) ||
          order.orderNumber.toLowerCase().includes(q) ||
          notesText.includes(q) ||
          deliveryParties.includes(q);
        if (!match) continue;
      }

      filtered.push(order);
    }

    filtered.sort((a, b) => {
      const dateCmp = (b.orderDate || "").localeCompare(a.orderDate || "");
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });

    return {
      filteredOrders: filtered,
      purchaseCount: poCount,
      salesCount: soCount,
      pendingCount: pendCount,
      completedCount: compCount,
      pendingPurchaseSummary: summarizePendingByType(orders, "purchase"),
      pendingSalesSummary: summarizePendingByType(orders, "sales"),
    };
  }, [orders, typeFilter, statusFilter, searchQuery]);

  const previewAmount = useMemo(() => {
    const q = Number(quantity);
    const r = Number(rate);
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(r) || r < 0) return 0;
    return q * r;
  }, [quantity, rate]);

  // Seamless 1-step add order
  const handleAddOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const cleanParty = partyName.trim();
    const cleanProduct = productName.trim();
    const numQty = Number(quantity);
    const numRate = rate.trim() === "" ? 0 : Number(rate);

    if (!cleanParty) {
      notify("Please enter the Party Name.", "warning");
      partyInputRef.current?.focus();
      return;
    }
    if (!cleanProduct) {
      notify("Please enter the Product Name.", "warning");
      return;
    }
    if (!Number.isFinite(numQty) || numQty <= 0) {
      notify("Please enter a valid Quantity greater than 0.", "warning");
      return;
    }
    if (!Number.isFinite(numRate) || numRate < 0) {
      notify("Please enter a valid Rate.", "warning");
      return;
    }

    const lineItem = {
      id: `li-${Date.now()}`,
      itemName: cleanProduct,
      quantity: numQty,
      unit: unit || "MT",
      rate: numRate,
      taxPercent: 0,
      lineTotal: Math.round(numQty * numRate * 100) / 100,
    };

    const totals = computeOrderTotals([lineItem]);
    const draftOrder: TradeOrder = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderType,
      orderNumber: generateOrderRef(orderType),
      orderDate: getTodayISO(),
      expectedDeliveryDate: lastDate || undefined,
      partyName: cleanParty,
      primaryFirmName: "Shared",
      items: [lineItem],
      allocations: [],
      subtotal: totals.subtotal,
      taxAmount: 0,
      totalAmount: totals.totalAmount,
      status: "pending",
      paymentStatus: "unpaid",
      notes: comment.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    setSubmitting(true);
    try {
      if (syncMode === "cloud" && user) {
        const token = await user.getIdToken();
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(draftOrder),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || "Could not save order to cloud.");
        }
        const saved: TradeOrder = await res.json();
        setOrders((prev) => [saved, ...prev]);
      } else {
        setOrders((prev) => {
          const next = [draftOrder, ...prev];
          saveLocalOrders(next);
          return next;
        });
      }

      setPartyName("");
      setProductName("");
      setQuantity("");
      setRate("");
      setLastDate("");
      setComment("");
      notify(
        `${orderType === "purchase" ? "Purchase Order" : "Sales Order"} added for ${cleanParty}.`,
        "success"
      );
      partyInputRef.current?.focus();
    } catch (err: any) {
      notify(err?.message || "Failed to add order.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Persist order update (used for both deliveries and simple edit)
  const persistOrderUpdate = async (updatedOrder: TradeOrder) => {
    const progress = computeOrderProgress(updatedOrder);
    const totals = computeOrderTotals(updatedOrder.items);
    const normalized: TradeOrder = {
      ...updatedOrder,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      status: progress.derivedStatus,
    };

    if (syncMode === "cloud" && user) {
      const token = await user.getIdToken();
      const res = await fetch(`/api/orders/${normalized.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(normalized),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || "Failed to update order.");
      }
      const saved: TradeOrder = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === saved.id ? saved : o)));
    } else {
      setOrders((prev) => {
        const next = prev.map((o) => (o.id === normalized.id ? normalized : o));
        saveLocalOrders(next);
        return next;
      });
    }
  };

  const handleSaveDeliveries = async (
    order: TradeOrder,
    allocations: FirmFulfillmentAllocation[]
  ) => {
    await persistOrderUpdate({ ...order, allocations });
    notify(`Delivery updated for ${order.partyName}.`, "success");
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!canEdit || deletingId) return;
    setDeletingId(orderId);
    try {
      if (syncMode === "cloud" && user) {
        const token = await user.getIdToken();
        const res = await fetch(`/api/orders/${orderId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          throw new Error("Could not delete order.");
        }
      }
      setOrders((prev) => {
        const next = prev.filter((o) => o.id !== orderId);
        if (syncMode === "local") saveLocalOrders(next);
        return next;
      });
      setConfirmDeleteId(null);
      if (expandedOrderId === orderId) setExpandedOrderId(null);
      if (fulfillingOrderId === orderId) setFulfillingOrderId(null);
      if (sharingOrderId === orderId) setSharingOrderId(null);
      if (editingOrderId === orderId) setEditingOrderId(null);
      notify("Order removed.", "info");
    } catch (err: any) {
      notify(err?.message || "Failed to remove order.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold transition-all ${
            toast.type === "error"
              ? "bg-rose-600 text-white border-rose-700"
              : toast.type === "warning"
              ? "bg-amber-50 text-amber-900 border-amber-300"
              : toast.type === "info"
              ? "bg-indigo-600 text-white border-indigo-700"
              : "bg-emerald-600 text-white border-emerald-700"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Hidden autocomplete datalists */}
      <datalist id="order-parties-list">
        {knownParties.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="order-products-list">
        {knownProducts.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {/* Cloud Sync Warning (only when signed in & fallback triggered) */}
      {cloudSyncWarning && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm font-medium">
          <span>{cloudSyncWarning}</span>
          <button
            type="button"
            onClick={loadCloudOrders}
            disabled={loadingCloud}
            className="px-3.5 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-bold hover:bg-amber-800 disabled:opacity-50"
          >
            {loadingCloud ? "Retrying..." : "Retry Cloud Sync"}
          </button>
        </div>
      )}

      {/* Seamless 1-Step Order Entry Card */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              New Purchase or Sales Order
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Choose order type and enter Party Name, Product Name, Quantity, and Rate.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
                syncMode === "cloud"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {syncMode === "cloud" ? (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  Synced
                </>
              ) : (
                <>
                  <Database className="w-3.5 h-3.5" />
                  {loadingCloud ? "Connecting..." : "Local Browser"}
                </>
              )}
            </span>
          </div>
        </div>

        <form onSubmit={handleAddOrder} className="space-y-4">
          {/* Step 1: Big Purchase Order / Sales Order Selector */}
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => setOrderType("purchase")}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 text-base font-bold ${
                orderType === "purchase"
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <ArrowDownLeft className="w-5 h-5" />
              Purchase Order
            </button>
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => setOrderType("sales")}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 text-base font-bold ${
                orderType === "sales"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <ArrowUpRight className="w-5 h-5" />
              Sales Order
            </button>
          </div>

          {/* Step 2: The 4 Essential Fields */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            {/* 1. Party Name */}
            <div className="md:col-span-3">
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Party Name
              </label>
              <input
                ref={partyInputRef}
                type="text"
                list="order-parties-list"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                disabled={!canEdit}
                placeholder="e.g., Apex Steel & Alloys"
                className="w-full px-4 py-3 text-base font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            {/* 2. Product Name */}
            <div className="md:col-span-3">
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Product Name
              </label>
              <input
                type="text"
                list="order-products-list"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                disabled={!canEdit}
                placeholder="e.g., CRCA Coils / Bottom Cups"
                className="w-full px-4 py-3 text-base font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            {/* 3. Quantity + Unit */}
            <div className="md:col-span-3">
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Quantity
              </label>
              <div className="flex">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  disabled={!canEdit}
                  placeholder="0"
                  className="w-full px-4 py-3 text-base font-semibold bg-white border border-r-0 border-slate-300 rounded-l-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  disabled={!canEdit}
                  aria-label="Unit"
                  className="px-3 py-3 text-sm font-bold bg-slate-50 text-slate-800 border border-slate-300 rounded-r-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                >
                  {ORDER_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4. Rate */}
            <div className="md:col-span-3">
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Rate (₹ per {unit})
              </label>
              <div className="flex gap-2.5">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  disabled={!canEdit}
                  placeholder="₹ 0"
                  className="w-full px-4 py-3 text-base font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Optional Last Date & Comment */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-4">
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Last Date of {orderType === "purchase" ? "Purchase" : "Sales"} Order{" "}
                <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <input
                type="date"
                value={lastDate}
                onChange={(e) => setLastDate(e.target.value)}
                disabled={!canEdit}
                className="w-full px-4 py-3 text-base font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-8">
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Comment <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={!canEdit}
                placeholder="Optional note or delivery instructions..."
                className="w-full px-4 py-3 text-base font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-sm text-slate-600 font-medium">
              {previewAmount > 0 ? (
                <span>
                  Order Total:{" "}
                  <strong className="text-slate-900 text-base tabular-nums">
                    {formatINR(previewAmount)}
                  </strong>
                </span>
              ) : (
                <span>Fill in the fields above and press Add Order.</span>
              )}
            </div>

            {canEdit && (
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-2 px-6 py-3 text-base font-bold text-white rounded-xl shadow-sm transition-colors disabled:opacity-60 ${
                  orderType === "purchase"
                    ? "bg-indigo-600 hover:bg-indigo-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                <Plus className="w-5 h-5" />
                {submitting
                  ? "Saving..."
                  : orderType === "purchase"
                  ? "Add Purchase Order"
                  : "Add Sales Order"}
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Clean Purchase & Sales Orders List */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Pending Purchase & Sales Summary Strip + Team Image Export */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 sm:p-5 border-b border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-indigo-50/80 border border-indigo-200">
            <button
              type="button"
              onClick={() => {
                setTypeFilter("purchase");
                setStatusFilter("pending");
              }}
              className="text-left flex-1 min-w-[180px] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Total Pending Purchase Order Qty
              </div>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="text-xl sm:text-2xl font-extrabold text-indigo-900 tabular-nums">
                  {pendingPurchaseSummary.display}
                </span>
                <span className="text-xs text-indigo-600/90">
                  {pendingPurchaseSummary.orderCount === 0
                    ? "(No pending orders)"
                    : `(${pendingPurchaseSummary.orderCount} pending)`}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSummaryExportType("purchase")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-2xs transition-colors shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              Share Pending POs
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50/80 border border-emerald-200">
            <button
              type="button"
              onClick={() => {
                setTypeFilter("sales");
                setStatusFilter("pending");
              }}
              className="text-left flex-1 min-w-[180px] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Total Pending Sales Order Qty
              </div>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="text-xl sm:text-2xl font-extrabold text-emerald-900 tabular-nums">
                  {pendingSalesSummary.display}
                </span>
                <span className="text-xs text-emerald-600/90">
                  {pendingSalesSummary.orderCount === 0
                    ? "(No pending orders)"
                    : `(${pendingSalesSummary.orderCount} pending)`}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSummaryExportType("sales")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-2xs transition-colors shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              Share Pending SOs
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Order Type Pills */}
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                typeFilter === "all"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              All ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("purchase")}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                typeFilter === "purchase"
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              Purchase Orders ({purchaseCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("sales")}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                typeFilter === "sales"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              Sales Orders ({salesCount})
            </button>

            <span className="hidden sm:inline-block h-6 w-px bg-slate-300 mx-1" />

            {/* Status Filter */}
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                statusFilter === "all"
                  ? "bg-slate-200 text-slate-900 border-slate-300"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              All Status
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("pending")}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                statusFilter === "pending"
                  ? "bg-amber-100 text-amber-900 border-amber-300"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              Pending ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("completed")}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                statusFilter === "completed"
                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              Completed ({completedCount})
            </button>
          </div>

          {/* Search */}
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search party or product..."
              className="w-full pl-10 pr-4 py-2.5 text-sm font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Orders Rows */}
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-bold text-slate-700">No orders match this view.</p>
            <p className="text-sm text-slate-500 mt-1">
              Add a Purchase or Sales Order above, or clear your search filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredOrders.map((order) => {
              const prog = computeOrderProgress(order);
              const isPO = order.orderType === "purchase";
              const item = order.items[0];
              const product = item?.itemName || "Order Item";
              const itemRate = Number(item?.rate) || 0;
              const unitLabel = prog.unit || "MT";
              const totalAmt = order.totalAmount || prog.orderedQty * itemRate;

              const statusBadge =
                prog.derivedStatus === "completed"
                  ? {
                      text: "Completed",
                      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
                    }
                  : prog.derivedStatus === "partial"
                  ? {
                      text: "Partially Fulfilled",
                      cls: "bg-amber-50 text-amber-800 border-amber-200",
                    }
                  : {
                      text: "Pending",
                      cls: "bg-slate-100 text-slate-700 border-slate-300",
                    };

              const isExpanded = expandedOrderId === order.id;

              return (
                <div
                  key={order.id}
                  className="transition-colors"
                >
                  <div
                    className={`p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 transition-colors ${
                      isExpanded ? "bg-indigo-50/40" : "hover:bg-slate-50/70"
                    }`}
                  >
                    {/* Left (clickable to toggle history): Type + Party + Product + Rate */}
                    <div
                      onClick={() =>
                        setExpandedOrderId((prev) => (prev === order.id ? null : order.id))
                      }
                      className="min-w-0 flex-1 space-y-1.5 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                            isPO
                              ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                              : "bg-emerald-50 text-emerald-800 border-emerald-200"
                          }`}
                        >
                          {isPO ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                          {isPO ? "Purchase Order" : "Sales Order"}
                        </span>

                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${statusBadge.cls}`}
                        >
                          {statusBadge.text}
                        </span>

                        <span className="text-xs font-medium text-slate-500">
                          {order.orderDate} • {order.orderNumber}
                        </span>

                        {order.expectedDeliveryDate && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <Calendar className="w-3.5 h-3.5" />
                            Last Date: {order.expectedDeliveryDate}
                          </span>
                        )}

                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedOrderId((prev) => (prev === order.id ? null : order.id));
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-200/80 transition-colors"
                        >
                          <History className="w-3.5 h-3.5" />
                          History ({order.allocations.length})
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900 truncate">
                        {order.partyName}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700">
                        <span className="font-semibold text-slate-800">{product}</span>
                        {itemRate > 0 && (
                          <span className="text-slate-600 tabular-nums">
                            Rate: <strong>{formatINR(itemRate)}</strong>/{unitLabel}
                          </span>
                        )}
                        {totalAmt > 0 && (
                          <span className="text-slate-600 tabular-nums">
                            Total: <strong>{formatINR(totalAmt)}</strong>
                          </span>
                        )}
                      </div>

                      {order.notes && (
                        <p className="inline-flex items-start gap-1.5 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 mt-1">
                          <MessageSquare className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          <span>{order.notes}</span>
                        </p>
                      )}
                    </div>

                    {/* Middle: Ordered | Fulfilled | Pending right beside each order */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                      <div
                        onClick={() =>
                          setExpandedOrderId((prev) => (prev === order.id ? null : order.id))
                        }
                        className="grid grid-cols-3 gap-2 text-center min-w-[290px] cursor-pointer"
                      >
                        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                            Ordered
                          </div>
                          <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                            {formatQty(prog.orderedQty)} {unitLabel}
                          </div>
                        </div>

                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                          <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                            Fulfilled
                          </div>
                          <div className="text-sm sm:text-base font-bold text-emerald-800 tabular-nums">
                            {formatQty(prog.completedQty)} {unitLabel}
                          </div>
                        </div>

                        <div
                          className={`border rounded-xl px-3 py-2 ${
                            prog.remainingQty > 0
                              ? "bg-amber-50 border-amber-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <div
                            className={`text-[11px] font-bold uppercase tracking-wide ${
                              prog.remainingQty > 0 ? "text-amber-700" : "text-slate-500"
                            }`}
                          >
                            Pending
                          </div>
                          <div
                            className={`text-sm sm:text-base font-bold tabular-nums ${
                              prog.remainingQty > 0 ? "text-amber-900" : "text-slate-600"
                            }`}
                          >
                            {formatQty(prog.remainingQty)} {unitLabel}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setFulfillingOrderId(order.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors"
                          >
                            <Truck className="w-4 h-4" />
                            {prog.remainingQty > 0 ? "+ Delivery" : "Deliveries"}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSharingOrderId(order.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
                        >
                          <ImageIcon className="w-4 h-4" />
                          Share Image
                        </button>

                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingOrderId(order.id)}
                              title="Edit Order"
                              aria-label="Edit Order"
                              className="p-2.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            {confirmDeleteId === order.id ? (
                              <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === order.id}
                                  onClick={() => handleDeleteOrder(order.id)}
                                  className="text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-2.5 py-1 rounded-lg"
                                >
                                  {deletingId === order.id ? "..." : "Delete"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-1.5 py-1"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(order.id)}
                                title="Delete Order"
                                aria-label="Delete Order"
                                className="p-2.5 text-slate-500 bg-white hover:text-rose-600 hover:bg-rose-50 border border-slate-300 rounded-xl transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expandable Delivery History Panel on Click */}
                  {isExpanded && (
                    <div className="bg-slate-50/90 border-t border-slate-200 px-5 py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                          <History className="w-4 h-4 text-indigo-600" />
                          Delivery History ({order.allocations.length})
                        </h4>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setFulfillingOrderId(order.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            + Record Delivery
                          </button>
                        )}
                      </div>

                      {order.allocations.length === 0 ? (
                        <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-3">
                          No deliveries recorded yet for this order.
                        </p>
                      ) : (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                <th className="py-2.5 px-4">Date</th>
                                <th className="py-2.5 px-4">
                                  {isPO ? "Supplied From (Party)" : "Loaded To (Party)"}
                                </th>
                                <th className="py-2.5 px-4">Quantity</th>
                                <th className="py-2.5 px-4">Rate</th>
                                <th className="py-2.5 px-4">Note</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {order.allocations.map((entry) => {
                                const partyLabel =
                                  entry.deliveryParty ||
                                  (entry.firmName &&
                                  entry.firmName !== "Delivered" &&
                                  entry.firmName !== "Shared"
                                    ? entry.firmName
                                    : order.partyName);
                                const entryRate = entry.rate ?? itemRate;

                                return (
                                  <tr key={entry.id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-4 font-medium text-slate-700 whitespace-nowrap">
                                      {entry.completedDate || "—"}
                                    </td>
                                    <td className="py-2.5 px-4 font-bold text-slate-900">
                                      {partyLabel}
                                    </td>
                                    <td className="py-2.5 px-4 font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                                      {formatQty(entry.quantity)} {unitLabel}
                                    </td>
                                    <td className="py-2.5 px-4 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                                      {entryRate > 0 ? `${formatINR(entryRate)} / ${unitLabel}` : "—"}
                                    </td>
                                    <td className="py-2.5 px-4 text-slate-600">
                                      {entry.notes || "—"}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Record Delivery Modal */}
      {fulfillingOrder && (
        <Suspense fallback={null}>
          <OrderFulfillModal
            order={fulfillingOrder}
            canEdit={canEdit}
            knownParties={knownParties}
            onClose={() => setFulfillingOrderId(null)}
            onSaveAllocations={handleSaveDeliveries}
          />
        </Suspense>
      )}

      {/* Image Share Modal */}
      {sharingOrder && (
        <Suspense fallback={null}>
          <OrderImageShareModal
            order={sharingOrder}
            onClose={() => setSharingOrderId(null)}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Pending Summary Image Export Modal (All Pending POs / SOs for WhatsApp) */}
      {summaryExportType && (
        <Suspense fallback={null}>
          <PendingSummaryImageModal
            isOpen={Boolean(summaryExportType)}
            initialType={summaryExportType}
            orders={orders}
            onClose={() => setSummaryExportType(null)}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Simple 4-Field Edit Modal */}
      {editingOrder && (
        <SimpleEditOrderModal
          order={editingOrder}
          onClose={() => setEditingOrderId(null)}
          onSave={async (updated) => {
            await persistOrderUpdate(updated);
            setEditingOrderId(null);
            notify(`Updated order for ${updated.partyName}.`, "success");
          }}
        />
      )}
    </div>
  );
}

interface SimpleEditOrderModalProps {
  order: TradeOrder;
  onClose: () => void;
  onSave: (updated: TradeOrder) => Promise<void>;
}

const SimpleEditOrderModal: React.FC<SimpleEditOrderModalProps> = ({
  order,
  onClose,
  onSave,
}) => {
  const firstItem = order.items[0];
  const [editType, setEditType] = useState<OrderType>(order.orderType);
  const [editParty, setEditParty] = useState(order.partyName);
  const [editProduct, setEditProduct] = useState(firstItem?.itemName || "");
  const [editQty, setEditQty] = useState(String(firstItem?.quantity || ""));
  const [editUnit, setEditUnit] = useState(firstItem?.unit || "MT");
  const [editRate, setEditRate] = useState(String(firstItem?.rate || ""));
  const [editLastDate, setEditLastDate] = useState(order.expectedDeliveryDate || "");
  const [editComment, setEditComment] = useState(order.notes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numQty = Number(editQty);
    const numRate = editRate.trim() === "" ? 0 : Number(editRate);

    if (!editParty.trim()) {
      setError("Party Name is required.");
      return;
    }
    if (!editProduct.trim()) {
      setError("Product Name is required.");
      return;
    }
    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }
    if (!Number.isFinite(numRate) || numRate < 0) {
      setError("Rate must be 0 or greater.");
      return;
    }

    const updatedItem = {
      id: firstItem?.id || `li-${Date.now()}`,
      itemName: editProduct.trim(),
      quantity: numQty,
      unit: editUnit || "MT",
      rate: numRate,
      taxPercent: 0,
      lineTotal: Math.round(numQty * numRate * 100) / 100,
    };

    const totals = computeOrderTotals([updatedItem]);
    setSaving(true);
    try {
      await onSave({
        ...order,
        orderType: editType,
        expectedDeliveryDate: editLastDate || undefined,
        partyName: editParty.trim(),
        items: [updatedItem],
        subtotal: totals.subtotal,
        taxAmount: 0,
        totalAmount: totals.totalAmount,
        notes: editComment.trim() || undefined,
      });
    } catch (err: any) {
      setError(err?.message || "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="text-lg font-bold text-slate-900">Edit Order</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setEditType("purchase")}
              className={`py-2.5 px-3 rounded-xl border-2 text-sm font-bold ${
                editType === "purchase"
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              Purchase Order
            </button>
            <button
              type="button"
              onClick={() => setEditType("sales")}
              className={`py-2.5 px-3 rounded-xl border-2 text-sm font-bold ${
                editType === "sales"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              Sales Order
            </button>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1">
              Party Name
            </label>
            <input
              type="text"
              value={editParty}
              onChange={(e) => setEditParty(e.target.value)}
              className="w-full px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1">
              Product Name
            </label>
            <input
              type="text"
              value={editProduct}
              onChange={(e) => setEditProduct(e.target.value)}
              className="w-full px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Quantity
              </label>
              <div className="flex">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base bg-white border border-r-0 border-slate-300 rounded-l-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <select
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value)}
                  className="px-2.5 py-2.5 text-sm font-bold bg-slate-50 border border-slate-300 rounded-r-xl"
                >
                  {ORDER_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Rate (₹ per {editUnit})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={editRate}
                onChange={(e) => setEditRate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Last Date <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <input
                type="date"
                value={editLastDate}
                onChange={(e) => setEditLastDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Comment <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={editComment}
                onChange={(e) => setEditComment(e.target.value)}
                placeholder="Optional note..."
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
