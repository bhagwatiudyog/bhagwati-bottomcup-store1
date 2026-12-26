import React, { useState, useEffect, useMemo, useCallback } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  Building2,
  ClipboardList,
  Plus,
  Upload,
  Search,
  Download,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Split,
  Settings2,
  X,
  FileText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  MessageCircle,
  Receipt,
  Link2,
} from "lucide-react";
import {
  FirmFulfillmentAllocation,
  OrderFirm,
  OrderStatus,
  OrderType,
  PaymentStatus,
  TradeBill,
  TradeOrder,
} from "./orders/types";
import {
  DEFAULT_ORDER_FIRMS,
  INITIAL_SAMPLE_BILLS,
  INITIAL_SAMPLE_ORDERS,
  ORDERS_STORAGE_KEY_BILLS,
  ORDERS_STORAGE_KEY_FIRMS,
  ORDERS_STORAGE_KEY_LIST,
  computeOrderProgress,
  formatINR,
  formatQty,
  getFirmColorClasses,
} from "./orders/utils";
import FirmsManagerModal from "./orders/FirmsManagerModal";
import OrderEntryModal from "./orders/OrderEntryModal";
import OrderFulfillModal from "./orders/OrderFulfillModal";
import OrderDetailModal from "./orders/OrderDetailModal";
import WhatsAppShareModal from "./orders/WhatsAppShareModal";
import BillEntryModal from "./orders/BillEntryModal";
import { formatLocalISO } from "../utils/production";

interface OrdersManagementProps {
  user?: FirebaseUser | null;
  canEdit?: boolean;
}

const FIRMS_MIGRATION_KEY = "bu_order_firms_v2_kkf_others";

function mapLegacyFirmName(name: string): string {
  if (name === "Bhagwati Packaging") return "KK Fasteners";
  if (name === "Bhagwati Enterprises") return "Others";
  return name;
}

function loadLocalFirms(): OrderFirm[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY_FIRMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (!localStorage.getItem(FIRMS_MIGRATION_KEY)) {
          const updated: OrderFirm[] = parsed.map((f: OrderFirm) => {
            if (f.id === "firm-2" || f.name === "Bhagwati Packaging") {
              return { ...f, name: "KK Fasteners", shortCode: "KKF" };
            }
            if (f.id === "firm-3" || f.name === "Bhagwati Enterprises") {
              return { ...f, name: "Others", shortCode: "OTH" };
            }
            return f;
          });
          localStorage.setItem(FIRMS_MIGRATION_KEY, "true");
          localStorage.setItem(ORDERS_STORAGE_KEY_FIRMS, JSON.stringify(updated));
          return updated;
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  localStorage.setItem(FIRMS_MIGRATION_KEY, "true");
  localStorage.setItem(ORDERS_STORAGE_KEY_FIRMS, JSON.stringify(DEFAULT_ORDER_FIRMS));
  return DEFAULT_ORDER_FIRMS;
}

function loadLocalOrders(): TradeOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY_LIST);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        if (!localStorage.getItem("bu_trade_orders_v2_kkf_others")) {
          const updated: TradeOrder[] = parsed.map((o: TradeOrder) => ({
            ...o,
            primaryFirmName: mapLegacyFirmName(o.primaryFirmName),
            allocations: Array.isArray(o.allocations)
              ? o.allocations.map((a) => ({
                  ...a,
                  firmName: mapLegacyFirmName(a.firmName),
                }))
              : [],
          }));
          localStorage.setItem("bu_trade_orders_v2_kkf_others", "true");
          localStorage.setItem(ORDERS_STORAGE_KEY_LIST, JSON.stringify(updated));
          return updated;
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  localStorage.setItem("bu_trade_orders_v2_kkf_others", "true");
  localStorage.setItem(ORDERS_STORAGE_KEY_LIST, JSON.stringify(INITIAL_SAMPLE_ORDERS));
  return INITIAL_SAMPLE_ORDERS;
}

function loadLocalBills(): TradeBill[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY_BILLS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((b: TradeBill) => ({
          ...b,
          firmName: mapLegacyFirmName(b.firmName),
        }));
      }
    }
  } catch {
    // ignore
  }
  localStorage.setItem(ORDERS_STORAGE_KEY_BILLS, JSON.stringify(INITIAL_SAMPLE_BILLS));
  return INITIAL_SAMPLE_BILLS;
}

export default function OrdersManagement({
  user = null,
  canEdit = true,
}: OrdersManagementProps) {
  const todayStr = useMemo(() => formatLocalISO(new Date()), []);

  const [subTab, setSubTab] = useState<"orders" | "bills">("orders");
  const [firms, setFirms] = useState<OrderFirm[]>(() => (user ? [] : loadLocalFirms()));
  const [orders, setOrders] = useState<TradeOrder[]>(() => (user ? [] : loadLocalOrders()));
  const [bills, setBills] = useState<TradeBill[]>(() => (user ? [] : loadLocalBills()));
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [tablesMissingFallback, setTablesMissingFallback] = useState<boolean>(false);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "warning" | "info";
  } | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "warning" | "info" = "info") => {
      setToast({ message, type });
    },
    []
  );

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // Filters & interactive states
  const [selectedFirmId, setSelectedFirmId] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | OrderType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [paymentFilter, setPaymentFilter] = useState<"all" | PaymentStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [hoveredKpi, setHoveredKpi] = useState<"po" | "so" | "split" | "due" | null>(null);

  // Modals
  const [showFirmsModal, setShowFirmsModal] = useState(false);
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [promptUploadOnOpen, setPromptUploadOnOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<TradeOrder | null>(null);
  const [fulfillingOrder, setFulfillingOrder] = useState<TradeOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<TradeOrder | null>(null);
  const [sharingOrder, setSharingOrder] = useState<TradeOrder | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<TradeOrder | null>(null);
  const [showBillModal, setShowBillModal] = useState(false);
  const [editingBill, setEditingBill] = useState<TradeBill | null>(null);
  const [prelinkedOrderForBill, setPrelinkedOrderForBill] = useState<TradeOrder | null>(null);
  const [billToDelete, setBillToDelete] = useState<TradeBill | null>(null);

  const getAuthHeaders = useCallback(async () => {
    if (!user) return null;
    const token = await user.getIdToken();
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }, [user]);

  // Load from Cloud SQL (if signed in & tables pushed) or localStorage fallback
  useEffect(() => {
    if (!user) {
      setCloudSynced(false);
      setTablesMissingFallback(false);
      setFirms(loadLocalFirms());
      setOrders(loadLocalOrders());
      setBills(loadLocalBills());
      return;
    }

    let cancelled = false;
    const fetchCloudOrders = async () => {
      setLoadingCloud(true);
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;

        const [resFirms, resOrders, resBills] = await Promise.all([
          fetch("/api/orders/firms", { headers }),
          fetch("/api/orders", { headers }),
          fetch("/api/orders/bills", { headers }),
        ]);

        if (resFirms.status === 503 || resOrders.status === 503 || resBills.status === 503) {
          if (!cancelled) {
            setTablesMissingFallback(true);
            setCloudSynced(false);
            setFirms(loadLocalFirms());
            setOrders(loadLocalOrders());
            setBills(loadLocalBills());
          }
          return;
        }

        if (!resFirms.ok || !resOrders.ok || !resBills.ok) {
          throw new Error("Failed to load Purchase & Sales Orders from Cloud SQL.");
        }

        const [firmsData, ordersData, billsData] = await Promise.all([
          resFirms.json(),
          resOrders.json(),
          resBills.json(),
        ]);

        if (!cancelled) {
          setTablesMissingFallback(false);
          setCloudSynced(true);
          setFirms(Array.isArray(firmsData) && firmsData.length > 0 ? firmsData : DEFAULT_ORDER_FIRMS);
          setOrders(Array.isArray(ordersData) ? ordersData : []);
          setBills(Array.isArray(billsData) ? billsData : []);
        }
      } catch (err: any) {
        console.error("Orders Cloud SQL sync error:", err);
        if (!cancelled) {
          setCloudSynced(false);
          setFirms(loadLocalFirms());
          setOrders(loadLocalOrders());
          setBills(loadLocalBills());
          showToast(err?.message || "Loaded local Orders storage.", "warning");
        }
      } finally {
        if (!cancelled) setLoadingCloud(false);
      }
    };

    fetchCloudOrders();
    return () => {
      cancelled = true;
    };
  }, [user, getAuthHeaders, showToast]);

  // Persist locally when unauthenticated or in missing-table fallback
  useEffect(() => {
    if (cloudSynced) return;
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY_FIRMS, JSON.stringify(firms));
    } catch {
      // ignore quota errors
    }
  }, [firms, cloudSynced]);

  useEffect(() => {
    if (cloudSynced) return;
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY_LIST, JSON.stringify(orders));
    } catch {
      // If attachment data exceeds localStorage quota, save without attachmentData
      try {
        const slim = orders.map((o) => ({ ...o, attachmentData: undefined }));
        localStorage.setItem(ORDERS_STORAGE_KEY_LIST, JSON.stringify(slim));
      } catch {
        // ignore
      }
    }
  }, [orders, cloudSynced]);

  useEffect(() => {
    if (cloudSynced) return;
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY_BILLS, JSON.stringify(bills));
    } catch {
      try {
        const slim = bills.map((b) => ({ ...b, attachmentData: undefined }));
        localStorage.setItem(ORDERS_STORAGE_KEY_BILLS, JSON.stringify(slim));
      } catch {
        // ignore
      }
    }
  }, [bills, cloudSynced]);

  // Firm CRUD
  const handleAddFirm = async (firm: Omit<OrderFirm, "id">) => {
    const newFirm: OrderFirm = {
      ...firm,
      id: `firm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch("/api/orders/firms", {
        method: "POST",
        headers,
        body: JSON.stringify(newFirm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to add firm", "error");
        return;
      }
      setFirms((prev) => [...prev, data]);
      showToast(`Added firm "${data.name}"`, "success");
    } else {
      setFirms((prev) => [...prev, newFirm]);
      showToast(`Added firm "${newFirm.name}"`, "success");
    }
  };

  const handleUpdateFirm = async (firm: OrderFirm) => {
    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`/api/orders/firms/${firm.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(firm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to update firm", "error");
        return;
      }
      setFirms((prev) => prev.map((f) => (f.id === firm.id ? data : f)));
      showToast(`Updated firm "${data.name}"`, "success");
    } else {
      setFirms((prev) => prev.map((f) => (f.id === firm.id ? firm : f)));
      showToast(`Updated firm "${firm.name}"`, "success");
    }
  };

  const handleDeleteFirm = async (firmId: string) => {
    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`/api/orders/firms/${firmId}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) {
        showToast("Failed to remove firm", "error");
        return;
      }
    }
    setFirms((prev) => prev.filter((f) => f.id !== firmId));
    if (selectedFirmId === firmId) setSelectedFirmId("all");
    showToast("Firm removed.", "info");
  };

  // Order CRUD
  const handleSaveOrder = async (orderData: Omit<TradeOrder, "id">, existingId?: string) => {
    if (existingId) {
      const updatedOrder: TradeOrder = { ...orderData, id: existingId };
      if (cloudSynced) {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch(`/api/orders/${existingId}`, {
          method: "PUT",
          headers,
          body: JSON.stringify(updatedOrder),
        });
        const saved = await res.json();
        if (!res.ok) {
          showToast(saved.error || "Failed to update order", "error");
          return;
        }
        setOrders((prev) => prev.map((o) => (o.id === existingId ? saved : o)));
      } else {
        setOrders((prev) => prev.map((o) => (o.id === existingId ? updatedOrder : o)));
      }
      showToast(`Updated ${orderData.orderNumber}`, "success");
    } else {
      const newOrder: TradeOrder = {
        ...orderData,
        id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      if (cloudSynced) {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch("/api/orders", {
          method: "POST",
          headers,
          body: JSON.stringify(newOrder),
        });
        const saved = await res.json();
        if (!res.ok) {
          showToast(saved.error || "Failed to save order", "error");
          return;
        }
        setOrders((prev) => [saved, ...prev]);
      } else {
        setOrders((prev) => [newOrder, ...prev]);
      }
      showToast(
        `Saved ${orderData.orderType === "purchase" ? "PO" : "SO"} ${orderData.orderNumber}`,
        "success"
      );
    }
  };

  const handleSaveAllocations = async (
    order: TradeOrder,
    allocations: FirmFulfillmentAllocation[]
  ) => {
    const progress = computeOrderProgress({
      items: order.items,
      allocations,
      status: order.status === "cancelled" ? "pending" : order.status,
    });
    const updatedOrder: TradeOrder = {
      ...order,
      allocations,
      status: progress.derivedStatus,
    };

    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(updatedOrder),
      });
      const saved = await res.json();
      if (!res.ok) {
        showToast(saved.error || "Failed to update firm completion", "error");
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === order.id ? saved : o)));
    } else {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updatedOrder : o)));
    }

    showToast(
      `Updated firm fulfillment for ${order.orderNumber} (${progress.percent.toFixed(0)}% complete)`,
      "success"
    );
  };

  const handleDeleteOrder = async () => {
    if (!orderToDelete || !canEdit) return;
    const id = orderToDelete.id;
    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`/api/orders/${id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) {
        showToast("Failed to delete order", "error");
        return;
      }
    }
    setOrders((prev) => prev.filter((o) => o.id !== id));
    setOrderToDelete(null);
    showToast("Order deleted.", "info");
  };

  // Bill CRUD + Order Fulfillment Tracking Sync
  const handleSaveBill = async (
    billData: Omit<TradeBill, "id">,
    options: { existingId?: string; syncOrderFulfillment: boolean }
  ) => {
    let savedBill: TradeBill;
    if (options.existingId) {
      const updatedBill: TradeBill = { ...billData, id: options.existingId };
      if (cloudSynced) {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch(`/api/orders/bills/${options.existingId}`, {
          method: "PUT",
          headers,
          body: JSON.stringify(updatedBill),
        });
        const payload = await res.json();
        if (!res.ok) {
          showToast(payload.error || "Failed to update bill", "error");
          return;
        }
        savedBill = payload;
        setBills((prev) => prev.map((b) => (b.id === options.existingId ? savedBill : b)));
      } else {
        savedBill = updatedBill;
        setBills((prev) => prev.map((b) => (b.id === options.existingId ? savedBill : b)));
      }
      showToast(`Updated ${billData.billType === "purchase" ? "Purchase" : "Sales"} Bill ${billData.billNumber}`, "success");
    } else {
      const newBill: TradeBill = {
        ...billData,
        id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      if (cloudSynced) {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch("/api/orders/bills", {
          method: "POST",
          headers,
          body: JSON.stringify(newBill),
        });
        const payload = await res.json();
        if (!res.ok) {
          showToast(payload.error || "Failed to save bill", "error");
          return;
        }
        savedBill = payload;
        setBills((prev) => [savedBill, ...prev]);
      } else {
        savedBill = newBill;
        setBills((prev) => [savedBill, ...prev]);
      }
      showToast(`Logged ${billData.billType === "purchase" ? "Purchase" : "Sales"} Bill ${billData.billNumber}`, "success");
    }

    // Sync linked Order's Firm Fulfillment allocation if requested
    if (savedBill.linkedOrderId && options.syncOrderFulfillment) {
      const targetOrder = orders.find((o) => o.id === savedBill.linkedOrderId);
      if (targetOrder) {
        const existingAllocIdx = targetOrder.allocations.findIndex(
          (a) => a.billId === savedBill.id || (a.invoiceNumber && a.invoiceNumber === savedBill.billNumber)
        );
        const allocEntry: FirmFulfillmentAllocation = {
          id:
            existingAllocIdx >= 0
              ? targetOrder.allocations[existingAllocIdx].id
              : `alloc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          firmId: savedBill.firmId || firms[0]?.id || "firm-1",
          firmName: savedBill.firmName,
          quantity: savedBill.quantity,
          amount: savedBill.totalAmount,
          completedDate: savedBill.billDate,
          invoiceNumber: savedBill.billNumber,
          billId: savedBill.id,
          notes: savedBill.notes || `Tracked from Bill ${savedBill.billNumber}`,
        };
        const nextAllocations =
          existingAllocIdx >= 0
            ? targetOrder.allocations.map((a, idx) => (idx === existingAllocIdx ? allocEntry : a))
            : [...targetOrder.allocations, allocEntry];
        await handleSaveAllocations(targetOrder, nextAllocations);
      }
    }
  };

  const handleToggleBillPayment = async (bill: TradeBill) => {
    if (!canEdit) return;
    const nextPayment: PaymentStatus =
      bill.paymentStatus === "paid" ? "unpaid" : bill.paymentStatus === "partial" ? "paid" : "paid";
    const updatedBill: TradeBill = { ...bill, paymentStatus: nextPayment };
    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`/api/orders/bills/${bill.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(updatedBill),
      });
      if (!res.ok) {
        showToast("Failed to update bill payment status", "error");
        return;
      }
      const saved = await res.json();
      setBills((prev) => prev.map((b) => (b.id === bill.id ? saved : b)));
    } else {
      setBills((prev) => prev.map((b) => (b.id === bill.id ? updatedBill : b)));
    }
    showToast(`Bill ${bill.billNumber} marked as ${nextPayment}.`, "info");
  };

  const handleDeleteBill = async () => {
    if (!billToDelete || !canEdit) return;
    const target = billToDelete;
    if (cloudSynced) {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`/api/orders/bills/${target.id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) {
        showToast("Failed to delete bill", "error");
        return;
      }
    }
    setBills((prev) => prev.filter((b) => b.id !== target.id));
    if (target.linkedOrderId) {
      const linkedOrd = orders.find((o) => o.id === target.linkedOrderId);
      if (linkedOrd) {
        const filteredAllocs = linkedOrd.allocations.filter((a) => a.billId !== target.id);
        if (filteredAllocs.length !== linkedOrd.allocations.length) {
          await handleSaveAllocations(linkedOrd, filteredAllocs);
        }
      }
    }
    setBillToDelete(null);
    showToast(`Bill ${target.billNumber} deleted.`, "info");
  };

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    const selectedFirmObj = firms.find((f) => f.id === selectedFirmId);
    const selectedFirmNameLower = selectedFirmObj?.name.toLowerCase();

    return [...orders]
      .filter((o) => {
        if (typeFilter !== "all" && o.orderType !== typeFilter) return false;
        const progress = computeOrderProgress(o);
        const effStatus = progress.derivedStatus;
        if (statusFilter !== "all" && effStatus !== statusFilter) return false;
        if (fromDate && o.orderDate < fromDate) return false;
        if (toDate && o.orderDate > toDate) return false;

        if (selectedFirmId !== "all") {
          const matchesPrimary =
            o.primaryFirmId === selectedFirmId ||
            (selectedFirmNameLower && o.primaryFirmName.toLowerCase() === selectedFirmNameLower);
          const matchesAllocation = o.allocations.some(
            (a) =>
              a.firmId === selectedFirmId ||
              (selectedFirmNameLower && a.firmName.toLowerCase() === selectedFirmNameLower)
          );
          if (!matchesPrimary && !matchesAllocation) return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const inNum = o.orderNumber.toLowerCase().includes(q);
          const inParty = o.partyName.toLowerCase().includes(q);
          const inFirm =
            o.primaryFirmName.toLowerCase().includes(q) ||
            o.allocations.some((a) => a.firmName.toLowerCase().includes(q));
          const inItems = o.items.some((it) => it.itemName.toLowerCase().includes(q));
          if (!inNum && !inParty && !inFirm && !inItems) return false;
        }
        return true;
      })
      .sort((a, b) => (b.orderDate || "").localeCompare(a.orderDate || ""));
  }, [orders, firms, selectedFirmId, typeFilter, statusFilter, fromDate, toDate, searchQuery]);

  // Linked bills per order for instant tracking
  const billsByOrderId = useMemo(() => {
    const map = new Map<string, TradeBill[]>();
    for (const b of bills) {
      if (!b.linkedOrderId) continue;
      const list = map.get(b.linkedOrderId) || [];
      list.push(b);
      map.set(b.linkedOrderId, list);
    }
    return map;
  }, [bills]);

  // Filtered Bills
  const filteredBills = useMemo(() => {
    const selectedFirmObj = firms.find((f) => f.id === selectedFirmId);
    const selectedFirmNameLower = selectedFirmObj?.name.toLowerCase();

    return [...bills]
      .filter((b) => {
        if (typeFilter !== "all" && b.billType !== typeFilter) return false;
        if (paymentFilter !== "all" && b.paymentStatus !== paymentFilter) return false;
        if (fromDate && b.billDate < fromDate) return false;
        if (toDate && b.billDate > toDate) return false;
        if (selectedFirmId !== "all") {
          const matchFirm =
            b.firmId === selectedFirmId ||
            (selectedFirmNameLower && b.firmName.toLowerCase() === selectedFirmNameLower);
          if (!matchFirm) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const inBill = b.billNumber.toLowerCase().includes(q);
          const inOrd = (b.linkedOrderNumber || "").toLowerCase().includes(q);
          const inParty = b.partyName.toLowerCase().includes(q);
          const inFirm = b.firmName.toLowerCase().includes(q);
          if (!inBill && !inOrd && !inParty && !inFirm) return false;
        }
        return true;
      })
      .sort((a, b) => (b.billDate || "").localeCompare(a.billDate || ""));
  }, [bills, firms, selectedFirmId, typeFilter, paymentFilter, fromDate, toDate, searchQuery]);

  // Metrics
  const billMetrics = useMemo(() => {
    let purchaseCount = 0;
    let purchaseValue = 0;
    let salesCount = 0;
    let salesValue = 0;
    let unpaidCount = 0;
    let unpaidValue = 0;
    let linkedCount = 0;

    for (const b of filteredBills) {
      if (b.billType === "purchase") {
        purchaseCount += 1;
        purchaseValue += b.totalAmount || 0;
      } else {
        salesCount += 1;
        salesValue += b.totalAmount || 0;
      }
      if (b.paymentStatus !== "paid") {
        unpaidCount += 1;
        unpaidValue += b.totalAmount || 0;
      }
      if (b.linkedOrderId) linkedCount += 1;
    }

    return {
      purchaseCount,
      purchaseValue,
      salesCount,
      salesValue,
      unpaidCount,
      unpaidValue,
      linkedCount,
    };
  }, [filteredBills]);

  const metrics = useMemo(() => {
    let poCount = 0;
    let poOpenCount = 0;
    let poValue = 0;
    let soCount = 0;
    let soOpenCount = 0;
    let soValue = 0;
    let splitOrderCount = 0;
    let overdueCount = 0;
    let unpaidCount = 0;
    let totalOrderedQty = 0;
    let totalCompletedQty = 0;

    for (const o of filteredOrders) {
      const prog = computeOrderProgress(o);
      totalOrderedQty += prog.orderedQty;
      totalCompletedQty += prog.completedQty;

      if (o.orderType === "purchase") {
        poCount += 1;
        poValue += o.totalAmount || 0;
        if (prog.derivedStatus !== "completed" && prog.derivedStatus !== "cancelled") {
          poOpenCount += 1;
        }
      } else {
        soCount += 1;
        soValue += o.totalAmount || 0;
        if (prog.derivedStatus !== "completed" && prog.derivedStatus !== "cancelled") {
          soOpenCount += 1;
        }
      }

      const distinctFirms = new Set(o.allocations.map((a) => a.firmName));
      if (distinctFirms.size >= 2) splitOrderCount += 1;

      if (
        o.expectedDeliveryDate &&
        o.expectedDeliveryDate < todayStr &&
        prog.derivedStatus !== "completed" &&
        prog.derivedStatus !== "cancelled"
      ) {
        overdueCount += 1;
      }

      if (o.paymentStatus !== "paid" && prog.derivedStatus !== "cancelled") {
        unpaidCount += 1;
      }
    }

    const fulfillmentPct =
      totalOrderedQty > 0 ? Math.min(100, (totalCompletedQty / totalOrderedQty) * 100) : 0;

    return {
      poCount,
      poOpenCount,
      poValue,
      soCount,
      soOpenCount,
      soValue,
      splitOrderCount,
      overdueCount,
      unpaidCount,
      fulfillmentPct,
    };
  }, [filteredOrders, todayStr]);

  // Firm stats across all orders
  const firmStatsMap = useMemo(() => {
    const map = new Map<string, { ordersCount: number; completedValue: number }>();
    for (const firm of firms) {
      let count = 0;
      let val = 0;
      const lower = firm.name.toLowerCase();
      for (const o of orders) {
        const isPrimary = o.primaryFirmId === firm.id || o.primaryFirmName.toLowerCase() === lower;
        const allocs = o.allocations.filter(
          (a) => a.firmId === firm.id || a.firmName.toLowerCase() === lower
        );
        if (isPrimary || allocs.length > 0) count += 1;
        if (allocs.length > 0) {
          val += allocs.reduce((s, a) => s + (Number(a.amount) || 0), 0);
        } else if (isPrimary) {
          val += o.totalAmount || 0;
        }
      }
      map.set(firm.id, { ordersCount: count, completedValue: val });
    }
    return map;
  }, [firms, orders]);

  const handleExportCSV = () => {
    if (subTab === "bills") {
      if (filteredBills.length === 0) return;
      const headers = [
        "Bill Type",
        "Bill Number",
        "Bill Date",
        "Firm",
        "Linked Order",
        "Party Name",
        "Party GSTIN",
        "Quantity",
        "Unit",
        "Taxable (INR)",
        "GST (INR)",
        "Grand Total (INR)",
        "Payment Status",
        "Notes",
      ];
      const rows = filteredBills.map((b) => [
        b.billType === "purchase" ? "PURCHASE BILL" : "SALES BILL",
        `"${b.billNumber.replace(/"/g, '""')}"`,
        b.billDate,
        `"${b.firmName.replace(/"/g, '""')}"`,
        `"${(b.linkedOrderNumber || "Direct").replace(/"/g, '""')}"`,
        `"${b.partyName.replace(/"/g, '""')}"`,
        b.partyGstin || "",
        b.quantity,
        b.unit,
        b.subtotal.toFixed(2),
        b.taxAmount.toFixed(2),
        b.totalAmount.toFixed(2),
        b.paymentStatus.toUpperCase(),
        `"${(b.notes || "").replace(/"/g, '""')}"`,
      ]);
      const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `purchase_sales_bills_${todayStr}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast("Bills register exported to CSV.", "success");
      return;
    }

    if (filteredOrders.length === 0) return;
    const headers = [
      "Type",
      "Order Number",
      "Order Date",
      "Expected Delivery",
      "Party Name",
      "Party GSTIN",
      "Primary Firm",
      "Completing Firms",
      "Ordered Qty",
      "Completed Qty",
      "Remaining Qty",
      "Unit",
      "Subtotal (INR)",
      "GST (INR)",
      "Grand Total (INR)",
      "Order Status",
      "Payment Status",
    ];
    const rows = filteredOrders.map((o) => {
      const p = computeOrderProgress(o);
      const firmSummary =
        o.allocations.length > 0
          ? o.allocations.map((a) => `${a.firmName}: ${formatQty(a.quantity)} ${p.unit}`).join(" | ")
          : "Pending";
      return [
        o.orderType.toUpperCase(),
        `"${o.orderNumber.replace(/"/g, '""')}"`,
        o.orderDate,
        o.expectedDeliveryDate || "",
        `"${o.partyName.replace(/"/g, '""')}"`,
        o.partyGstin || "",
        `"${o.primaryFirmName.replace(/"/g, '""')}"`,
        `"${firmSummary.replace(/"/g, '""')}"`,
        p.orderedQty,
        p.completedQty,
        p.remainingQty,
        p.unit,
        o.subtotal.toFixed(2),
        o.taxAmount.toFixed(2),
        o.totalAmount.toFixed(2),
        p.derivedStatus.toUpperCase(),
        o.paymentStatus.toUpperCase(),
      ];
    });
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `purchase_sales_orders_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Orders ledger exported to CSV.", "success");
  };

  return (
    <div className="w-full space-y-4" id="orders-management-root">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl border flex items-center gap-2.5 text-xs font-medium animate-fade-in ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : toast.type === "error"
              ? "bg-rose-50 text-rose-900 border-rose-200"
              : toast.type === "warning"
              ? "bg-amber-50 text-amber-900 border-amber-200"
              : "bg-white text-slate-800 border-slate-200"
          }`}
        >
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Row: Title + Firms Selector Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-950">
                  Purchase &amp; Sales Orders
                </h1>
                {loadingCloud ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Syncing
                  </span>
                ) : cloudSynced ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    Cloud SQL
                  </span>
                ) : tablesMissingFallback && user ? (
                  <span
                    className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
                    title="Run drizzle-kit push to enable Cloud SQL persistence for Orders; saved locally for now"
                  >
                    Local Fallback (Push SQL Schema)
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200">
                    Local Storage
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Orders vs Bills Sub-Tab Switcher */}
            <div className="flex bg-slate-100/90 p-0.5 rounded-xl text-xs font-semibold gap-0.5 mr-1">
              <button
                type="button"
                onClick={() => setSubTab("orders")}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all ${
                  subTab === "orders"
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
                <span>Orders</span>
                <span className="font-mono text-[10px] px-1.5 py-0 rounded-full bg-slate-100 text-slate-700">
                  {orders.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab("bills")}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all ${
                  subTab === "bills"
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Receipt className="w-3.5 h-3.5 text-amber-600" />
                <span>Bills</span>
                <span className="font-mono text-[10px] px-1.5 py-0 rounded-full bg-slate-100 text-slate-700">
                  {bills.length}
                </span>
              </button>
            </div>

            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingBill(null);
                    setPrelinkedOrderForBill(null);
                    setShowBillModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>+ Log Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOrder(null);
                    setPromptUploadOnOpen(true);
                    setShowEntryModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload PO/SO</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOrder(null);
                    setPromptUploadOnOpen(false);
                    setShowEntryModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New PO / SO</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowFirmsModal(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Firms ({firms.length})</span>
            </button>
          </div>
        </div>

        {/* Multi-Firm Filter Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Filter by Firm:
          </span>
          <button
            type="button"
            onClick={() => setSelectedFirmId("all")}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              selectedFirmId === "all"
                ? "bg-slate-950 text-white border-slate-950 shadow-2xs"
                : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            All Firms ({orders.length})
          </button>
          {firms.map((firm) => {
            const cls = getFirmColorClasses(firm.color);
            const st = firmStatsMap.get(firm.id) || { ordersCount: 0, completedValue: 0 };
            const isSelected = selectedFirmId === firm.id;
            return (
              <button
                key={firm.id}
                type="button"
                onClick={() => setSelectedFirmId(isSelected ? "all" : firm.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected ? cls.active : cls.pill
                }`}
                title={`${firm.name} — ${st.ordersCount} orders (${formatINR(st.completedValue)})`}
              >
                <span>{firm.name}</span>
                <span className="font-mono text-[10px] opacity-80">({st.ordersCount})</span>
              </button>
            );
          })}
        </div>

        {/* 4 Interactive KPI Mini-Cards */}
        {subTab === "orders" ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div
              onMouseEnter={() => setHoveredKpi("po")}
              onMouseLeave={() => setHoveredKpi((k) => (k === "po" ? null : k))}
              onClick={() => setTypeFilter((t) => (t === "purchase" ? "all" : "purchase"))}
              className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer ${
                hoveredKpi === "po"
                  ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
                  : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <ShoppingBag className="w-3 h-3 text-indigo-600" />
                  Purchase Orders
                </span>
                <span className="font-mono text-indigo-700 normal-case">{metrics.poOpenCount} open</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-mono font-bold text-slate-950">{metrics.poCount}</span>
                <span className="text-xs font-mono font-semibold text-indigo-700">
                  {formatINR(metrics.poValue)}
                </span>
              </div>
            </div>

            <div
              onMouseEnter={() => setHoveredKpi("so")}
              onMouseLeave={() => setHoveredKpi((k) => (k === "so" ? null : k))}
              onClick={() => setTypeFilter((t) => (t === "sales" ? "all" : "sales"))}
              className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer ${
                hoveredKpi === "so"
                  ? "bg-white border-emerald-400 ring-2 ring-emerald-500/15 shadow-md -translate-y-0.5"
                  : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-emerald-600" />
                  Sales Orders
                </span>
                <span className="font-mono text-emerald-700 normal-case">{metrics.soOpenCount} open</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-mono font-bold text-slate-950">{metrics.soCount}</span>
                <span className="text-xs font-mono font-semibold text-emerald-700">
                  {formatINR(metrics.soValue)}
                </span>
              </div>
            </div>

            <div
              onMouseEnter={() => setHoveredKpi("split")}
              onMouseLeave={() => setHoveredKpi((k) => (k === "split" ? null : k))}
              onClick={() => setStatusFilter((s) => (s === "partial" ? "all" : "partial"))}
              className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer ${
                hoveredKpi === "split"
                  ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-md -translate-y-0.5"
                  : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <Split className="w-3 h-3 text-indigo-600" />
                  Fulfillment
                </span>
                <span className="font-mono text-slate-600 normal-case">
                  {metrics.splitOrderCount} multi-firm
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-mono font-bold text-slate-950">
                  {metrics.fulfillmentPct.toFixed(0)}%
                </span>
                <span className="text-[11px] font-mono text-slate-500">qty completed</span>
              </div>
            </div>

            <div
              onMouseEnter={() => setHoveredKpi("due")}
              onMouseLeave={() => setHoveredKpi((k) => (k === "due" ? null : k))}
              onClick={() => setSubTab("bills")}
              className={`rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer ${
                hoveredKpi === "due"
                  ? "bg-white border-amber-400 ring-2 ring-amber-500/15 shadow-md -translate-y-0.5"
                  : "border-slate-200/80 bg-slate-50/55 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span className="flex items-center gap-1">
                  <Receipt className="w-3 h-3 text-amber-600" />
                  Bills &amp; Due
                </span>
                <span className="font-mono text-amber-700 normal-case">{bills.length} bills</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-xl font-mono font-bold ${
                    metrics.overdueCount > 0 ? "text-rose-600" : "text-slate-950"
                  }`}
                >
                  {metrics.overdueCount}
                </span>
                <span className="text-[11px] font-mono text-slate-500">overdue · click bills ↗</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Purchase Bills</span>
                <span className="font-mono text-indigo-700 normal-case">{billMetrics.purchaseCount} bills</span>
              </div>
              <div className="text-lg font-mono font-bold text-indigo-700">
                {formatINR(billMetrics.purchaseValue)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Sales Bills</span>
                <span className="font-mono text-emerald-700 normal-case">{billMetrics.salesCount} bills</span>
              </div>
              <div className="text-lg font-mono font-bold text-emerald-700">
                {formatINR(billMetrics.salesValue)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Unpaid / Pending</span>
                <span className="font-mono text-amber-700 normal-case">{billMetrics.unpaidCount} bills</span>
              </div>
              <div className="text-lg font-mono font-bold text-amber-800">
                {formatINR(billMetrics.unpaidValue)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Tracked to Orders</span>
                <span className="font-mono text-slate-600 normal-case">PO / SO linked</span>
              </div>
              <div className="text-lg font-mono font-bold text-slate-950">
                {billMetrics.linkedCount} / {filteredBills.length}
              </div>
            </div>
          </div>
        )}

        {/* Hover Telemetry Strip */}
        <div className="min-h-[26px] px-3 py-1 rounded-xl bg-slate-50/85 border border-slate-200/60 flex items-center text-[11px] text-slate-600 font-mono truncate">
          {hoveredKpi === "po" &&
            `Purchase Orders: ${metrics.poCount} total (${metrics.poOpenCount} open) · Total PO value ${formatINR(metrics.poValue)} · Click to toggle PO filter`}
          {hoveredKpi === "so" &&
            `Sales Orders: ${metrics.soCount} total (${metrics.soOpenCount} open) · Total SO value ${formatINR(metrics.soValue)} · Click to toggle SO filter`}
          {hoveredKpi === "split" &&
            `Multi-Firm Execution: ${metrics.fulfillmentPct.toFixed(1)}% of ordered quantity completed · ${metrics.splitOrderCount} orders split across 2+ firms`}
          {hoveredKpi === "due" &&
            `Tracking: ${metrics.overdueCount} orders past expected delivery date · ${metrics.unpaidCount} orders pending payment settlement`}
          {!hoveredKpi &&
            "Upload a PDF/Image PO or SO for automatic extraction, or split completion across any of your firms"}
        </div>
      </div>

      {/* Filters & Orders / Bills Ledger Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex bg-slate-100/90 p-0.5 rounded-xl text-xs font-semibold gap-0.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "purchase", label: subTab === "bills" ? "Purchase Bills" : "Purchase (PO)" },
                  { id: "sales", label: subTab === "bills" ? "Sales Bills" : "Sales (SO)" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    typeFilter === t.id
                      ? "bg-white text-slate-950 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {subTab === "orders" ? (
              <div className="flex bg-slate-100/90 p-0.5 rounded-xl text-xs font-semibold gap-0.5">
                {(
                  [
                    { id: "all", label: "All Status" },
                    { id: "pending", label: "Pending" },
                    { id: "partial", label: "Partial" },
                    { id: "completed", label: "Completed" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                      statusFilter === st.id
                        ? "bg-white text-slate-950 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex bg-slate-100/90 p-0.5 rounded-xl text-xs font-semibold gap-0.5">
                {(
                  [
                    { id: "all", label: "All Payment" },
                    { id: "unpaid", label: "Unpaid" },
                    { id: "partial", label: "Partial" },
                    { id: "paid", label: "Paid" },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentFilter(pm.id)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                      paymentFilter === pm.id
                        ? "bg-white text-slate-950 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label="From Date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="text-xs px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 font-mono text-slate-800"
            />
            <input
              type="date"
              aria-label="To Date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="text-xs px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 font-mono text-slate-800"
            />
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={subTab === "bills" ? "Search bill #, order #, party..." : "Search PO/SO, party, item..."}
                className="pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 w-44 sm:w-52"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={subTab === "bills" ? filteredBills.length === 0 : filteredOrders.length === 0}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {subTab === "orders" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3.5">Order &amp; Date</th>
                <th className="py-3 px-3">Party / GSTIN</th>
                <th className="py-3 px-3">Primary Firm</th>
                <th className="py-3 px-3">Items &amp; Total</th>
                <th className="py-3 px-3 min-w-[230px]">Completing Firms &amp; Progress</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map((order) => {
                const prog = computeOrderProgress(order);
                const isOverdue =
                  Boolean(order.expectedDeliveryDate) &&
                  order.expectedDeliveryDate! < todayStr &&
                  prog.derivedStatus !== "completed" &&
                  prog.derivedStatus !== "cancelled";
                const primaryFirmObj = firms.find(
                  (f) => f.id === order.primaryFirmId || f.name === order.primaryFirmName
                );
                const primaryCls = getFirmColorClasses(primaryFirmObj?.color);

                return (
                  <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            order.orderType === "purchase"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {order.orderType === "purchase" ? "PO" : "SO"}
                        </span>
                        <span className="font-mono font-bold text-slate-900">{order.orderNumber}</span>
                        {order.attachmentName && (
                          <span
                            title={`Attached: ${order.attachmentName}`}
                            className="text-indigo-600"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1">
                        {order.orderDate}
                        {order.expectedDeliveryDate && (
                          <span className={isOverdue ? "text-rose-600 font-semibold" : ""}>
                            {" "}
                            · Due {order.expectedDeliveryDate}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{order.partyName}</div>
                      {order.partyGstin && (
                        <div className="text-[10px] font-mono text-slate-500">{order.partyGstin}</div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${primaryCls.pill}`}>
                        {order.primaryFirmName}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800 max-w-[200px] truncate" title={order.items.map((i) => i.itemName).join(", ")}>
                        {order.items[0]?.itemName || "—"}
                        {order.items.length > 1 && (
                          <span className="text-slate-400"> +{order.items.length - 1} more</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 font-mono text-[11px]">
                        <span className="font-bold text-slate-950">{formatINR(order.totalAmount)}</span>
                        <span
                          className={`px-1.5 py-0 rounded text-[10px] uppercase font-bold ${
                            order.paymentStatus === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : order.paymentStatus === "partial"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {order.paymentStatus}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="font-semibold text-slate-800">
                            {formatQty(prog.completedQty)} / {formatQty(prog.orderedQty)} {prog.unit}
                          </span>
                          <span className="text-slate-500">{prog.percent.toFixed(0)}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              prog.derivedStatus === "completed"
                                ? "bg-emerald-600"
                                : prog.derivedStatus === "partial"
                                ? "bg-indigo-600"
                                : "bg-slate-300"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(4, prog.percent))}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {order.allocations.length > 0 ? (
                            order.allocations.map((alloc) => {
                              const f = firms.find(
                                (x) => x.id === alloc.firmId || x.name === alloc.firmName
                              );
                              const cls = getFirmColorClasses(f?.color);
                              return (
                                <span
                                  key={alloc.id}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${cls.pill}`}
                                >
                                  {f?.shortCode || alloc.firmName}: {formatQty(alloc.quantity)} {prog.unit}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] text-slate-400">No firm assigned yet</span>
                          )}
                        </div>
                        {(() => {
                          const linkedBills = billsByOrderId.get(order.id) || [];
                          if (linkedBills.length === 0) return null;
                          const billedTotal = linkedBills.reduce((s, b) => s + (b.totalAmount || 0), 0);
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery(order.orderNumber);
                                setSubTab("bills");
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded cursor-pointer"
                              title="Click to inspect linked bills in Bills tab"
                            >
                              <Receipt className="w-2.5 h-2.5" />
                              <span>
                                {linkedBills.length} {linkedBills.length === 1 ? "bill" : "bills"} ·{" "}
                                {formatINR(billedTotal)}
                              </span>
                            </button>
                          );
                        })()}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {prog.derivedStatus === "completed" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                      ) : isOverdue ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Overdue
                        </span>
                      ) : prog.derivedStatus === "partial" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                          <Split className="w-3 h-3" /> Partial
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBill(null);
                                setPrelinkedOrderForBill(order);
                                setShowBillModal(true);
                              }}
                              className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Log Purchase or Sales Bill against this order"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>+ Bill</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setFulfillingOrder(order)}
                              className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Complete or split order across firms"
                            >
                              <Building2 className="w-3 h-3" />
                              <span>{prog.derivedStatus === "completed" ? "Firms" : "Complete"}</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setSharingOrder(order)}
                          className="px-2 py-1 rounded-lg bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 border border-emerald-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Share order confirmation on WhatsApp"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingOrder(order)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                          title="View / Print / Attachment"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingOrder(order);
                                setPromptUploadOnOpen(false);
                                setShowEntryModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                              title="Edit order"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setOrderToDelete(order)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete order"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400 font-mono">
                    No Purchase or Sales Orders match your current filters. Click &ldquo;New PO / SO&rdquo; or &ldquo;Upload PO/SO&rdquo; to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3.5">Bill # &amp; Date</th>
                <th className="py-3 px-3">Tracked Order</th>
                <th className="py-3 px-3">Firm</th>
                <th className="py-3 px-3">Party / GSTIN</th>
                <th className="py-3 px-3 text-right">Billed Qty</th>
                <th className="py-3 px-3 text-right">Bill Amount (Taxable + GST)</th>
                <th className="py-3 px-3">Payment</th>
                <th className="py-3 px-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBills.map((bill) => {
                const firmObj = firms.find(
                  (f) => f.id === bill.firmId || f.name === bill.firmName
                );
                const firmCls = getFirmColorClasses(firmObj?.color);
                const linkedOrderObj = bill.linkedOrderId
                  ? orders.find((o) => o.id === bill.linkedOrderId)
                  : undefined;

                return (
                  <tr key={bill.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            bill.billType === "purchase"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {bill.billType === "purchase" ? "PB" : "SB"}
                        </span>
                        <span className="font-mono font-bold text-slate-900">{bill.billNumber}</span>
                        {bill.attachmentName && (
                          <span title={`Attached: ${bill.attachmentName}`} className="text-amber-600">
                            <FileText className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">{bill.billDate}</div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {linkedOrderObj ? (
                        <button
                          type="button"
                          onClick={() => setViewingOrder(linkedOrderObj)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-mono text-[11px] font-bold cursor-pointer"
                          title="Inspect linked PO / SO"
                        >
                          <Link2 className="w-3 h-3" />
                          <span>{linkedOrderObj.orderNumber}</span>
                        </button>
                      ) : bill.linkedOrderNumber ? (
                        <span className="font-mono text-[11px] text-slate-600">{bill.linkedOrderNumber}</span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Direct Bill</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${firmCls.pill}`}>
                        {bill.firmName}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{bill.partyName}</div>
                      {bill.partyGstin && (
                        <div className="text-[10px] font-mono text-slate-500">{bill.partyGstin}</div>
                      )}
                      {bill.notes && (
                        <div className="text-[10px] text-slate-500 truncate max-w-[200px]" title={bill.notes}>
                          {bill.notes}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatQty(bill.quantity)} <span className="text-[10px] text-slate-500">{bill.unit}</span>
                    </td>

                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                      <div className="font-bold text-slate-950">{formatINR(bill.totalAmount)}</div>
                      <div className="text-[10px] text-slate-500">
                        {formatINR(bill.subtotal)} + {formatINR(bill.taxAmount)} GST
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleBillPayment(bill)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border cursor-pointer disabled:cursor-default ${
                          bill.paymentStatus === "paid"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : bill.paymentStatus === "partial"
                            ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                            : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                        }`}
                        title="Click to toggle Paid / Unpaid"
                      >
                        {bill.paymentStatus}
                      </button>
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      {canEdit && (
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBill(bill);
                              setPrelinkedOrderForBill(null);
                              setShowBillModal(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                            title="Edit bill"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setBillToDelete(bill)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete bill"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredBills.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-slate-400 font-mono">
                    No Purchase or Sales Bills match your current filters. Click &ldquo;+ Log Bill&rdquo; to enter a bill.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Modals */}
      <FirmsManagerModal
        isOpen={showFirmsModal}
        firms={firms}
        canEdit={canEdit}
        onClose={() => setShowFirmsModal(false)}
        onAddFirm={handleAddFirm}
        onUpdateFirm={handleUpdateFirm}
        onDeleteFirm={handleDeleteFirm}
      />

      <OrderEntryModal
        isOpen={showEntryModal}
        initialUploadPrompt={promptUploadOnOpen}
        editingOrder={editingOrder}
        firms={firms}
        canEdit={canEdit}
        onClose={() => {
          setShowEntryModal(false);
          setEditingOrder(null);
          setPromptUploadOnOpen(false);
        }}
        onSaveOrder={handleSaveOrder}
      />

      <OrderFulfillModal
        order={fulfillingOrder}
        firms={firms}
        canEdit={canEdit}
        onClose={() => setFulfillingOrder(null)}
        onSaveAllocations={handleSaveAllocations}
      />

      <OrderDetailModal
        order={viewingOrder}
        firms={firms}
        onClose={() => setViewingOrder(null)}
        onShareWhatsApp={(o) => setSharingOrder(o)}
      />

      <WhatsAppShareModal
        order={sharingOrder}
        onClose={() => setSharingOrder(null)}
        onCopied={(msg) => showToast(msg, "success")}
      />

      <BillEntryModal
        isOpen={showBillModal}
        editingBill={editingBill}
        prelinkedOrder={prelinkedOrderForBill}
        firms={firms}
        orders={orders}
        canEdit={canEdit}
        onClose={() => {
          setShowBillModal(false);
          setEditingBill(null);
          setPrelinkedOrderForBill(null);
        }}
        onSaveBill={handleSaveBill}
      />

      {billToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setBillToDelete(null);
          }}
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Delete Bill {billToDelete.billNumber}?
            </h4>
            <p className="text-xs text-slate-600">
              This will remove {billToDelete.billType === "purchase" ? "Purchase Bill" : "Sales Bill"}{" "}
              <strong>{billToDelete.billNumber}</strong> ({formatINR(billToDelete.totalAmount)}) and any fulfillment synced from it.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBillToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteBill}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {orderToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setOrderToDelete(null);
          }}
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Delete Order {orderToDelete.orderNumber}?
            </h4>
            <p className="text-xs text-slate-600">
              This will permanently remove the {orderToDelete.orderType === "purchase" ? "Purchase Order" : "Sales Order"} for{" "}
              <strong>{orderToDelete.partyName}</strong> ({formatINR(orderToDelete.totalAmount)}).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteOrder}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
