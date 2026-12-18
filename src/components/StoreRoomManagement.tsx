import React, { useState, useEffect, useMemo, useCallback } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  Boxes,
  Search,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Database,
  FolderPlus,
  Info,
  FileSpreadsheet,
  Sun,
  Moon,
  PackageCheck,
  RefreshCw,
} from "lucide-react";
import {
  Shelf,
  SpreadsheetRow,
  StockBalanceRow,
  StoreEntry,
  StoreName,
  StoreSummaryMetrics,
} from "./store/types";
import {
  INITIAL_DEFAULT_ITEMS,
  INITIAL_DEFAULT_SHELVES,
  STORAGE_KEY_ITEMS,
  STORAGE_KEY_MIGRATED,
  STORAGE_KEY_SHELVES,
  STORAGE_KEY_THEME,
  formatToDDMMYY,
  normalizeStoreName,
  normalizeToISO,
  normalizeUnitDisplay,
} from "./store/utils";
import { StoreEntriesGrid } from "./store/StoreEntriesGrid";
import { StoreStockSummary } from "./store/StoreStockSummary";
import { StoreRecordsTable } from "./store/StoreRecordsTable";
import { StoreShelvesTab } from "./store/StoreShelvesTab";
import { StorePrintModal } from "./store/StorePrintModal";
import { StoreBackupModal } from "./store/StoreBackupModal";
import { StoreModals } from "./store/StoreModals";

export type { StoreName, Shelf, StoreEntry, SpreadsheetRow };
export { formatToDDMMYY, normalizeDateInput, normalizeToISO, normalizeStoreName } from "./store/utils";

interface StoreRoomManagementProps {
  user?: FirebaseUser | null;
  canEdit?: boolean;
  isCollaborative?: boolean;
  ownerEmail?: string;
}

function loadLocalShelves(): Shelf[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_SHELVES);
    const migrated = localStorage.getItem(STORAGE_KEY_MIGRATED);
    if (stored && migrated) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((s: Shelf) => ({
          ...s,
          store: normalizeStoreName(s.store),
        }));
      }
    }
  } catch (e) {
    console.error("Failed to load shelves from localStorage:", e);
  }
  localStorage.setItem(STORAGE_KEY_SHELVES, JSON.stringify(INITIAL_DEFAULT_SHELVES));
  return INITIAL_DEFAULT_SHELVES;
}

function loadLocalItems(): StoreEntry[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_ITEMS);
    const migrated = localStorage.getItem(STORAGE_KEY_MIGRATED);
    if (stored && migrated) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed.map((i: StoreEntry) => ({
          ...i,
          store: normalizeStoreName(i.store),
          unit: normalizeUnitDisplay(i.unit),
        }));
      }
    }
  } catch (e) {
    console.error("Failed to load items from localStorage:", e);
  }
  localStorage.setItem(STORAGE_KEY_MIGRATED, "true");
  localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(INITIAL_DEFAULT_ITEMS));
  return INITIAL_DEFAULT_ITEMS;
}

export function StoreRoomManagement({
  user = null,
  canEdit = true,
}: StoreRoomManagementProps) {
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const todayDDMMYY = useMemo(() => formatToDDMMYY(todayStr), [todayStr]);

  // Theme mode
  const [themeMode, setThemeMode] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === "dark") return "dark";
    } catch {
      // default
    }
    return "light";
  });

  const toggleTheme = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, next);
    } catch {
      // ignore
    }
  };

  const isLight = themeMode === "light";

  // -------------------------------------------------------------
  // PERSISTED DATA STATE (Cloud SQL when signed in, localStorage fallback otherwise)
  // -------------------------------------------------------------
  const [shelves, setShelves] = useState<Shelf[]>(() => (user ? [] : loadLocalShelves()));
  const [items, setItems] = useState<StoreEntry[]>(() => (user ? [] : loadLocalItems()));
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "warning" | "info" } | null>(null);
  const showToast = useCallback((message: string, type: "success" | "error" | "warning" | "info" = "info") => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const getAuthHeaders = useCallback(async () => {
    if (!user) return null;
    const token = await user.getIdToken();
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }, [user]);

  // Fetch from PostgreSQL when authenticated, or load localStorage when signed out
  useEffect(() => {
    if (!user) {
      setShelves(loadLocalShelves());
      setItems(loadLocalItems());
      return;
    }

    let cancelled = false;
    const fetchCloudStoreData = async () => {
      setSyncingCloud(true);
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;

        const [resShelves, resEntries] = await Promise.all([
          fetch("/api/store/shelves", { headers }),
          fetch("/api/store/entries", { headers }),
        ]);

        if (!resShelves.ok || !resEntries.ok) {
          throw new Error("Failed to load Store Room data from Cloud SQL");
        }

        const [shelvesData, entriesData] = await Promise.all([
          resShelves.json(),
          resEntries.json(),
        ]);

        if (!cancelled) {
          setShelves(
            Array.isArray(shelvesData)
              ? shelvesData.map((s: Shelf) => ({ ...s, store: normalizeStoreName(s.store) }))
              : []
          );
          setItems(
            Array.isArray(entriesData)
              ? entriesData.map((i: StoreEntry) => ({
                  ...i,
                  store: normalizeStoreName(i.store),
                  unit: normalizeUnitDisplay(i.unit),
                }))
              : []
          );
        }
      } catch (err: any) {
        console.error("Store Room Cloud SQL sync failed:", err);
        if (!cancelled) {
          showToast(err.message || "Failed to sync Store Room with Cloud SQL.", "error");
        }
      } finally {
        if (!cancelled) {
          setSyncingCloud(false);
        }
      }
    };

    fetchCloudStoreData();
    return () => {
      cancelled = true;
    };
  }, [user, getAuthHeaders, showToast]);

  // Persist to localStorage ONLY when unauthenticated
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEY_SHELVES, JSON.stringify(shelves));
    } catch (e) {
      console.error("Failed to save shelves to localStorage:", e);
    }
  }, [shelves, user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch (e) {
      console.error("Failed to save items to localStorage:", e);
    }
  }, [items, user]);

  // -------------------------------------------------------------
  // NAVIGATION SUB-TABS
  // -------------------------------------------------------------
  const [subTab, setSubTab] = useState<"entries" | "stock" | "search" | "shelves">("entries");

  // Modals state
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showResetStoreModal, setShowResetStoreModal] = useState(false);
  const [showCreateShelfModal, setShowCreateShelfModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<StoreEntry | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<StoreEntry | null>(null);
  const [shelfToDelete, setShelfToDelete] = useState<Shelf | null>(null);

  // Escape key closes modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPrintModal(false);
        setShowBackupModal(false);
        setShowResetStoreModal(false);
        setShowCreateShelfModal(false);
        setEditingRecord(null);
        setRecordToDelete(null);
        setShelfToDelete(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // -------------------------------------------------------------
  // AGGREGATED STOCK BALANCES & UNIT-SAFE METRICS
  // -------------------------------------------------------------

  // Stock per (Store, Product, Unit) for quick Outward validation in Spreadsheet Mode
  const currentStockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const normProd = item.productName.trim().toLowerCase();
      const normUnit = item.unit.trim().toLowerCase();
      const key = `${item.store}::${normProd}::${normUnit}`;
      const prevQty = map.get(key) ?? 0;
      map.set(key, item.type === "inward" ? prevQty + (item.quantity || 0) : prevQty - (item.quantity || 0));
    }
    return map;
  }, [items]);

  // Stock per (Store, Shelf, Product Name, Unit) for Current Stock Summary view
  const stockBalanceRows: StockBalanceRow[] = useMemo(() => {
    const shelfById = new Map<string, Shelf>(shelves.map((s) => [s.id, s]));
    const map = new Map<string, StockBalanceRow>();

    for (const item of items) {
      const normProd = item.productName.trim().toLowerCase();
      const normUnit = item.unit.trim().toLowerCase();
      const shelfKey = item.shelfId || item.shelfCode || "gen";
      const key = `${item.store}::${shelfKey}::${normProd}::${normUnit}`;
      const resolvedShelfCode = shelfById.get(item.shelfId)?.code || item.shelfCode || `${item.store} - General`;
      const isoDate = normalizeToISO(item.date) || item.date;

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          store: item.store,
          shelfId: item.shelfId,
          shelfCode: resolvedShelfCode,
          productName: item.productName.trim(),
          unit: normalizeUnitDisplay(item.unit),
          totalInward: item.type === "inward" ? item.quantity : 0,
          totalOutward: item.type === "outward" ? item.quantity : 0,
          balance: item.type === "inward" ? item.quantity : -item.quantity,
          entryCount: 1,
          lastMovementDate: isoDate,
        });
      } else {
        if (item.type === "inward") {
          existing.totalInward += item.quantity;
          existing.balance += item.quantity;
        } else {
          existing.totalOutward += item.quantity;
          existing.balance -= item.quantity;
        }
        existing.entryCount += 1;
        if (isoDate > existing.lastMovementDate) {
          existing.lastMovementDate = isoDate;
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.store !== b.store) return a.store.localeCompare(b.store);
      return a.productName.localeCompare(b.productName);
    });
  }, [items, shelves]);

  const summaryMetrics: StoreSummaryMetrics = useMemo(() => {
    const unitBalances: Record<string, number> = {};
    const storeStats: StoreSummaryMetrics["storeStats"] = {
      "Store A": { recordCount: 0, activeSkus: 0, unitBalances: {} },
      "Store B": { recordCount: 0, activeSkus: 0, unitBalances: {} },
      "Store C": { recordCount: 0, activeSkus: 0, unitBalances: {} },
    };

    for (const item of items) {
      storeStats[item.store].recordCount += 1;
    }

    let activeSkusCount = 0;
    let lowOrZeroStockCount = 0;

    for (const row of stockBalanceRows) {
      if (row.balance > 0) {
        activeSkusCount += 1;
        storeStats[row.store].activeSkus += 1;
      } else {
        lowOrZeroStockCount += 1;
      }
      unitBalances[row.unit] = (unitBalances[row.unit] || 0) + row.balance;
      storeStats[row.store].unitBalances[row.unit] =
        (storeStats[row.store].unitBalances[row.unit] || 0) + row.balance;
    }

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const addedThisWeekByUnit: Record<string, number> = {};
    const removedThisWeekByUnit: Record<string, number> = {};
    let inwardBatchesCount = 0;
    let outwardLogsCount = 0;

    for (const item of items) {
      const iso = normalizeToISO(item.date);
      if (iso < sevenDaysAgo) continue;
      const unit = normalizeUnitDisplay(item.unit);
      if (item.type === "inward") {
        inwardBatchesCount += 1;
        addedThisWeekByUnit[unit] = (addedThisWeekByUnit[unit] || 0) + item.quantity;
      } else {
        outwardLogsCount += 1;
        removedThisWeekByUnit[unit] = (removedThisWeekByUnit[unit] || 0) + item.quantity;
      }
    }

    return {
      totalRecords: items.length,
      activeSkusCount,
      totalTrackedSkus: stockBalanceRows.length,
      lowOrZeroStockCount,
      unitBalances,
      storeStats,
      addedThisWeekByUnit,
      inwardBatchesCount,
      removedThisWeekByUnit,
      outwardLogsCount,
    };
  }, [items, stockBalanceRows]);

  const knownProductNames = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.productName.trim()) {
        set.add(item.productName.trim());
      }
    }
    return Array.from(set).sort();
  }, [items]);

  // -------------------------------------------------------------
  // SPREADSHEET MODE ("Make Entries")
  // -------------------------------------------------------------
  const [entryMode, setEntryMode] = useState<"inward" | "outward">("inward");

  const createBlankRow = useCallback(
    (defaultStore: StoreName = "Store A"): SpreadsheetRow => {
      const storeShelves = shelves.filter((s) => s.store === defaultStore);
      return {
        rowId: `r-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        date: todayDDMMYY,
        store: defaultStore,
        shelfId: storeShelves.length > 0 ? storeShelves[0].id : "",
        productName: "",
        quantity: "",
        unit: "Pcs",
        personName: "",
        remarks: "",
      };
    },
    [shelves, todayDDMMYY]
  );

  const [spreadsheetRows, setSpreadsheetRows] = useState<SpreadsheetRow[]>(() => [
    createBlankRow("Store A"),
    createBlankRow("Store B"),
    createBlankRow("Store C"),
  ]);

  // Keep empty shelfId synchronized when Cloud SQL shelves finish loading
  useEffect(() => {
    if (shelves.length === 0) return;
    setSpreadsheetRows((prev) =>
      prev.map((row) => {
        const hasValidShelf = shelves.some((s) => s.id === row.shelfId && s.store === row.store);
        if (hasValidShelf) return row;
        const firstMatch = shelves.find((s) => s.store === row.store);
        return firstMatch ? { ...row, shelfId: firstMatch.id } : row;
      })
    );
  }, [shelves]);

  const handleUpdateRow = (rowId: string, field: keyof SpreadsheetRow, value: string) => {
    setSpreadsheetRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const updated = { ...r, [field]: value };
        if (field === "store") {
          const matchingShelves = shelves.filter((s) => s.store === value);
          updated.shelfId = matchingShelves.length > 0 ? matchingShelves[0].id : "";
        }
        return updated;
      })
    );
  };

  const handleAddRow = () => {
    const lastRow = spreadsheetRows[spreadsheetRows.length - 1];
    setSpreadsheetRows((prev) => [...prev, createBlankRow(lastRow ? lastRow.store : "Store A")]);
  };

  const handleAddFiveRows = () => {
    const lastRow = spreadsheetRows[spreadsheetRows.length - 1];
    const initialStore = lastRow ? lastRow.store : "Store A";
    const newRows = Array.from({ length: 5 }).map(() => createBlankRow(initialStore));
    setSpreadsheetRows((prev) => [...prev, ...newRows]);
  };

  const handleDeleteRow = (rowId: string) => {
    if (spreadsheetRows.length <= 1) {
      setSpreadsheetRows([createBlankRow()]);
      return;
    }
    setSpreadsheetRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleClearAllRows = () => {
    setSpreadsheetRows([createBlankRow(), createBlankRow()]);
    showToast("Spreadsheet cleared.", "info");
  };

  const handleBatchSaveEntries = async () => {
    if (!canEdit) {
      showToast("Access Denied: View-only users cannot save entries.", "warning");
      return;
    }

    const validRows: StoreEntry[] = [];
    const errors: string[] = [];

    spreadsheetRows.forEach((row, idx) => {
      if (!row.productName.trim() && !row.quantity.trim() && !row.personName.trim() && !row.remarks.trim()) {
        return;
      }
      const rowNum = idx + 1;
      const qty = parseFloat(row.quantity);

      if (!row.productName.trim()) {
        errors.push(`Row #${rowNum}: Product Name is required.`);
        return;
      }
      if (isNaN(qty) || qty <= 0) {
        errors.push(`Row #${rowNum}: Quantity must be a positive number.`);
        return;
      }

      const shelf = shelves.find((s) => s.id === row.shelfId) || shelves.find((s) => s.store === row.store);
      const shelfCode = shelf ? shelf.code : `${row.store} - General`;
      const dateIso = normalizeToISO(row.date) || todayStr;

      validRows.push({
        id: `itm-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        type: entryMode,
        date: dateIso,
        store: row.store,
        shelfId: shelf ? shelf.id : "gen",
        shelfCode,
        productName: row.productName.trim(),
        quantity: qty,
        unit: normalizeUnitDisplay(row.unit),
        personName: row.personName.trim() || undefined,
        remarks: row.remarks.trim() || undefined,
        createdAt: new Date().toISOString(),
      });
    });

    if (errors.length > 0) {
      showToast(errors[0], "error");
      return;
    }

    if (validRows.length === 0) {
      showToast("No valid rows to save. Please fill in Product Name and Quantity.", "warning");
      return;
    }

    if (user) {
      setIsSaving(true);
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch("/api/store/entries/batch", {
          method: "POST",
          headers,
          body: JSON.stringify({ entries: validRows }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to save store entries to Cloud SQL");
        }
        const savedEntries: StoreEntry[] = Array.isArray(data) ? data : validRows;
        setItems((prev) => [...savedEntries, ...prev]);
        setSpreadsheetRows([createBlankRow("Store A"), createBlankRow("Store B"), createBlankRow("Store C")]);
        showToast(
          `Saved ${savedEntries.length} ${entryMode === "inward" ? "Inward (+)" : "Outward (-)"} entries to Cloud SQL!`,
          "success"
        );
      } catch (err: any) {
        console.error("Batch save failed:", err);
        showToast(err.message || "Failed to save entries to Cloud SQL.", "error");
      } finally {
        setIsSaving(false);
      }
    } else {
      setItems((prev) => [...validRows, ...prev]);
      setSpreadsheetRows([createBlankRow("Store A"), createBlankRow("Store B"), createBlankRow("Store C")]);
      showToast(
        `Saved ${validRows.length} ${entryMode === "inward" ? "Inward (+)" : "Outward (-)"} entries locally!`,
        "success"
      );
    }
  };

  // -------------------------------------------------------------
  // SEARCH RECORDS STATE & FILTERS
  // -------------------------------------------------------------
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStore, setFilterStore] = useState<string>("all");
  const [filterShelf, setFilterShelf] = useState<string>("all");
  const [filterType, setFilterType] = useState<"all" | "inward" | "outward">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filteredRecords = useMemo(() => {
    return items.filter((item) => {
      if (filterStore !== "all" && item.store !== filterStore) return false;
      if (filterShelf !== "all" && item.shelfId !== filterShelf) return false;
      if (filterType !== "all" && item.type !== filterType) return false;
      const itemIso = normalizeToISO(item.date);
      if (fromDate && itemIso && itemIso < fromDate) return false;
      if (toDate && itemIso && itemIso > toDate) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.productName.toLowerCase().includes(q);
        const matchesRemarks = item.remarks ? item.remarks.toLowerCase().includes(q) : false;
        const matchesPerson = item.personName ? item.personName.toLowerCase().includes(q) : false;
        const matchesShelf = item.shelfCode.toLowerCase().includes(q);
        const matchesUnit = item.unit.toLowerCase().includes(q);
        if (!matchesName && !matchesRemarks && !matchesPerson && !matchesShelf && !matchesUnit) {
          return false;
        }
      }
      return true;
    });
  }, [items, filterStore, filterShelf, filterType, fromDate, toDate, searchQuery]);

  // -------------------------------------------------------------
  // RECORD & SHELF CRUD HANDLERS (Cloud SQL + localStorage fallback)
  // -------------------------------------------------------------
  const handleSaveEditedRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord || !canEdit) return;

    const normalized: StoreEntry = {
      ...editingRecord,
      date: normalizeToISO(editingRecord.date) || editingRecord.date,
      unit: normalizeUnitDisplay(editingRecord.unit),
      personName: editingRecord.personName?.trim() || undefined,
      remarks: editingRecord.remarks?.trim() || undefined,
    };

    if (user) {
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch(`/api/store/entries/${normalized.id}`, {
          method: "PUT",
          headers,
          body: JSON.stringify(normalized),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update record");
        setItems((prev) => prev.map((item) => (item.id === normalized.id ? data : item)));
        setEditingRecord(null);
        showToast("Store record updated in Cloud SQL.", "success");
      } catch (err: any) {
        showToast(err.message || "Failed to update store record.", "error");
      }
    } else {
      setItems((prev) => prev.map((item) => (item.id === normalized.id ? normalized : item)));
      setEditingRecord(null);
      showToast("Store record updated successfully.", "success");
    }
  };

  const handleConfirmDeleteRecord = async () => {
    if (!recordToDelete || !canEdit) return;
    const targetId = recordToDelete.id;

    if (user) {
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch(`/api/store/entries/${targetId}`, {
          method: "DELETE",
          headers,
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to delete record");
        }
        setItems((prev) => prev.filter((item) => item.id !== targetId));
        setRecordToDelete(null);
        showToast("Record removed from Cloud SQL ledger.", "info");
      } catch (err: any) {
        showToast(err.message || "Failed to delete store record.", "error");
      }
    } else {
      setItems((prev) => prev.filter((item) => item.id !== targetId));
      setRecordToDelete(null);
      showToast("Record removed from ledger.", "info");
    }
  };

  const [newShelfStore, setNewShelfStore] = useState<StoreName>("Store A");
  const [newShelfCode, setNewShelfCode] = useState("");
  const [newShelfDesc, setNewShelfDesc] = useState("");

  const handleCreateShelfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!newShelfCode.trim()) {
      showToast("Shelf Code / Name is required.", "warning");
      return;
    }
    const newShelf: Shelf = {
      id: `sh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      store: newShelfStore,
      code: newShelfCode.trim(),
      description: newShelfDesc.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    if (user) {
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch("/api/store/shelves", {
          method: "POST",
          headers,
          body: JSON.stringify(newShelf),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create shelf");
        setShelves((prev) => [...prev, { ...data, store: normalizeStoreName(data.store) }]);
        setNewShelfCode("");
        setNewShelfDesc("");
        setShowCreateShelfModal(false);
        showToast(`Created shelf "${data.code}" in ${data.store} (Cloud SQL)!`, "success");
      } catch (err: any) {
        showToast(err.message || "Failed to create shelf.", "error");
      }
    } else {
      setShelves((prev) => [...prev, newShelf]);
      setNewShelfCode("");
      setNewShelfDesc("");
      setShowCreateShelfModal(false);
      showToast(`Created shelf "${newShelf.code}" in ${newShelf.store}!`, "success");
    }
  };

  const handleConfirmDeleteShelf = async () => {
    if (!shelfToDelete || !canEdit) return;
    const targetId = shelfToDelete.id;

    if (user) {
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch(`/api/store/shelves/${targetId}`, {
          method: "DELETE",
          headers,
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to delete shelf");
        }
        setShelves((prev) => prev.filter((s) => s.id !== targetId));
        setShelfToDelete(null);
        showToast("Shelf deleted from Cloud SQL.", "info");
      } catch (err: any) {
        showToast(err.message || "Failed to delete shelf.", "error");
      }
    } else {
      setShelves((prev) => prev.filter((s) => s.id !== targetId));
      setShelfToDelete(null);
      showToast("Shelf deleted.", "info");
    }
  };

  // Print Modal State
  const [printStore, setPrintStore] = useState<string>("All Stores");
  const [printDate, setPrintDate] = useState(todayStr);
  const [emptyRowCount, setEmptyRowCount] = useState<number>(22);

  const handleTriggerPrint = () => {
    try {
      window.focus();
      setTimeout(() => {
        window.print();
      }, 60);
    } catch (err) {
      console.error("Print trigger failed:", err);
      showToast("Print dialog could not open directly. Please use Ctrl + P / Cmd + P.", "warning");
    }
  };

  // Backup & Safety
  const [backupRestoreMessage, setBackupRestoreMessage] = useState<string | null>(null);

  const handleResetStoreRoomData = async () => {
    if (!canEdit) return;
    if (user) {
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch("/api/store/reset", {
          method: "POST",
          headers,
          body: JSON.stringify({ mode: "defaults" }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to reset Store Room");
        setShelves(data.shelves || []);
        setItems(data.items || []);
        setShowResetStoreModal(false);
        setShowBackupModal(false);
        showToast("Store Room reset to factory defaults in Cloud SQL!", "success");
      } catch (err: any) {
        showToast(err.message || "Failed to reset Store Room.", "error");
      }
    } else {
      setShelves(INITIAL_DEFAULT_SHELVES);
      setItems(INITIAL_DEFAULT_ITEMS);
      localStorage.setItem(STORAGE_KEY_SHELVES, JSON.stringify(INITIAL_DEFAULT_SHELVES));
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(INITIAL_DEFAULT_ITEMS));
      setShowResetStoreModal(false);
      setShowBackupModal(false);
      showToast("Store Room reset to clean factory defaults (Store A, Store B, Store C)!", "success");
    }
  };

  const handleClearAllItemsOnly = async () => {
    if (!canEdit) return;
    if (user) {
      try {
        const headers = await getAuthHeaders();
        if (!headers) return;
        const res = await fetch("/api/store/reset", {
          method: "POST",
          headers,
          body: JSON.stringify({ mode: "clear-items" }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to clear items");
        setItems([]);
        setShowResetStoreModal(false);
        setShowBackupModal(false);
        showToast("All Store Room items cleared in Cloud SQL. Shelf directory preserved.", "info");
      } catch (err: any) {
        showToast(err.message || "Failed to clear Store Room items.", "error");
      }
    } else {
      setItems([]);
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify([]));
      setShowResetStoreModal(false);
      setShowBackupModal(false);
      showToast("All Store Room items cleared. Shelf directory preserved.", "info");
    }
  };

  const handleExportBackup = () => {
    const backupData = {
      version: "2.5",
      system: "Bhagwati Udyog Store Room Management System",
      exportedAt: new Date().toISOString(),
      shelves,
      items,
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const dl = document.createElement("a");
    dl.setAttribute("href", dataStr);
    dl.setAttribute("download", `bhagwati_store_backup_${todayStr}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    showToast("Store database backup downloaded.", "success");
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupRestoreMessage(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed || !Array.isArray(parsed.shelves) || !Array.isArray(parsed.items)) {
          setBackupRestoreMessage("Invalid backup file structure. Ensure it has 'shelves' and 'items' arrays.");
          showToast("Invalid JSON file format.", "error");
          return;
        }

        const cleanShelves = parsed.shelves.map((s: Shelf) => ({
          ...s,
          store: normalizeStoreName(s.store),
        }));
        const cleanItems = parsed.items.map((i: StoreEntry) => ({
          ...i,
          store: normalizeStoreName(i.store),
          unit: normalizeUnitDisplay(i.unit),
        }));

        if (user) {
          const headers = await getAuthHeaders();
          if (!headers) return;
          const res = await fetch("/api/store/import", {
            method: "POST",
            headers,
            body: JSON.stringify({ shelves: cleanShelves, items: cleanItems }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Failed to import Store Room backup to Cloud SQL");
          setShelves(data.shelves || []);
          setItems(data.items || []);
          setBackupRestoreMessage(
            `Restored ${(data.shelves || []).length} shelves and ${(data.items || []).length} items to Cloud SQL!`
          );
          showToast("Store database restored to Cloud SQL!", "success");
        } else {
          setShelves(cleanShelves);
          setItems(cleanItems);
          setBackupRestoreMessage(`Successfully restored ${cleanShelves.length} shelves and ${cleanItems.length} items!`);
          showToast("Store database restored locally!", "success");
        }
      } catch (err: any) {
        setBackupRestoreMessage(err?.message || "Failed to parse backup JSON file.");
        showToast(err?.message || "JSON parsing error.", "error");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className={`w-full space-y-6 transition-colors duration-200 ${
        isLight ? "text-slate-900" : "text-[#E2E8F0]"
      }`}
      id="bhagwati-store-room-root"
    >
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-2.5 text-xs font-medium animate-fade-in ${
            toast.type === "success"
              ? isLight
                ? "bg-emerald-50 text-emerald-900 border-emerald-300 shadow-emerald-900/10"
                : "bg-emerald-950/90 text-emerald-200 border-emerald-500/30"
              : toast.type === "error"
              ? isLight
                ? "bg-rose-50 text-rose-900 border-rose-300 shadow-rose-900/10"
                : "bg-rose-950/90 text-rose-200 border-rose-500/30"
              : toast.type === "warning"
              ? isLight
                ? "bg-amber-50 text-amber-900 border-amber-300 shadow-amber-900/10"
                : "bg-amber-950/90 text-amber-200 border-amber-500/30"
              : isLight
              ? "bg-white text-slate-800 border-slate-300 shadow-slate-900/10"
              : "bg-slate-900/95 text-slate-200 border-slate-700"
          }`}
        >
          {toast.type === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
          {toast.type === "error" && <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
          {toast.type === "warning" && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
          {toast.type === "info" && <Info className="w-4 h-4 text-indigo-600 shrink-0" />}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className={`ml-2 cursor-pointer ${isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}`}
          >
            <span className="sr-only">Dismiss</span>
            &times;
          </button>
        </div>
      )}

      {/* Autocomplete Datalist */}
      <datalist id="store-known-products">
        {knownProductNames.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {/* Top Banner / Hero Card */}
      <div
        className={`rounded-2xl p-5 sm:p-6 shadow-sm border relative overflow-hidden transition-all ${
          isLight
            ? "bg-white border-slate-200/90 shadow-slate-200/60"
            : "bg-[#161920] border-slate-800 shadow-xl"
        }`}
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-xs shrink-0 mt-0.5 border ${
                isLight
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-amber-500/10 text-amber-400 border-amber-500/30"
              }`}
            >
              <Boxes className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider border ${
                    isLight
                      ? "bg-amber-50 text-amber-800 border-amber-300"
                      : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                  }`}
                >
                  BHAGWATI UDYOG
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider border ${
                    isLight
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                  }`}
                >
                  Store Room Management
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Store A &bull; Store B &bull; Store C
                </span>
              </div>
              <h2
                className={`text-xl font-black uppercase tracking-tight ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                Store Room &amp; Shelf Inventory Ledger
              </h2>
              <p className={`text-xs mt-0.5 ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                Multi-store inventory balance, shelf tracking, spreadsheet inward/outward batch entries, and print sheets.
              </p>
            </div>
          </div>

          {/* Quick Utility Actions + Theme Switcher */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                isLight
                  ? "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800 shadow-2xs"
                  : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-amber-300 shadow-sm"
              }`}
              title="Toggle Light / Dark Mode for Store Room"
            >
              {isLight ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-600" />
                  <span>Light Theme Active</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-amber-400" />
                  <span>Dark Theme Active</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowPrintModal(true)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
                isLight
                  ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900 shadow-xs"
                  : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300"
              }`}
              title="Print empty spreadsheet register for daily manual logbook entry"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600" />
              <span>Print Blank Logbook</span>
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() => setShowCreateShelfModal(true)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
                  isLight
                    ? "bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-800 font-bold"
                    : "bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-500/40 text-indigo-300"
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5 text-indigo-600" />
                <span>+ Create Shelf</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
                isLight
                  ? "bg-white hover:bg-slate-50 border-slate-300 text-slate-800 hover:border-slate-400"
                  : "bg-slate-900 hover:bg-slate-800 border-slate-700/80 text-slate-300"
              }`}
              title="Download or restore database backup"
            >
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>Backup &amp; Safety</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-6 pt-5 border-t ${
            isLight ? "border-slate-200" : "border-slate-800/80"
          }`}
        >
          <div
            className={`grid grid-cols-2 sm:flex p-1 rounded-xl border w-full sm:w-auto shadow-2xs gap-1 ${
              isLight ? "bg-slate-100 border-slate-200" : "bg-[#0F1115] border-slate-800"
            }`}
          >
            <button
              type="button"
              onClick={() => setSubTab("entries")}
              className={`px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs font-semibold font-sans transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer text-center ${
                subTab === "entries"
                  ? "bg-amber-600 text-white shadow-sm font-bold"
                  : isLight
                  ? "text-slate-600 hover:text-slate-900 hover:bg-white/80"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span className="truncate">Make Entries</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("stock")}
              className={`px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs font-semibold font-sans transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer text-center ${
                subTab === "stock"
                  ? "bg-indigo-600 text-white shadow-sm font-bold"
                  : isLight
                  ? "text-slate-600 hover:text-slate-900 hover:bg-white/80"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <PackageCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">Current Stock</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold leading-none ${
                  subTab === "stock"
                    ? "bg-white/20 text-white"
                    : isLight
                    ? "bg-slate-200 text-slate-700"
                    : "bg-black/40 text-slate-300"
                }`}
              >
                {stockBalanceRows.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("search")}
              className={`px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs font-bold font-sans transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer text-center ${
                subTab === "search"
                  ? "bg-blue-600 text-white shadow-sm font-black"
                  : isLight
                  ? "text-slate-600 hover:text-slate-900 hover:bg-white/80"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="truncate">Search Records</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold leading-none ${
                  subTab === "search"
                    ? "bg-white/20 text-white"
                    : isLight
                    ? "bg-slate-200 text-slate-700"
                    : "bg-black/40 text-slate-300"
                }`}
              >
                {items.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab("shelves")}
              className={`px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs font-semibold font-sans transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer text-center ${
                subTab === "shelves"
                  ? "bg-emerald-600 text-white shadow-sm font-bold"
                  : isLight
                  ? "text-slate-600 hover:text-slate-900 hover:bg-white/80"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span className="truncate">Directory</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold leading-none ${
                  subTab === "shelves"
                    ? "bg-black/25 text-white"
                    : isLight
                    ? "bg-slate-200 text-slate-700"
                    : "bg-black/40 text-slate-300"
                }`}
              >
                {shelves.length}
              </span>
            </button>
          </div>

          <div
            className={`flex items-center gap-3 text-[11px] font-mono ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            {user ? (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium ${
                  isLight
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-emerald-950/40 border-emerald-800 text-emerald-300"
                }`}
              >
                {syncingCloud ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Syncing Cloud SQL...</span>
                  </>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Cloud SQL Synced</span>
                  </>
                )}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium ${
                  isLight
                    ? "bg-amber-50 border-amber-300 text-amber-900"
                    : "bg-amber-950/30 border-amber-700 text-amber-300"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>Local Browser Only (Not Synced)</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: MAKE ENTRIES */}
      {subTab === "entries" && (
        <StoreEntriesGrid
          isLight={isLight}
          canEdit={canEdit}
          isSaving={isSaving}
          entryMode={entryMode}
          setEntryMode={setEntryMode}
          shelves={shelves}
          spreadsheetRows={spreadsheetRows}
          todayDDMMYY={todayDDMMYY}
          currentStockMap={currentStockMap}
          onUpdateRow={handleUpdateRow}
          onAddRow={handleAddRow}
          onAddFiveRows={handleAddFiveRows}
          onDeleteRow={handleDeleteRow}
          onClearAllRows={handleClearAllRows}
          onBatchSave={handleBatchSaveEntries}
          onOpenCreateShelf={() => setShowCreateShelfModal(true)}
          onOpenPrintBlank={() => setShowPrintModal(true)}
        />
      )}

      {/* TAB 2: CURRENT STOCK SUMMARY */}
      {subTab === "stock" && (
        <StoreStockSummary
          isLight={isLight}
          shelves={shelves}
          stockRows={stockBalanceRows}
          onInspectLedger={(store, productName) => {
            setFilterStore(store);
            setFilterShelf("all");
            setFilterType("all");
            setFromDate("");
            setToDate("");
            setSearchQuery(productName);
            setSubTab("search");
          }}
        />
      )}

      {/* TAB 3: SEARCH RECORDS */}
      {subTab === "search" && (
        <StoreRecordsTable
          isLight={isLight}
          canEdit={canEdit}
          items={items}
          shelves={shelves}
          filteredRecords={filteredRecords}
          summaryMetrics={summaryMetrics}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filterStore={filterStore}
          setFilterStore={setFilterStore}
          filterShelf={filterShelf}
          setFilterShelf={setFilterShelf}
          filterType={filterType}
          setFilterType={setFilterType}
          fromDate={fromDate}
          setFromDate={setFromDate}
          toDate={toDate}
          setToDate={setToDate}
          onEditRecord={(item) => setEditingRecord(item)}
          onDeleteRecord={(item) => setRecordToDelete(item)}
          onOpenPrintRecords={() => setShowPrintModal(true)}
          onSwitchToStockView={() => setSubTab("stock")}
          showToast={showToast}
        />
      )}

      {/* TAB 4: SHELVES DIRECTORY */}
      {subTab === "shelves" && (
        <StoreShelvesTab
          isLight={isLight}
          canEdit={canEdit}
          shelves={shelves}
          items={items}
          onOpenCreateShelf={() => setShowCreateShelfModal(true)}
          onRequestDeleteShelf={(shelf) => setShelfToDelete(shelf)}
        />
      )}

      {/* MODALS */}
      <StoreModals
        isLight={isLight}
        shelves={shelves}
        showCreateShelfModal={showCreateShelfModal}
        setShowCreateShelfModal={setShowCreateShelfModal}
        newShelfStore={newShelfStore}
        setNewShelfStore={setNewShelfStore}
        newShelfCode={newShelfCode}
        setNewShelfCode={setNewShelfCode}
        newShelfDesc={newShelfDesc}
        setNewShelfDesc={setNewShelfDesc}
        onCreateShelfSubmit={handleCreateShelfSubmit}
        editingRecord={editingRecord}
        setEditingRecord={setEditingRecord}
        onSaveEditedRecord={handleSaveEditedRecord}
        recordToDelete={recordToDelete}
        setRecordToDelete={setRecordToDelete}
        onConfirmDeleteRecord={handleConfirmDeleteRecord}
        shelfToDelete={shelfToDelete}
        setShelfToDelete={setShelfToDelete}
        onConfirmDeleteShelf={handleConfirmDeleteShelf}
      />

      <StorePrintModal
        isOpen={showPrintModal}
        isLight={isLight}
        printStore={printStore}
        setPrintStore={setPrintStore}
        printDate={printDate}
        setPrintDate={setPrintDate}
        emptyRowCount={emptyRowCount}
        setEmptyRowCount={setEmptyRowCount}
        onClose={() => setShowPrintModal(false)}
        onTriggerPrint={handleTriggerPrint}
      />

      <StoreBackupModal
        isOpen={showBackupModal}
        showResetModal={showResetStoreModal}
        isLight={isLight}
        isCloudSynced={Boolean(user)}
        canEdit={canEdit}
        shelvesCount={shelves.length}
        itemsCount={items.length}
        backupRestoreMessage={backupRestoreMessage}
        onCloseBackup={() => setShowBackupModal(false)}
        onOpenResetConfirm={() => setShowResetStoreModal(true)}
        onCloseResetConfirm={() => setShowResetStoreModal(false)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onResetDefaults={handleResetStoreRoomData}
        onClearItemsOnly={handleClearAllItemsOnly}
      />
    </div>
  );
}

export default StoreRoomManagement;
