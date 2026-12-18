import React, { useState, useEffect, useMemo } from "react";
import {
  Boxes,
  Plus,
  Trash2,
  Search,
  Filter,
  Download,
  Upload,
  Printer,
  Calendar,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  Edit2,
  X,
  Database,
  Building2,
  RefreshCw,
  FolderPlus,
  Info,
  Check,
  FileSpreadsheet,
  Sun,
  Moon,
  User,
  RotateCcw,
} from "lucide-react";

export type StoreName = "Store A" | "Store B" | "Store C";

export interface Shelf {
  id: string;
  store: StoreName;
  code: string;
  description?: string;
  createdAt: string;
}

export interface StoreEntry {
  id: string;
  type: "inward" | "outward";
  date: string; // DD/MM/YY or YYYY-MM-DD
  store: StoreName;
  shelfId: string;
  shelfCode: string;
  productName: string;
  quantity: number;
  unit: string;
  personName?: string;
  remarks?: string;
  createdAt: string;
}

export interface SpreadsheetRow {
  rowId: string;
  date: string; // DD/MM/YY
  store: StoreName;
  shelfId: string;
  productName: string;
  quantity: string;
  unit: string;
  personName: string;
  remarks: string;
}

export const formatToDDMMYY = (dateStr?: string): string => {
  if (!dateStr) return "";
  const clean = dateStr.trim();
  if (/^\d{2}\/\d{2}\/\d{2}$/.test(clean)) return clean;
  if (/^\d{2}[\-\.]\d{2}[\-\.]\d{2}$/.test(clean)) {
    return clean.replace(/[\-\.]/g, "/");
  }
  if (/^\d{6}$/.test(clean)) {
    return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 6)}`;
  }
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const [, yyyy, mm, dd] = iso;
    return `${dd}/${mm}/${yyyy.slice(-2)}`;
  }
  const slash4 = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (slash4) {
    const [, dd, mm, yyyy] = slash4;
    return `${dd.padStart(2, "0")}/${mm.padStart(2, "0")}/${yyyy.slice(-2)}`;
  }
  return clean;
};

export const normalizeDateInput = (val: string, fallback: string): string => {
  if (!val || !val.trim()) return fallback;
  const clean = val.trim();
  if (/^\d{6}$/.test(clean)) {
    return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 6)}`;
  }
  const m = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  if (m) {
    const dd = m[1].padStart(2, "0");
    const mm = m[2].padStart(2, "0");
    const yy = m[3].slice(-2);
    return `${dd}/${mm}/${yy}`;
  }
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return `${iso[3]}/${iso[2]}/${iso[1].slice(-2)}`;
  }
  return clean;
};

export const normalizeToISO = (dateStr?: string): string => {
  if (!dateStr) return "";
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const slash2 = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})$/);
  if (slash2) {
    const [, dd, mm, yy] = slash2;
    return `20${yy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  const slash4 = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (slash4) {
    const [, dd, mm, yyyy] = slash4;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  return clean;
};

export const normalizeStoreName = (name: any): StoreName => {
  if (!name) return "Store A";
  const str = String(name).trim();
  if (
    str === "Store B" ||
    str === "Store 2" ||
    str.includes("Store B") ||
    str.toLowerCase().includes("finished")
  ) {
    return "Store B";
  }
  if (
    str === "Store C" ||
    str === "Store 3" ||
    str.includes("Store C") ||
    str.toLowerCase().includes("maintenance") ||
    str.toLowerCase().includes("spares") ||
    str.toLowerCase().includes("oils")
  ) {
    return "Store C";
  }
  return "Store A";
};

const STORAGE_KEY_SHELVES = "bu_shelves_v2";
const STORAGE_KEY_ITEMS = "bu_items_v2";
const STORAGE_KEY_THEME = "bu_storeroom_theme_mode";

const STANDARD_UNITS = [
  "Pcs",
  "Kg",
  "Bags",
  "Bundles",
  "Rolls",
  "Boxes",
  "Meters",
  "MT",
  "Liters",
  "Sets",
  "Drums",
  "Packets",
];

const INITIAL_DEFAULT_SHELVES: Shelf[] = [
  // Store A - Raw Materials & Tooling
  { id: "sh-a1", store: "Store A", code: "A-01 (Raw Sheets & Strips)", description: "Raw material coils and slit sheets", createdAt: "2026-10-01" },
  { id: "sh-a2", store: "Store A", code: "A-02 (Cutting Dies & Punches)", description: "Tooling dies, punches and cut blades", createdAt: "2026-10-01" },
  { id: "sh-a3", store: "Store A", code: "A-03 (Press Machine Spares)", description: "Hydraulic valves, seal kits, bearings", createdAt: "2026-10-01" },
  { id: "sh-a4", store: "Store A", code: "A-04 (Hardware & Fasteners)", description: "Bolts, Allen keys, washers and clamps", createdAt: "2026-10-01" },
  // Store B - Finished Goods & Packaging
  { id: "sh-b1", store: "Store B", code: "B-01 (Finished Bottom Cups)", description: "Packed finished bottom cup cartons", createdAt: "2026-10-01" },
  { id: "sh-b2", store: "Store B", code: "B-02 (Corrugated Boxes)", description: "Outer packing boxes and liners", createdAt: "2026-10-01" },
  { id: "sh-b3", store: "Store B", code: "B-03 (Strapping & Tape)", description: "BOPP tapes, strapping rolls, shrink wrap", createdAt: "2026-10-01" },
  { id: "sh-b4", store: "Store B", code: "B-04 (Secondary Scrap)", description: "Collected trimmings and scrap containers", createdAt: "2026-10-01" },
  // Store C - Maintenance, Oils & Tooling Cabinets
  { id: "sh-c1", store: "Store C", code: "C-01 (Lubricants & Oils)", description: "Hydraulic oil ISO 68, gear grease, coolant", createdAt: "2026-10-01" },
  { id: "sh-c2", store: "Store C", code: "C-02 (Electrical & Sensors)", description: "Proximity sensors, relays, wiring looms", createdAt: "2026-10-01" },
  { id: "sh-c3", store: "Store C", code: "C-03 (Safety & PPE)", description: "Kevlar gloves, ear plugs, safety goggles", createdAt: "2026-10-01" },
  { id: "sh-c4", store: "Store C", code: "Tooling Cabinet - Cell 1", description: "Precision taps, cutters, dies and gauges", createdAt: "2026-10-01" },
  { id: "sh-c5", store: "Store C", code: "C-04 (Floor Maintenance Tools)", description: "Wrenches, grease guns, air blowers", createdAt: "2026-10-01" },
];

const INITIAL_DEFAULT_ITEMS: StoreEntry[] = [
  {
    id: "itm-1",
    type: "inward",
    date: "2026-10-20",
    store: "Store A",
    shelfId: "sh-a2",
    shelfCode: "A-02 (Cutting Dies & Punches)",
    productName: "Tungsten Carbide Cup Punch Ø 52mm",
    quantity: 4,
    unit: "Pcs",
    personName: "Suresh Sharma",
    remarks: "Apex Precision Tooling batch for press shop",
    createdAt: "2026-10-20T09:00:00Z",
  },
  {
    id: "itm-2",
    type: "inward",
    date: "2026-10-22",
    store: "Store A",
    shelfId: "sh-a4",
    shelfCode: "A-04 (Hardware & Fasteners)",
    productName: "M12 High-Tensile Socket Head Screws",
    quantity: 2,
    unit: "Pcs",
    personName: "Vikram Pal",
    remarks: "Press ram replacement bolts",
    createdAt: "2026-10-22T10:00:00Z",
  },
  {
    id: "itm-3",
    type: "inward",
    date: "2026-10-24",
    store: "Store B",
    shelfId: "sh-b1",
    shelfCode: "B-01 (Finished Bottom Cups)",
    productName: "Master Pack Finished Bottom Cups",
    quantity: 5,
    unit: "Pcs",
    personName: "Ramesh Kumar",
    remarks: "Inspection passed shift batch",
    createdAt: "2026-10-24T14:15:00Z",
  },
  {
    id: "itm-4",
    type: "inward",
    date: "2026-10-25",
    store: "Store B",
    shelfId: "sh-b2",
    shelfCode: "B-02 (Corrugated Boxes)",
    productName: "5-Ply Master Heavy Cartons",
    quantity: 4,
    unit: "Pcs",
    personName: "Ramesh Kumar",
    remarks: "Buffer packaging cartons",
    createdAt: "2026-10-25T11:00:00Z",
  },
  {
    id: "itm-5",
    type: "inward",
    date: "2026-10-25",
    store: "Store C",
    shelfId: "sh-c1",
    shelfCode: "C-01 (Lubricants & Oils)",
    productName: "Shell Tellus S2 MX 68 Hydraulic Oil",
    quantity: 150,
    unit: "Liters",
    personName: "Deepak Singh",
    remarks: "Inward bulk reservoir replenishment for Line 1 & Line 2",
    createdAt: "2026-10-25T11:20:00Z",
  },
  {
    id: "itm-6",
    type: "inward",
    date: "2026-10-26",
    store: "Store C",
    shelfId: "sh-c3",
    shelfCode: "C-03 (Safety & PPE)",
    productName: "Cut-Resistant Kevlar Safety Gloves",
    quantity: 8,
    unit: "Pcs",
    personName: "Mahesh Chand",
    remarks: "Issued batch for shift operators",
    createdAt: "2026-10-26T08:45:00Z",
  },
  {
    id: "itm-7",
    type: "outward",
    date: "2026-10-26",
    store: "Store C",
    shelfId: "sh-c4",
    shelfCode: "Tooling Cabinet - Cell 1",
    productName: "M16 Spiral Flute Machine Tap",
    quantity: 2,
    unit: "PCS",
    personName: "Rajesh Verma (Operator)",
    remarks: "Taken for Job Card #401",
    createdAt: "2026-10-26T14:30:00Z",
  },
];

export function StoreRoomManagement() {
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const todayDDMMYY = useMemo(() => formatToDDMMYY(todayStr), [todayStr]);

  // Theme mode: Default to 'light' as requested by the user
  const [themeMode, setThemeMode] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === "dark") return "dark";
    } catch (e) {
      // default
    }
    return "light";
  });

  const toggleTheme = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, next);
    } catch (e) {
      // ignore
    }
  };

  const isLight = themeMode === "light";

  // -------------------------------------------------------------
  // PERSISTED DATA STATE
  // -------------------------------------------------------------
  const [shelves, setShelves] = useState<Shelf[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_SHELVES);
      const migrated = localStorage.getItem("bu_storeroom_migrated_291026_v4");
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
  });

  const [items, setItems] = useState<StoreEntry[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ITEMS);
      const migrated = localStorage.getItem("bu_storeroom_migrated_291026_v4");
      if (stored && migrated) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((i: StoreEntry) => ({
            ...i,
            store: normalizeStoreName(i.store),
          }));
        }
      }
    } catch (e) {
      console.error("Failed to load items from localStorage:", e);
    }
    localStorage.setItem("bu_storeroom_migrated_291026_v4", "true");
    localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(INITIAL_DEFAULT_ITEMS));
    return INITIAL_DEFAULT_ITEMS;
  });

  // Persist Shelves
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SHELVES, JSON.stringify(shelves));
    } catch (e) {
      console.error("Failed to save shelves to localStorage:", e);
    }
  }, [shelves]);

  // Persist Items
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch (e) {
      console.error("Failed to save items to localStorage:", e);
    }
  }, [items]);

  // -------------------------------------------------------------
  // NAVIGATION SUB-TABS
  // -------------------------------------------------------------
  const [subTab, setSubTab] = useState<"entries" | "search" | "shelves">("entries");

  // In-App Toast State
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "warning" | "info" } | null>(null);
  const showToast = (message: string, type: "success" | "error" | "warning" | "info" = "info") => {
    setToast({ message, type });
  };
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // Global Escape key listener to close modals immediately
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPrintModal(false);
        setShowBackupModal(false);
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
  // STOCK CALCULATION MAP (by Store + Product + Unit)
  // -------------------------------------------------------------
  const currentStockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const normProd = item.productName.trim().toLowerCase();
      const normUnit = item.unit.trim().toLowerCase();
      const key = `${item.store}::${normProd}::${normUnit}`;
      const prevQty = map.get(key) ?? 0;
      if (item.type === "inward") {
        map.set(key, prevQty + (item.quantity || 0));
      } else {
        map.set(key, prevQty - (item.quantity || 0));
      }
    }
    return map;
  }, [items]);

  // Unique product names for autocomplete datalist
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
  // SUB-SECTION A: "Make Entries" (Spreadsheet Mode)
  // -------------------------------------------------------------
  const [entryMode, setEntryMode] = useState<"inward" | "outward">("inward");

  const createBlankRow = (defaultStore: StoreName = "Store A"): SpreadsheetRow => {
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
  };

  const [spreadsheetRows, setSpreadsheetRows] = useState<SpreadsheetRow[]>([
    createBlankRow("Store A"),
    createBlankRow("Store B"),
    createBlankRow("Store C"),
  ]);

  const handleUpdateRow = (rowId: string, field: keyof SpreadsheetRow, value: any) => {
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

  const getRowStockInfo = (row: SpreadsheetRow) => {
    if (!row.productName.trim()) return null;
    const key = `${row.store}::${row.productName.trim().toLowerCase()}::${row.unit.trim().toLowerCase()}`;
    const available = currentStockMap.get(key) ?? 0;
    const requestedQty = parseFloat(row.quantity) || 0;
    const isExceeded = entryMode === "outward" && requestedQty > 0 && requestedQty > available;
    return { available, isExceeded, requestedQty };
  };

  const handleBatchSaveEntries = () => {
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
        shelfCode: shelfCode,
        productName: row.productName.trim(),
        quantity: qty,
        unit: row.unit || "Pcs",
        personName: row.personName.trim() || undefined,
        remarks: row.personName.trim() || row.remarks.trim() || undefined,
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

    setItems((prev) => [...validRows, ...prev]);
    setSpreadsheetRows([createBlankRow(), createBlankRow(), createBlankRow()]);
    showToast(
      `Saved ${validRows.length} ${entryMode === "inward" ? "Inward (+)" : "Outward (-)"} entries to ${validRows[0].store}!`,
      "success"
    );
  };

  // -------------------------------------------------------------
  // SUB-SECTION B: "Search Records" State & Filters
  // -------------------------------------------------------------
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStore, setFilterStore] = useState<string>("all");
  const [filterShelf, setFilterShelf] = useState<string>("all");
  const [filterType, setFilterType] = useState<"all" | "inward" | "outward">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalRecords = items.length;
    const netStock = items.reduce((sum, i) => sum + (i.type === "inward" ? i.quantity : -i.quantity), 0);
    const uniqueProducts = new Set(items.map((i) => i.productName.trim().toLowerCase()).filter(Boolean)).size;

    const storeAItems = items.filter((i) => i.store === "Store A");
    const storeACount = storeAItems.length;
    const storeAUnits = storeAItems.reduce((sum, i) => sum + (i.type === "inward" ? i.quantity : -i.quantity), 0);

    const storeBItems = items.filter((i) => i.store === "Store B");
    const storeBCount = storeBItems.length;
    const storeBUnits = storeBItems.reduce((sum, i) => sum + (i.type === "inward" ? i.quantity : -i.quantity), 0);

    const storeCItems = items.filter((i) => i.store === "Store C");
    const storeCCount = storeCItems.length;
    const storeCUnits = storeCItems.reduce((sum, i) => sum + (i.type === "inward" ? i.quantity : -i.quantity), 0);

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const inwardThisWeekItems = items.filter((i) => i.type === "inward" && normalizeToISO(i.date) >= sevenDaysAgo);
    const addedThisWeek = inwardThisWeekItems.reduce((sum, i) => sum + i.quantity, 0);
    const inwardBatchesCount = inwardThisWeekItems.length;

    const outwardThisWeekItems = items.filter((i) => i.type === "outward" && normalizeToISO(i.date) >= sevenDaysAgo);
    const removedThisWeek = outwardThisWeekItems.reduce((sum, i) => sum + i.quantity, 0);
    const outwardLogsCount = outwardThisWeekItems.length;

    const netWeekDifference = addedThisWeek - removedThisWeek;

    return {
      totalRecords,
      netStock,
      uniqueProducts,
      storeACount,
      storeAUnits,
      storeBCount,
      storeBUnits,
      storeCCount,
      storeCUnits,
      addedThisWeek,
      inwardBatchesCount,
      removedThisWeek,
      outwardLogsCount,
      netWeekDifference,
    };
  }, [items]);

  // Filtered Records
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

  // Net Unit Balance for currently filtered records
  const filteredNetUnitBalance = useMemo(() => {
    return filteredRecords.reduce((sum, i) => sum + (i.type === "inward" ? i.quantity : -i.quantity), 0);
  }, [filteredRecords]);

  // Record Modals: Edit & Delete
  const [editingRecord, setEditingRecord] = useState<StoreEntry | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<StoreEntry | null>(null);

  const handleSaveEditedRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setItems((prev) => prev.map((item) => (item.id === editingRecord.id ? editingRecord : item)));
    setEditingRecord(null);
    showToast("Store record updated successfully.", "success");
  };

  const handleConfirmDeleteRecord = () => {
    if (!recordToDelete) return;
    setItems((prev) => prev.filter((item) => item.id !== recordToDelete.id));
    setRecordToDelete(null);
    showToast("Record removed from ledger.", "info");
  };

  // Modals: Create Shelf, Printable Log Sheet, Backup & Safety
  const [showCreateShelfModal, setShowCreateShelfModal] = useState(false);
  const [newShelfStore, setNewShelfStore] = useState<StoreName>("Store A");
  const [newShelfCode, setNewShelfCode] = useState("");
  const [newShelfDesc, setNewShelfDesc] = useState("");
  const [shelfToDelete, setShelfToDelete] = useState<Shelf | null>(null);

  const handleCreateShelfSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    setShelves((prev) => [...prev, newShelf]);
    setNewShelfCode("");
    setNewShelfDesc("");
    setShowCreateShelfModal(false);
    showToast(`Created shelf "${newShelf.code}" in ${newShelf.store}!`, "success");
  };

  const handleConfirmDeleteShelf = () => {
    if (!shelfToDelete) return;
    setShelves((prev) => prev.filter((s) => s.id !== shelfToDelete.id));
    setShelfToDelete(null);
    showToast("Shelf deleted.", "info");
  };

  // Printable Daily Log Sheet & Empty Spreadsheet Logbook
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printMode, setPrintMode] = useState<"empty" | "entries">("empty");
  const [printStore, setPrintStore] = useState<string>("All Stores");
  const [printDate, setPrintDate] = useState(todayStr);
  const [emptyRowCount, setEmptyRowCount] = useState<number>(22);
  const [prefillDateInBlank, setPrefillDateInBlank] = useState<boolean>(false);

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
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showResetStoreModal, setShowResetStoreModal] = useState(false);
  const [backupRestoreMessage, setBackupRestoreMessage] = useState<string | null>(null);

  const handleResetStoreRoomData = () => {
    setShelves(INITIAL_DEFAULT_SHELVES);
    setItems(INITIAL_DEFAULT_ITEMS);
    localStorage.setItem(STORAGE_KEY_SHELVES, JSON.stringify(INITIAL_DEFAULT_SHELVES));
    localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(INITIAL_DEFAULT_ITEMS));
    setShowResetStoreModal(false);
    setShowBackupModal(false);
    showToast("Store Room reset to clean factory defaults (Store A, Store B, Store C)!", "success");
  };

  const handleClearAllItemsOnly = () => {
    setItems([]);
    localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify([]));
    setShowResetStoreModal(false);
    setShowBackupModal(false);
    showToast("All Store Room items cleared. Shelf directory preserved.", "info");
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
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && Array.isArray(parsed.shelves) && Array.isArray(parsed.items)) {
          const cleanShelves = parsed.shelves.map((s: Shelf) => ({
            ...s,
            store: normalizeStoreName(s.store),
          }));
          const cleanItems = parsed.items.map((i: StoreEntry) => ({
            ...i,
            store: normalizeStoreName(i.store),
          }));
          setShelves(cleanShelves);
          setItems(cleanItems);
          setBackupRestoreMessage(`Successfully restored ${cleanShelves.length} shelves and ${cleanItems.length} items!`);
          showToast("Store database restored successfully!", "success");
        } else {
          setBackupRestoreMessage("Invalid backup file structure. Ensure it has 'shelves' and 'items' arrays.");
          showToast("Invalid JSON file format.", "error");
        }
      } catch (err) {
        setBackupRestoreMessage("Failed to parse backup JSON file.");
        showToast("JSON parsing error.", "error");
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
            onClick={() => setToast(null)}
            className={`ml-2 ${isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Autocomplete Datalist */}
      <datalist id="store-known-products">
        {knownProductNames.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {/* Top Banner / Hero Card (Clean Light Theme with subtle gradient accent) */}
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
                <span className={`text-[11px] font-mono ${isLight ? "text-slate-500" : "text-slate-500"}`}>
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
            {/* Theme Toggle (Light / Dark) */}
            <button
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
              onClick={() => {
                setPrintMode("empty");
                setShowPrintModal(true);
              }}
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


            <button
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

            <button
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
            className={`grid grid-cols-3 sm:flex p-1 rounded-xl border w-full sm:w-auto shadow-2xs gap-1 ${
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
              onClick={() => setSubTab("search")}
              className={`px-2.5 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs font-bold font-sans transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer text-center ${
                subTab === "search"
                  ? "bg-blue-600 text-white shadow-sm font-black"
                  : isLight
                  ? "text-slate-600 hover:text-slate-900 hover:bg-white/80"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>Search Records</span>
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
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium ${
                isLight
                  ? "bg-slate-50 border-slate-200 text-slate-700"
                  : "bg-slate-900/80 border-slate-800 text-slate-400"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Local Database Synced
            </span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: MAKE ENTRIES (SPREADSHEET MODE) */}
      {/* ------------------------------------------------------------- */}
      {subTab === "entries" && (
        <div
          className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-5 transition-all ${
            isLight
              ? "bg-white border-slate-200/90 shadow-slate-200/50"
              : "bg-[#161920] border-slate-800 shadow-xl"
          }`}
        >
          {/* Header & Inward / Outward Toggle Switch */}
          <div
            className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b ${
              isLight ? "border-slate-200" : "border-slate-800"
            }`}
          >
            <div>
              <h3
                className={`text-base font-bold flex items-center gap-2 uppercase tracking-wide ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                <FileSpreadsheet className="w-5 h-5 text-amber-600" />
                Spreadsheet Mode &bull; Rapid Multi-Row Entry
              </h3>
              <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                Type or paste multiple lines. Available shelf stock is automatically verified for Outward issues.
              </p>
            </div>

            {/* Toggle Switch */}
            <div
              className={`grid grid-cols-2 sm:flex items-center p-1 rounded-xl border shrink-0 w-full sm:w-auto gap-1 ${
                isLight ? "bg-slate-100 border-slate-200" : "bg-[#0F1115] border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setEntryMode("inward")}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
                  entryMode === "inward"
                    ? "bg-emerald-600 text-white shadow-sm border border-emerald-500"
                    : isLight
                    ? "text-slate-600 hover:text-slate-900"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ArrowDownLeft className="w-4 h-4 text-emerald-100 shrink-0" />
                <span className="truncate">Inward (+ Add)</span>
              </button>

              <button
                type="button"
                onClick={() => setEntryMode("outward")}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
                  entryMode === "outward"
                    ? "bg-rose-600 text-white shadow-sm border border-rose-500"
                    : isLight
                    ? "text-slate-600 hover:text-slate-900"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ArrowUpRight className="w-4 h-4 text-rose-100 shrink-0" />
                <span className="truncate">Outward (- Issue)</span>
              </button>
            </div>
          </div>

          {/* Mode Context Notice */}
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium ${
              entryMode === "inward"
                ? isLight
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                : isLight
                ? "bg-rose-50 border-rose-200 text-rose-900"
                : "bg-rose-950/30 border-rose-500/30 text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {entryMode === "inward" ? (
                <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>
                {entryMode === "inward" ? (
                  <>
                    <strong>Inward Mode Active:</strong> Increases store inventory. Fill rows below with received tooling, spares, raw coils, or packaging materials.
                  </>
                ) : (
                  <>
                    <strong>Outward Mode Active:</strong> Deducts stock from shelves. Enter item name &amp; unit to view available quantity. Warning badge appears if removal quantity exceeds available stock.
                  </>
                )}
              </span>
            </div>

            <button
              onClick={() => setShowCreateShelfModal(true)}
              className={`text-[11px] underline hover:no-underline font-bold font-mono ml-3 shrink-0 ${
                isLight ? "text-slate-700 hover:text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              + Create New Shelf
            </button>
          </div>

          {/* Spreadsheet Table Container */}
          <div
            className={`overflow-x-auto rounded-xl border ${
              isLight ? "border-slate-200 bg-white" : "border-slate-800 bg-[#0F1115]"
            }`}
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr
                  className={`border-b font-mono uppercase text-[11px] tracking-wider ${
                    isLight
                      ? "bg-slate-50 text-slate-700 border-slate-200"
                      : "bg-[#12151C] text-slate-400 border-slate-800"
                  }`}
                >
                  <th className="py-3 px-2 w-9 text-center font-bold">#</th>
                  <th className="py-3 px-2 w-24 text-center font-bold">
                    Date
                    <span className="block text-[9px] font-normal opacity-70">DD/MM/YY</span>
                  </th>
                  <th className="py-3 px-3 w-44 font-bold">Store</th>
                  <th className="py-3 px-3 w-72 font-bold">Shelf / Rack</th>
                  <th className="py-3 px-3 min-w-[200px] font-bold">Product / Item Name</th>
                  <th className="py-3 px-3 w-24 font-bold">Quantity</th>
                  <th className="py-3 px-3 w-24 font-bold">Unit</th>
                  <th className="py-3 px-2 w-36 font-bold">
                    {entryMode === "inward" ? "Received By" : "Person Name"}
                  </th>
                  <th className="py-3 px-2 w-10 text-center font-bold">Action</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y font-sans ${
                  isLight ? "divide-slate-100" : "divide-slate-800/60"
                }`}
              >
                {spreadsheetRows.map((row, idx) => {
                  const storeShelves = shelves.filter((s) => s.store === row.store);
                  const stockCheck = getRowStockInfo(row);

                  return (
                    <tr
                      key={row.rowId}
                      className={`transition-colors ${
                        stockCheck?.isExceeded
                          ? isLight
                            ? "bg-rose-50/70"
                            : "bg-rose-950/20"
                          : isLight
                          ? "hover:bg-slate-50/80"
                          : "hover:bg-slate-800/40"
                      }`}
                    >
                      {/* Row Index */}
                      <td
                        className={`py-2.5 px-2 w-9 text-center font-mono text-[11px] font-semibold ${
                          isLight ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </td>

                      {/* Date (Compact DD/MM/YY) */}
                      <td className="py-2 px-1 w-24">
                        <input
                          type="text"
                          value={row.date}
                          onChange={(e) => handleUpdateRow(row.rowId, "date", e.target.value)}
                          onBlur={(e) => handleUpdateRow(row.rowId, "date", normalizeDateInput(e.target.value, todayDDMMYY))}
                          placeholder="DD/MM/YY"
                          maxLength={10}
                          className={`w-full rounded-lg px-1.5 py-1.5 text-xs text-center font-mono font-medium focus:outline-none border ${
                            isLight
                              ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                              : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                          }`}
                          title="Date in DD/MM/YY format (e.g. 29/10/26 or 291026)"
                        />
                      </td>

                      {/* Store Selector (Widened) */}
                      <td className="py-2 px-2 w-44">
                        <select
                          value={row.store}
                          onChange={(e) => handleUpdateRow(row.rowId, "store", e.target.value as StoreName)}
                          className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-bold focus:outline-none border ${
                            isLight
                              ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                              : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                          }`}
                        >
                          <option value="Store A">Store A</option>
                          <option value="Store B">Store B</option>
                          <option value="Store C">Store C</option>
                        </select>
                      </td>

                      {/* Shelf Selection (Widened) */}
                      <td className="py-2 px-2 w-72">
                        <select
                          value={row.shelfId}
                          onChange={(e) => handleUpdateRow(row.rowId, "shelfId", e.target.value)}
                          className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono text-[11px] focus:outline-none border truncate ${
                            isLight
                              ? "bg-white border-slate-300 text-slate-800 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                              : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                          }`}
                          title={storeShelves.find((s) => s.id === row.shelfId)?.code || "Select shelf"}
                        >
                          {storeShelves.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.code}
                            </option>
                          ))}
                          {storeShelves.length === 0 && (
                            <option value="">No shelves created for {row.store}</option>
                          )}
                        </select>
                      </td>

                      {/* Product Name (Autocomplete) */}
                      <td className="py-2 px-2 min-w-[200px]">
                        <div className="relative">
                          <input
                            type="text"
                            list="store-known-products"
                            value={row.productName}
                            onChange={(e) => handleUpdateRow(row.rowId, "productName", e.target.value)}
                            placeholder="e.g. Tungsten Punch, Oil 68..."
                            className={`w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border ${
                              isLight
                                ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                                : "bg-[#161920] border-slate-700/80 text-white placeholder-slate-500 focus:border-amber-500"
                            }`}
                          />
                          {entryMode === "outward" && stockCheck && stockCheck.available !== undefined && (
                            <div className="mt-1 flex items-center justify-between text-[10px] font-mono px-1">
                              <span className={isLight ? "text-slate-500" : "text-slate-400"}>
                                Stock in {row.store}:
                              </span>
                              <span
                                className={`font-bold ${
                                  stockCheck.available <= 0
                                    ? "text-rose-600"
                                    : stockCheck.isExceeded
                                    ? "text-amber-600"
                                    : "text-emerald-700"
                                }`}
                              >
                                {stockCheck.available.toLocaleString()} {row.unit}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Quantity */}
                      <td className="py-2 px-2 w-24">
                        <div>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={row.quantity}
                            onChange={(e) => handleUpdateRow(row.rowId, "quantity", e.target.value)}
                            placeholder="0"
                            className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none border ${
                              stockCheck?.isExceeded
                                ? isLight
                                  ? "border-rose-400 bg-rose-50 text-rose-800 focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                                  : "border-rose-500 text-rose-300 focus:border-rose-400"
                                : isLight
                                ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                                : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                            }`}
                          />
                          {stockCheck?.isExceeded && (
                            <span className="text-[10px] text-rose-600 font-mono font-bold block mt-1">
                              Exceeds balance ({stockCheck.available})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Unit */}
                      <td className="py-2 px-2 w-24">
                        <select
                          value={row.unit}
                          onChange={(e) => handleUpdateRow(row.rowId, "unit", e.target.value)}
                          className={`w-full rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none border ${
                            isLight
                              ? "bg-white border-slate-300 text-slate-900 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                              : "bg-[#161920] border-slate-700/80 text-white focus:border-amber-500"
                          }`}
                        >
                          {STANDARD_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Person Name (Smaller cell replacing reason for removal) */}
                      <td className="py-2 px-2 w-36">
                        <input
                          type="text"
                          value={row.personName}
                          onChange={(e) => handleUpdateRow(row.rowId, "personName", e.target.value)}
                          placeholder={
                            entryMode === "inward"
                              ? "Receiver name"
                              : "Person name"
                          }
                          className={`w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border ${
                            isLight
                              ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                              : "bg-[#161920] border-slate-700/80 text-white placeholder-slate-500 focus:border-amber-500"
                          }`}
                        />
                      </td>

                      {/* Delete Row Button */}
                      <td className="py-2 px-2 w-10 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.rowId)}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isLight
                              ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              : "text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                          }`}
                          title="Delete Row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Spreadsheet Controls & Batch Save Action */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleAddRow}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
                  isLight
                    ? "bg-white hover:bg-slate-50 border-slate-300 text-slate-800"
                    : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200"
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-amber-600" />
                <span>Add Row</span>
              </button>

              <button
                type="button"
                onClick={handleAddFiveRows}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
                  isLight
                    ? "bg-white hover:bg-slate-50 border-slate-300 text-indigo-700"
                    : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300"
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                <span>+5 Rows</span>
              </button>

              <button
                type="button"
                onClick={handleClearAllRows}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl transition-all cursor-pointer border ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600"
                    : "bg-slate-900/60 hover:bg-slate-800/80 border-slate-800 text-slate-400"
                }`}
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPrintMode("empty");
                  setShowPrintModal(true);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shadow-2xs ${
                  isLight
                    ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900 shadow-xs"
                    : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300"
                }`}
                title="Print blank empty spreadsheet for daily handwriting logbook"
              >
                <Printer className="w-3.5 h-3.5 text-amber-600" />
                <span>Print Empty Logbook</span>
              </button>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <span
                className={`text-xs font-mono hidden md:inline ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}
              >
                {spreadsheetRows.length} rows staged
              </span>

              <button
                type="button"
                onClick={handleBatchSaveEntries}
                className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md w-full sm:w-auto ${
                  entryMode === "inward"
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                    : "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20"
                }`}
              >
                <Check className="w-4 h-4" />
                <span>
                  Batch Save {entryMode === "inward" ? "Inward (+)" : "Outward (-)"} Entries
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: SEARCH RECORDS & SUMMARY CARDS (MATCHING USER SCREENSHOT) */}
      {/* ------------------------------------------------------------- */}
      {subTab === "search" && (
        <div className="space-y-6 animate-fade-in">
          {/* SECTION 1: STORE ROOM INVENTORY INSIGHTS CARD */}
          <div
            className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-4 transition-all ${
              isLight
                ? "bg-white border-slate-200/90 shadow-slate-200/50"
                : "bg-[#161920] border-slate-800 shadow-xl"
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                <Boxes className="w-4 h-4 text-amber-500" />
                <span>STORE ROOM INVENTORY INSIGHTS</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Real-time Plant Metrics
              </span>
            </div>

            {/* 4 Insight Columns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. TOTAL SYSTEM ITEMS */}
              <div
                onClick={() => {
                  setFilterStore("all");
                  setFilterShelf("all");
                  setFilterType("all");
                }}
                className={`rounded-2xl p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                  isLight
                    ? "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/70"
                    : "bg-[#0F1115] border-slate-800 hover:bg-slate-900"
                }`}
                title="Click to view all records"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500">
                      TOTAL SYSTEM ITEMS
                    </span>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                        {summaryMetrics.totalRecords}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">records</span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-slate-950 flex items-center justify-center text-amber-400 shadow-xs">
                    <Boxes className="w-5 h-5 text-amber-400" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Net Stock: <strong className="font-mono font-bold text-slate-900 dark:text-white">{summaryMetrics.netStock} units</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                    {summaryMetrics.uniqueProducts} Products
                  </span>
                </div>
              </div>

              {/* 2. TOTAL ITEMS PER STORE */}
              <div
                className={`rounded-2xl p-4 border transition-all flex flex-col justify-between ${
                  isLight ? "bg-slate-50/70 border-slate-200/80" : "bg-[#0F1115] border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-500" />
                    TOTAL ITEMS PER STORE
                  </span>
                  <span className="text-[9px] font-mono text-slate-400">Click to filter</span>
                </div>
                <div className="space-y-1.5">
                  {/* Store A */}
                  <div
                    onClick={() => {
                      setFilterStore(filterStore === "Store A" ? "all" : "Store A");
                      setFilterShelf("all");
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${
                      filterStore === "Store A"
                        ? "bg-blue-100/70 border-blue-400 text-blue-950 ring-1 ring-blue-400"
                        : isLight
                        ? "bg-blue-50/60 hover:bg-blue-100/50 border-blue-200/70 text-blue-900"
                        : "bg-blue-950/20 hover:bg-blue-950/40 border-blue-900/40 text-blue-300"
                    }`}
                  >
                    <span className="font-bold">Store A</span>
                    <span className="font-mono text-[11px] font-semibold">
                      {summaryMetrics.storeACount} items ({summaryMetrics.storeAUnits} pcs)
                    </span>
                  </div>
                  {/* Store B */}
                  <div
                    onClick={() => {
                      setFilterStore(filterStore === "Store B" ? "all" : "Store B");
                      setFilterShelf("all");
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${
                      filterStore === "Store B"
                        ? "bg-amber-100/70 border-amber-400 text-amber-950 ring-1 ring-amber-400"
                        : isLight
                        ? "bg-amber-50/60 hover:bg-amber-100/50 border-amber-200/70 text-amber-900"
                        : "bg-amber-950/20 hover:bg-amber-950/40 border-amber-900/40 text-amber-300"
                    }`}
                  >
                    <span className="font-bold">Store B</span>
                    <span className="font-mono text-[11px] font-semibold">
                      {summaryMetrics.storeBCount} items ({summaryMetrics.storeBUnits} pcs)
                    </span>
                  </div>
                  {/* Store C */}
                  <div
                    onClick={() => {
                      setFilterStore(filterStore === "Store C" ? "all" : "Store C");
                      setFilterShelf("all");
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${
                      filterStore === "Store C"
                        ? "bg-emerald-100/70 border-emerald-400 text-emerald-950 ring-1 ring-emerald-400"
                        : isLight
                        ? "bg-emerald-50/60 hover:bg-emerald-100/50 border-emerald-200/70 text-emerald-900"
                        : "bg-emerald-950/20 hover:bg-emerald-950/40 border-emerald-900/40 text-emerald-300"
                    }`}
                  >
                    <span className="font-bold">Store C</span>
                    <span className="font-mono text-[11px] font-semibold">
                      {summaryMetrics.storeCCount} items ({summaryMetrics.storeCUnits} pcs)
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. ADDED THIS WEEK */}
              <div
                className={`rounded-2xl p-4 border transition-all flex flex-col justify-between ${
                  isLight ? "bg-slate-50/70 border-slate-200/80" : "bg-[#0F1115] border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      ADDED THIS WEEK
                    </span>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                        +{summaryMetrics.addedThisWeek}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">units inward</span>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center shadow-xs">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs my-2">
                  <span className="text-slate-600 dark:text-slate-400 font-medium text-[11px]">
                    {summaryMetrics.inwardBatchesCount} Inward Batches
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-emerald-300 text-emerald-800 dark:text-emerald-300 text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/30">
                    Last 7 Days
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFilterType("inward")}
                  className="w-full mt-1 py-1.5 px-3 rounded-xl border border-emerald-300 hover:border-emerald-400 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Filter Added Items</span>
                </button>
              </div>

              {/* 4. REMOVED THIS WEEK */}
              <div
                className={`rounded-2xl p-4 border transition-all flex flex-col justify-between ${
                  isLight ? "bg-slate-50/70 border-slate-200/80" : "bg-[#0F1115] border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      REMOVED THIS WEEK
                    </span>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-3xl font-black text-amber-700 dark:text-amber-400 font-mono tabular-nums">
                        -{summaryMetrics.removedThisWeek}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">units issued</span>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center shadow-xs">
                    <ArrowDownLeft className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs my-2">
                  <span className="text-slate-600 dark:text-slate-400 font-medium text-[11px]">
                    {summaryMetrics.outwardLogsCount} Issue Logs
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-emerald-300 text-emerald-800 dark:text-emerald-300 text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/30">
                    Net: {summaryMetrics.netWeekDifference >= 0 ? `+${summaryMetrics.netWeekDifference}` : summaryMetrics.netWeekDifference}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFilterType("outward")}
                  className="w-full mt-1 py-1.5 px-3 rounded-xl border border-amber-300 hover:border-amber-400 bg-amber-50/80 hover:bg-amber-100 text-amber-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Search When Removed</span>
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 2: SEARCH STORE INVENTORY & ENTRY REGISTER CARD */}
          <div
            className={`rounded-2xl p-5 sm:p-6 shadow-sm border space-y-5 transition-all ${
              isLight
                ? "bg-white border-slate-200/90 shadow-slate-200/50"
                : "bg-[#161920] border-slate-800 shadow-xl"
            }`}
          >
            {/* Header with Title and Mode Actions */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-800">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                    Search Store Inventory &amp; Entry Register
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Instant search by product removal date, store room, shelf location, or daily ledger
                  </p>
                </div>
              </div>

              {/* Action Pills */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFilterStore("all");
                    setFilterShelf("all");
                    setFilterType("all");
                    setFromDate("");
                    setToDate("");
                    setSearchQuery("");
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-2xs transition-all cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Table Search</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const toStr = now.toISOString().split("T")[0];
                    const past = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
                    setFromDate(past);
                    setToDate(toStr);
                    showToast("Filtered by last 3 days register entries.", "info");
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isLight
                      ? "bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                  <span>Daily Entry Register (3 Days)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPrintMode("records");
                    setShowPrintModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm transition-all cursor-pointer font-sans"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Daily Log Sheet (PDF)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (filteredRecords.length === 0) return;
                    const headers = ["Date", "Type", "Store", "Shelf Code", "Product Name", "Quantity", "Unit", "Person Name", "Remarks", "Created At"];
                    const rows = filteredRecords.map((r) => [
                      normalizeToISO(r.date) || r.date,
                      r.type.toUpperCase(),
                      r.store,
                      r.shelfCode,
                      `"${(r.productName || '').replace(/"/g, '""')}"`,
                      r.quantity,
                      r.unit,
                      `"${(r.personName || '').replace(/"/g, '""')}"`,
                      `"${(r.remarks || '').replace(/"/g, '""')}"`,
                      r.createdAt || ''
                    ]);
                    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement("a");
                    link.setAttribute("href", encodedUri);
                    link.setAttribute("download", `bhagwati_store_ledger_${new Date().toISOString().slice(0, 10)}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-2xs transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Movement Filter Row */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-slate-500">
                MOVEMENT FILTER:
              </span>
              <button
                type="button"
                onClick={() => setFilterType("all")}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  filterType === "all"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                All Records ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterType("outward")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  filterType === "outward"
                    ? "bg-amber-500 text-slate-950 border-amber-600 shadow-2xs"
                    : isLight
                    ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900"
                    : "bg-amber-950/30 hover:bg-amber-950/50 border-amber-500/40 text-amber-300"
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
                <span>📦 Removed from Store ({items.filter(i => i.type === "outward").length})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterType("inward")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  filterType === "inward"
                    ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs"
                    : isLight
                    ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900"
                    : "bg-emerald-950/30 hover:bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                <span>📦 Added to Store ({items.filter(i => i.type === "inward").length})</span>
              </button>
            </div>

            {/* 4 Stepped Columns: Date, Store, Shelf, Product/Item */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {/* 1. SELECT DATE */}
              <div>
                <label className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>1. SELECT DATE</span>
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setToDate(e.target.value);
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                      isLight
                        ? "bg-slate-50/70 border-slate-300 text-slate-800"
                        : "bg-[#0F1115] border-slate-700 text-white"
                    }`}
                  />
                  {fromDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setFromDate("");
                        setToDate("");
                      }}
                      className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  {fromDate ? `Filtered on ${fromDate}` : "Showing all dates"}
                </p>
              </div>

              {/* 2. SELECT STORE */}
              <div>
                <label className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>2. SELECT STORE</span>
                </label>
                <select
                  value={filterStore}
                  onChange={(e) => {
                    setFilterStore(e.target.value);
                    setFilterShelf("all");
                  }}
                  className={`w-full rounded-xl px-3 py-2 text-xs font-medium border focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                    isLight
                      ? "bg-slate-50/70 border-slate-300 text-slate-800"
                      : "bg-[#0F1115] border-slate-700 text-white"
                  }`}
                >
                  <option value="all">All Stores (Store A, Store B, Store C)</option>
                  <option value="Store A">Store A</option>
                  <option value="Store B">Store B</option>
                  <option value="Store C">Store C</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  Filter by store
                </p>
              </div>

              {/* 3. SELECT SHELF */}
              <div>
                <label className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mb-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>3. SELECT SHELF</span>
                </label>
                <select
                  value={filterShelf}
                  onChange={(e) => setFilterShelf(e.target.value)}
                  className={`w-full rounded-xl px-3 py-2 text-xs font-mono text-[11px] border focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                    isLight
                      ? "bg-slate-50/70 border-slate-300 text-slate-800"
                      : "bg-[#0F1115] border-slate-700 text-white"
                  }`}
                >
                  <option value="all">All Shelves ({shelves.filter((s) => filterStore === "all" || s.store === filterStore).length})</option>
                  {shelves
                    .filter((s) => filterStore === "all" || s.store === filterStore)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} {s.description ? `(${s.description})` : ""}
                      </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  Specific rack or shelf bin
                </p>
              </div>

              {/* 4. PRODUCT / ITEM */}
              <div>
                <label className="text-[11px] font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5 mb-1.5">
                  <Boxes className="w-3.5 h-3.5" />
                  <span>4. PRODUCT / ITEM</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, person, specs..."
                    className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                      isLight
                        ? "bg-slate-50/70 border-slate-300 text-slate-800 placeholder-slate-400"
                        : "bg-[#0F1115] border-slate-700 text-white placeholder-slate-500"
                    }`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  Instant search across materials &amp; staff
                </p>
              </div>
            </div>
          </div>

          {/* SECTION 3: SEARCH RESULTS & LEDGER TABLE CARD */}
          <div
            className={`rounded-2xl shadow-sm border overflow-hidden transition-all ${
              isLight
                ? "bg-white border-slate-200/90 shadow-slate-200/50"
                : "bg-[#161920] border-slate-800 shadow-xl"
            }`}
          >
            {/* Results Sub-header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Search Results:
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-amber-400 font-bold text-xs font-mono shadow-xs">
                  {filteredRecords.length} records found
                </span>
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Net Unit Balance: <strong className="font-mono font-bold text-slate-900 dark:text-white">{filteredNetUnitBalance}</strong>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr
                    className={`border-b font-mono uppercase text-[11px] tracking-wider ${
                      isLight
                        ? "bg-slate-50 text-slate-700 border-slate-200"
                        : "bg-[#12151C] text-slate-400 border-slate-800"
                    }`}
                  >
                    <th className="py-3 px-3 w-28 font-bold">DATE</th>
                    <th className="py-3 px-3 w-32 font-bold">TYPE</th>
                    <th className="py-3 px-3 w-24 font-bold">STORE</th>
                    <th className="py-3 px-3 min-w-[150px] font-bold">SHELF</th>
                    <th className="py-3 px-3 min-w-[220px] font-bold">PRODUCT / MATERIAL</th>
                    <th className="py-3 px-3 w-28 text-right font-bold">QUANTITY</th>
                    <th className="py-3 px-3 min-w-[180px] font-bold">PERSON TAKING / PUTTING</th>
                    <th className="py-3 px-3 min-w-[180px] font-bold">REMARKS / DETAILS</th>
                    <th className="py-3 px-3 w-20 text-center font-bold">ACTIONS</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y font-sans ${
                    isLight ? "divide-slate-100" : "divide-slate-800/60"
                  }`}
                >
                  {filteredRecords.map((item) => (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isLight ? "hover:bg-slate-50/80" : "hover:bg-slate-800/40"
                      }`}
                    >
                      {/* Date Tag */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded border border-amber-300 bg-amber-50/80 text-slate-800 font-mono text-xs font-medium">
                          {normalizeToISO(item.date) || item.date}
                        </span>
                      </td>

                      {/* Type */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {item.type === "inward" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold text-xs">
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                            ↓ IN (Added)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 font-bold text-xs">
                            <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
                            ↑ OUT (Removed)
                          </span>
                        )}
                      </td>

                      {/* Store */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold border ${
                            item.store === "Store A"
                              ? "bg-blue-50 text-blue-700 border-blue-300"
                              : item.store === "Store B"
                              ? "bg-amber-50 text-amber-800 border-amber-300"
                              : "bg-emerald-50 text-emerald-700 border-emerald-300"
                          }`}
                        >
                          {item.store}
                        </span>
                      </td>

                      {/* Shelf */}
                      <td className="py-3 px-3">
                        <div className="inline-block px-2 py-1 rounded border border-slate-300 bg-white font-mono text-xs text-slate-800 leading-tight">
                          {item.shelfCode}
                        </div>
                      </td>

                      {/* Product / Material */}
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white text-xs">
                          {item.productName}
                        </div>
                        {item.remarks && item.remarks.toLowerCase().includes("issued") && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.remarks}
                          </div>
                        )}
                      </td>

                      {/* Quantity */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-xs whitespace-nowrap">
                        <span className={item.type === "inward" ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-500"}>
                          {item.type === "inward" ? "+" : "-"} {item.quantity}{" "}
                          <span className="text-[10px] text-slate-500 font-normal uppercase">{item.unit}</span>
                        </span>
                      </td>

                      {/* Person Taking / Putting */}
                      <td className="py-3 px-3 text-xs text-slate-800 dark:text-slate-200">
                        {item.personName ? (
                          <div className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{item.personName}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Remarks / Details */}
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                        {item.remarks || "—"}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingRecord(item)}
                            className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="Edit Record"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordToDelete(item)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Boxes className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-xs font-medium">No store inventory records matched your filters.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery("");
                            setFilterStore("all");
                            setFilterShelf("all");
                            setFilterType("all");
                            setFromDate("");
                            setToDate("");
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Clear All Filters</span>
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 3: SHELVES DIRECTORY & MANAGEMENT */}
      {/* ------------------------------------------------------------- */}
      {subTab === "shelves" && (
        <div
          className={`rounded-2xl p-6 shadow-sm border space-y-6 transition-all ${
            isLight
              ? "bg-white border-slate-200/90"
              : "bg-[#161920] border-slate-800 shadow-xl"
          }`}
        >
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
              isLight ? "border-slate-200" : "border-slate-800"
            }`}
          >
            <div>
              <h3
                className={`text-base font-bold flex items-center gap-2 uppercase tracking-wide ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                <Layers className="w-5 h-5 text-emerald-600" />
                Physical Shelves Directory &bull; Store A, Store B, Store C
              </h3>
              <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                Organize factory floor storage bins, racks, and tooling locations.
              </p>
            </div>

            <button
              onClick={() => setShowCreateShelfModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-sm uppercase tracking-wider"
            >
              <FolderPlus className="w-4 h-4" />
              <span>+ Create New Shelf</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(["Store A", "Store B", "Store C"] as StoreName[]).map((st) => {
              const storeShelves = shelves.filter((s) => s.store === st);
              const storeItemsCount = items.filter((i) => i.store === st).length;

              return (
                <div
                  key={st}
                  className={`rounded-xl p-4 space-y-3 border ${
                    isLight ? "bg-slate-50/70 border-slate-200" : "bg-[#0F1115] border-slate-800"
                  }`}
                >
                  <div
                    className={`flex items-center justify-between pb-2 border-b ${
                      isLight ? "border-slate-200" : "border-slate-800/80"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Building2
                        className={`w-4 h-4 ${
                          st === "Store A"
                            ? "text-indigo-600"
                            : st === "Store B"
                            ? "text-amber-600"
                            : "text-emerald-600"
                        }`}
                      />
                      <h4 className={`font-bold text-sm ${isLight ? "text-slate-900" : "text-white"}`}>
                        {st}
                      </h4>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
                        isLight
                          ? "bg-white border-slate-200 text-slate-700"
                          : "bg-slate-900 border-slate-700/80 text-slate-300"
                      }`}
                    >
                      {storeShelves.length} Shelves &bull; {storeItemsCount} Logs
                    </span>
                  </div>

                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {storeShelves.map((shelf) => {
                      const shelfEntriesCount = items.filter((i) => i.shelfId === shelf.id).length;
                      return (
                        <div
                          key={shelf.id}
                          className={`p-3 rounded-lg flex items-start justify-between gap-2 transition-all border ${
                            isLight
                              ? "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                              : "bg-[#161920] border-slate-800/80 hover:border-slate-700"
                          }`}
                        >
                          <div className="space-y-1">
                            <div
                              className={`text-xs font-mono font-bold ${
                                isLight ? "text-slate-900" : "text-slate-200"
                              }`}
                            >
                              {shelf.code}
                            </div>
                            {shelf.description && (
                              <p
                                className={`text-[11px] leading-tight ${
                                  isLight ? "text-slate-600" : "text-slate-400"
                                }`}
                              >
                                {shelf.description}
                              </p>
                            )}
                            <div
                              className={`text-[10px] font-mono ${
                                isLight ? "text-slate-400" : "text-slate-500"
                              }`}
                            >
                              {shelfEntriesCount} item entries logged
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setShelfToDelete(shelf)}
                            className={`p-1 rounded transition-colors ${
                              isLight
                                ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                : "text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                            }`}
                            title="Delete Shelf"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}

                    {storeShelves.length === 0 && (
                      <div
                        className={`text-center py-6 text-xs ${
                          isLight ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        No shelves defined for {st}.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: CREATE NEW SHELF */}
      {/* ------------------------------------------------------------- */}
      {showCreateShelfModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateShelfModal(false);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <h4 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-indigo-600" />
                Create New Store Shelf
              </h4>
              <button
                onClick={() => setShowCreateShelfModal(false)}
                className={isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateShelfSubmit} className="space-y-4">
              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Store Location
                </label>
                <select
                  value={newShelfStore}
                  onChange={(e) => setNewShelfStore(e.target.value as StoreName)}
                  className={`w-full rounded-xl px-3 py-2 text-xs font-bold focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                  }`}
                >
                  <option value="Store A">Store A</option>
                  <option value="Store B">Store B</option>
                  <option value="Store C">Store C</option>
                </select>
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Shelf Code / Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newShelfCode}
                  onChange={(e) => setNewShelfCode(e.target.value)}
                  placeholder="e.g. A-05 (Die Cutting Bed Spares)"
                  className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500"
                  }`}
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Description / Stored Category
                </label>
                <textarea
                  rows={2}
                  value={newShelfDesc}
                  onChange={(e) => setNewShelfDesc(e.target.value)}
                  placeholder="Optional notes regarding types of parts stored on this rack/shelf"
                  className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500"
                  }`}
                />
              </div>

              <div
                className={`flex items-center justify-end gap-2 pt-2 border-t ${
                  isLight ? "border-slate-200" : "border-slate-800"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setShowCreateShelfModal(false)}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    isLight
                      ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
                >
                  Save Shelf
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: EDIT STORE RECORD */}
      {/* ------------------------------------------------------------- */}
      {editingRecord && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingRecord(null);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <h4 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-amber-600" />
                Edit Store Record
              </h4>
              <button
                onClick={() => setEditingRecord(null)}
                className={isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedRecord} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Movement Type
                  </label>
                  <select
                    value={editingRecord.type}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, type: e.target.value as "inward" | "outward" })
                    }
                    className={`w-full rounded-xl px-3 py-2 text-xs font-bold focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    <option value="inward">Inward (+)</option>
                    <option value="outward">Outward (-)</option>
                  </select>
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Date
                  </label>
                  <input
                    type="date"
                    value={editingRecord.date}
                    onChange={(e) => setEditingRecord({ ...editingRecord, date: e.target.value })}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Store
                  </label>
                  <select
                    value={editingRecord.store}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, store: e.target.value as StoreName })
                    }
                    className={`w-full rounded-xl px-3 py-2 text-xs font-bold focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    <option value="Store A">Store A</option>
                    <option value="Store B">Store B</option>
                    <option value="Store C">Store C</option>
                  </select>
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Shelf
                  </label>
                  <select
                    value={editingRecord.shelfId}
                    onChange={(e) => {
                      const shelf = shelves.find((s) => s.id === e.target.value);
                      setEditingRecord({
                        ...editingRecord,
                        shelfId: e.target.value,
                        shelfCode: shelf ? shelf.code : editingRecord.shelfCode,
                      });
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono text-[11px] focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    {shelves
                      .filter((s) => s.store === editingRecord.store)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Product / Item Name
                </label>
                <input
                  type="text"
                  required
                  value={editingRecord.productName}
                  onChange={(e) => setEditingRecord({ ...editingRecord, productName: e.target.value })}
                  className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingRecord.quantity}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, quantity: parseFloat(e.target.value) || 0 })
                    }
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Unit
                  </label>
                  <select
                    value={editingRecord.unit}
                    onChange={(e) => setEditingRecord({ ...editingRecord, unit: e.target.value })}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    {STANDARD_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Person Name
                  </label>
                  <input
                    type="text"
                    value={editingRecord.personName || ""}
                    onChange={(e) => setEditingRecord({ ...editingRecord, personName: e.target.value })}
                    placeholder="e.g. Ramesh"
                    className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Remarks / Reason
                  </label>
                  <input
                    type="text"
                    value={editingRecord.remarks || ""}
                    onChange={(e) => setEditingRecord({ ...editingRecord, remarks: e.target.value })}
                    placeholder="Optional notes"
                    className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>
              </div>

              <div
                className={`flex items-center justify-end gap-2 pt-2 border-t ${
                  isLight ? "border-slate-200" : "border-slate-800"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    isLight
                      ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: DELETE RECORD CONFIRMATION */}
      {/* ------------------------------------------------------------- */}
      {recordToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setRecordToDelete(null);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 border ${
              isLight
                ? "bg-white border-rose-200 text-slate-900"
                : "bg-[#1A1D23] border-rose-500/30 text-white"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? "bg-rose-50 text-rose-600 border-rose-200"
                    : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                }`}
              >
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider">
                  Delete Store Entry?
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  This will remove the entry from the physical store ledger.
                </p>
              </div>
            </div>

            <div
              className={`p-3 rounded-xl border text-xs font-mono space-y-1 ${
                isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-[#12141A] border-slate-800 text-slate-300"
              }`}
            >
              <div>
                Item: <span className="font-bold">{recordToDelete.productName}</span>
              </div>
              <div>
                Qty: <span className="text-amber-700 font-bold">{recordToDelete.quantity} {recordToDelete.unit}</span> ({recordToDelete.type})
              </div>
              <div>
                Location: <span className="text-indigo-700">{recordToDelete.store} &bull; {recordToDelete.shelfCode}</span>
              </div>
            </div>

            <div
              className={`flex items-center justify-end gap-2 pt-2 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRecord}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                Yes, Delete Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: DELETE SHELF CONFIRMATION */}
      {/* ------------------------------------------------------------- */}
      {shelfToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShelfToDelete(null);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 border ${
              isLight
                ? "bg-white border-rose-200 text-slate-900"
                : "bg-[#1A1D23] border-rose-500/30 text-white"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? "bg-rose-50 text-rose-600 border-rose-200"
                    : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider">
                  Delete Shelf?
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Are you sure you want to remove shelf "{shelfToDelete.code}" from {shelfToDelete.store}?
                </p>
              </div>
            </div>

            <div
              className={`flex items-center justify-end gap-2 pt-2 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setShelfToDelete(null)}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteShelf}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                Yes, Delete Shelf
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: OFFICIAL PRINTABLE DAILY STORE ROOM LOGBOOK (BLANK SHEET) */}
      {/* ------------------------------------------------------------- */}
      {showPrintModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPrintModal(false);
          }}
          className="print-modal-container print-modal-overlay fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
        >
          {/* Print CSS styles to ensure flawless A4 paper output in every browser/iframe */}
          <style dangerouslySetInnerHTML={{
            __html: `
              @media print {
                /* Hide UI elements outside the printable sheet */
                #app-root-container > header,
                #app-root-container > div:first-child,
                #bhagwati-store-room-root > *:not(.print-modal-container),
                .print-controls-bar,
                .print-modal-header,
                .print-close-btn,
                .print-modal-footer,
                .print-context-banner,
                .print\\:hidden,
                .no-print {
                  display: none !important;
                }

                body, html {
                  background: white !important;
                  color: black !important;
                  height: auto !important;
                  overflow: visible !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }

                #root, #app-root-container, main, #bhagwati-store-room-root {
                  padding: 0 !important;
                  margin: 0 !important;
                  width: 100% !important;
                  overflow: visible !important;
                  display: block !important;
                  background: white !important;
                }

                .print-modal-overlay {
                  position: static !important;
                  inset: auto !important;
                  background: white !important;
                  padding: 0 !important;
                  margin: 0 !important;
                  overflow: visible !important;
                  display: block !important;
                  width: 100% !important;
                }

                .print-modal-card {
                  position: static !important;
                  max-width: 100% !important;
                  width: 100% !important;
                  box-shadow: none !important;
                  border: none !important;
                  padding: 0 !important;
                  margin: 0 !important;
                  background: white !important;
                  color: black !important;
                  display: block !important;
                }

                #printable-daily-logbook {
                  display: block !important;
                  position: static !important;
                  width: 100% !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  background: white !important;
                  color: black !important;
                  border: none !important;
                  box-shadow: none !important;
                }

                @page {
                  size: A4 portrait;
                  margin: 8mm 6mm;
                }
              }
            `
          }} />

          {/* Prominent Floating Close Button always pinned to top right of viewport */}
          <button
            type="button"
            onClick={() => setShowPrintModal(false)}
            className="print-close-btn fixed top-3 right-3 sm:top-5 sm:right-6 z-[80] bg-rose-600 hover:bg-rose-700 active:scale-95 text-white px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-2xl flex items-center gap-2 cursor-pointer transition-all border border-rose-300 print:hidden"
            title="Close Sheet Preview (or press Escape)"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>Close Sheet (Esc)</span>
          </button>

          <div
            className={`print-modal-card rounded-2xl p-4 sm:p-6 max-w-5xl w-full shadow-2xl space-y-5 my-4 border relative ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            {/* Modal Header */}
            <div
              className={`print-modal-header flex items-center justify-between pb-3 border-b sticky top-0 bg-inherit z-10 ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <div>
                <h4 className="text-base font-black uppercase tracking-wider flex items-center gap-2">
                  <Printer className="w-5 h-5 text-amber-600" />
                  Printable Daily Store Room Logbook &amp; Register
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Official A4 format with empty date column ready for shopfloor handwriting, stock inward/outward records, and supervisor sign-offs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                }`}
                title="Close Sheet"
              >
                <X className="w-4 h-4" />
                <span>Close (Esc)</span>
              </button>
            </div>

            {/* Sub-Header Notice Banner */}
            <div
              className={`print-context-banner p-3 rounded-xl border flex items-center justify-between text-xs ${
                isLight
                  ? "bg-amber-50/80 border-amber-200 text-amber-900"
                  : "bg-amber-950/20 border-amber-500/30 text-amber-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Shopfloor Logbook Active:</strong> Date column is empty for pen entry. Adjust rows or store filter below, then click Print Document or press Ctrl + P.
                </span>
              </div>
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-black/10">
                A4 PORTRAIT
              </span>
            </div>

            {/* Print Controls Bar */}
            <div
              className={`print-controls-bar flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border text-xs ${
                isLight ? "bg-slate-50 border-slate-200 text-slate-800" : "bg-[#12141A] border-slate-800 text-white"
              }`}
            >
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <label
                    className={`text-[10px] uppercase font-mono block mb-1 font-bold ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Store Location
                  </label>
                  <select
                    value={printStore}
                    onChange={(e) => setPrintStore(e.target.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900"
                        : "bg-[#161920] border-slate-700 text-white"
                    }`}
                  >
                    <option value="All Stores">All Stores (Store A, Store B, Store C)</option>
                    <option value="Store A">Store A</option>
                    <option value="Store B">Store B</option>
                    <option value="Store C">Store C</option>
                  </select>
                </div>

                <div>
                  <label
                    className={`text-[10px] uppercase font-mono block mb-1 font-bold ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Register Header Date
                  </label>
                  <input
                    type="date"
                    value={printDate}
                    onChange={(e) => setPrintDate(e.target.value)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900"
                        : "bg-[#161920] border-slate-700 text-white"
                    }`}
                  />
                </div>

                <div>
                  <label
                    className={`text-[10px] uppercase font-mono block mb-1 font-bold ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Blank Rows Count
                  </label>
                  <select
                    value={emptyRowCount}
                    onChange={(e) => setEmptyRowCount(Number(e.target.value))}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900"
                        : "bg-[#161920] border-slate-700 text-white"
                    }`}
                  >
                    <option value={18}>18 Rows (Spacious Lines)</option>
                    <option value={22}>22 Rows (Standard A4 Page)</option>
                    <option value={25}>25 Rows (High-Density A4)</option>
                    <option value={30}>30 Rows (Extended Shift Register)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isLight
                      ? "bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                  }`}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleTriggerPrint}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                  title="Print blank logbook or save as PDF"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Document (Ctrl + P)</span>
                </button>
              </div>
            </div>

            {/* Printable Paper Document Container */}
            <div
              id="printable-daily-logbook"
              className="bg-white text-black p-6 sm:p-8 rounded-lg shadow-xs font-sans border border-slate-300 print:border-none print:shadow-none print:p-0"
            >
              {/* Document Header */}
              <div className="border-b-2 border-black pb-3 mb-3 text-center">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-gray-700 border-b border-gray-300 pb-1 mb-2">
                  <span>BHAGWATI UDYOG &bull; MANUFACTURING &amp; PRESS DIVISION</span>
                  <span>FORM NO: BU-STR-LOG-01</span>
                  <span>QUALITY / STORE LOGBOOK</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-black">
                  DAILY STORE ROOM LOGBOOK &amp; MATERIAL MOVEMENT REGISTER
                </h1>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-800 mt-0.5">
                  Official Shopfloor Clipboard Register for Manual Physical Logging
                </p>

                {/* Metadata Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono mt-3 border border-black p-2 bg-gray-50 text-left font-semibold">
                  <div>
                    <span className="text-gray-600 block text-[9px] uppercase">Store Location:</span>
                    <strong className="text-black text-xs">{printStore}</strong>
                  </div>
                  <div>
                    <span className="text-gray-600 block text-[9px] uppercase">Register Date:</span>
                    <strong className="text-black text-xs">{formatToDDMMYY(printDate)} ({printDate})</strong>
                  </div>
                  <div>
                    <span className="text-gray-600 block text-[9px] uppercase">Shift:</span>
                    <span className="text-black text-[10px]">[ ] 1st (07-15) [ ] 2nd (15-23) [ ] 3rd</span>
                  </div>
                  <div>
                    <span className="text-gray-600 block text-[9px] uppercase">Sheet Register ID:</span>
                    <strong className="text-black text-xs font-mono">BU-STR-{printDate.replace(/-/g, "")}</strong>
                  </div>
                </div>
              </div>

              {/* TABLE: EMPTY SPREADSHEET LOGBOOK WITH BLANK DATE COLUMN */}
              <div className="space-y-3">
                <table className="w-full text-left text-[11px] border-collapse border-2 border-black">
                  <thead>
                    <tr className="bg-gray-200 border-b-2 border-black text-black font-bold text-center">
                      <th className="border border-black p-1.5 w-8">#</th>
                      <th className="border border-black p-1.5 w-20">
                        Date
                        <span className="block text-[8px] font-normal text-gray-700">DD/MM/YY</span>
                      </th>
                      <th className="border border-black p-1.5 w-16">Store</th>
                      <th className="border border-black p-1.5 w-24">Shelf / Rack</th>
                      <th className="border border-black p-1.5 text-left pl-2">Product / Material Description</th>
                      <th className="border border-black p-1.5 w-14 text-center">Inward<br/><span className="text-[8px] font-normal">[ ✔ IN ]</span></th>
                      <th className="border border-black p-1.5 w-14 text-center">Outward<br/><span className="text-[8px] font-normal">[ ✔ OUT ]</span></th>
                      <th className="border border-black p-1.5 w-16 text-right pr-2">Qty</th>
                      <th className="border border-black p-1.5 w-14 text-center">Unit</th>
                      <th className="border border-black p-1.5 w-28 text-left pl-2">Handled By / Person Name</th>
                      <th className="border border-black p-1.5 w-24 text-center">Signature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: emptyRowCount }).map((_, idx) => (
                      <tr key={`blank-row-${idx}`} className="border-b border-black h-8 leading-tight">
                        <td className="border border-black p-1 text-center font-mono text-gray-600 font-bold text-[10px]">
                          {idx + 1}
                        </td>
                        {/* Empty Date column for pen entry as requested */}
                        <td className="border border-black p-1 text-center font-mono text-[10px]">
                          &nbsp;
                        </td>
                        <td className="border border-black p-1 text-center font-bold text-[10px]">
                          {printStore !== "All Stores" ? printStore : ""}
                        </td>
                        <td className="border border-black p-1 font-mono text-[10px]"></td>
                        <td className="border border-black p-1"></td>
                        <td className="border border-black p-1 text-center text-gray-500 font-mono text-xs font-bold">[   ]</td>
                        <td className="border border-black p-1 text-center text-gray-500 font-mono text-xs font-bold">[   ]</td>
                        <td className="border border-black p-1 text-right"></td>
                        <td className="border border-black p-1 text-center text-gray-400 text-[10px]">
                          {idx === 0 ? "Pcs/Kg" : ""}
                        </td>
                        <td className="border border-black p-1"></td>
                        <td className="border border-black p-1 text-center text-gray-300">____________</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Shift Tally & Discrepancy Box */}
                <div className="grid grid-cols-2 gap-4 border border-black p-2.5 text-[10px] font-mono bg-gray-50">
                  <div>
                    <p className="font-bold uppercase text-black mb-1">Shift Inward / Outward Summary Tally:</p>
                    <div className="flex gap-4">
                      <span>Total Inward Items: [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]</span>
                      <span>Total Outward Items: [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]</span>
                    </div>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-black mb-1">Floor Handover Notes / Discrepancies:</p>
                    <div className="border-b border-gray-400 pb-3"></div>
                  </div>
                </div>
              </div>

              {/* Physical Signatures & Approvals Footer */}
              <div className="grid grid-cols-3 gap-6 pt-5 mt-3 border-t-2 border-black text-center text-[10px] font-bold uppercase tracking-wider">
                <div>
                  <div className="border-b border-dashed border-black pb-8"></div>
                  <p className="mt-1.5 text-black">Storekeeper / Log Incharge</p>
                  <p className="text-[8px] font-normal text-gray-600 font-mono">Sign &amp; Employee ID</p>
                </div>
                <div>
                  <div className="border-b border-dashed border-black pb-8"></div>
                  <p className="mt-1.5 text-black">Plant Production Manager</p>
                  <p className="text-[8px] font-normal text-gray-600 font-mono">Verified &amp; Reconciled</p>
                </div>
                <div>
                  <div className="border-b border-dashed border-black pb-8"></div>
                  <p className="mt-1.5 text-black">Security / Gate Audit Officer</p>
                  <p className="text-[8px] font-normal text-gray-600 font-mono">Material Gate Pass Check</p>
                </div>
              </div>
            </div>

            {/* Modal Bottom Footer Actions */}
            <div
              className={`print-modal-footer flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                }`}
              >
                <X className="w-4 h-4" />
                <span>Close Log Sheet [Esc]</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleTriggerPrint}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Blank Logbook (Ctrl + P)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: BACKUP & SAFETY */}
      {/* ------------------------------------------------------------- */}
      {showBackupModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBackupModal(false);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <h4 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-600" />
                Store Room Backup &amp; Data Safety
              </h4>
              <button
                onClick={() => setShowBackupModal(false)}
                className={isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`space-y-4 text-xs ${isLight ? "text-slate-700" : "text-slate-300"}`}>
              <p className="leading-relaxed">
                All store entries and shelves are continuously preserved in your browser's local database storage (keys: <code className="text-amber-600 font-mono font-bold">bu_shelves_v2</code> and <code className="text-amber-600 font-mono font-bold">bu_items_v2</code>).
              </p>

              <div
                className={`p-3 rounded-xl border space-y-1 font-mono text-[11px] ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#12141A] border-slate-800"
                }`}
              >
                <div className="flex justify-between">
                  <span className={isLight ? "text-slate-500" : "text-slate-500"}>Total Shelves:</span>
                  <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{shelves.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className={isLight ? "text-slate-500" : "text-slate-500"}>Total Ledger Entries:</span>
                  <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{items.length}</span>
                </div>
              </div>

              {backupRestoreMessage && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    isLight
                      ? "bg-indigo-50 border-indigo-200 text-indigo-900"
                      : "bg-indigo-950/80 border-indigo-500/40 text-indigo-200"
                  }`}
                >
                  {backupRestoreMessage}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm uppercase tracking-wider"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Full JSON Database Backup</span>
                </button>

                <div>
                  <label
                    className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 ${
                      isLight ? "text-slate-600" : "text-slate-400"
                    }`}
                  >
                    Restore Previous Store Backup (.json)
                  </label>
                  <label
                    className={`w-full py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer border text-xs font-bold ${
                      isLight
                        ? "bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800"
                        : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                    }`}
                  >
                    <Upload className="w-4 h-4 text-indigo-600" />
                    <span>Upload &amp; Restore Backup</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Reset Store Room Data Section */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <span className={`block text-[10px] font-bold uppercase tracking-wider ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                    Store Room Reset Options
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResetStoreModal(true)}
                      className="py-2 px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Store Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllItemsOnly}
                      className="py-2 px-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 hover:bg-amber-100 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Items (Keep Shelves)</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono">
                    Reset safely restores default Store A, Store B, Store C test records or clears logged entries without affecting Bottom Cup data.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 5: RESET STORE ROOM DATA CONFIRMATION */}
      {/* ------------------------------------------------------------- */}
      {showResetStoreModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowResetStoreModal(false);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 border ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? "bg-rose-50 text-rose-600 border-rose-200"
                    : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider">
                  Reset Store Room Data?
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Restore clean benchmark shelves and items across Store A, Store B, Store C.
                </p>
              </div>
            </div>

            <p className={`text-xs ${isLight ? "text-slate-600" : "text-slate-400"}`}>
              This only resets the Store Room ledger. Your Bottom Cup manufacturing logs, reels, and production data will remain completely untouched.
            </p>

            <div
              className={`flex items-center justify-end gap-2 pt-2 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setShowResetStoreModal(false)}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetStoreRoomData}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                Confirm Store Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StoreRoomManagement;
