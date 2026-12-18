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
  FileText,
  Database,
  Building2,
  RefreshCw,
  FolderPlus,
  Tag,
  Hash,
  Info,
  PackageCheck,
  ChevronDown,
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
  date: string; // YYYY-MM-DD
  store: StoreName;
  shelfId: string;
  shelfCode: string;
  productName: string;
  quantity: number;
  unit: string;
  remarks?: string;
  createdAt: string;
}

export interface SpreadsheetRow {
  rowId: string;
  date: string;
  store: StoreName;
  shelfId: string;
  productName: string;
  quantity: string;
  unit: string;
  remarks: string;
}

const STORAGE_KEY_SHELVES = "bu_shelves_v2";
const STORAGE_KEY_ITEMS = "bu_items_v2";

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
  // Store A
  { id: "sh-a1", store: "Store A", code: "A-01 (Raw Sheets & Strips)", description: "Raw material coils and slit sheets", createdAt: "2026-07-01" },
  { id: "sh-a2", store: "Store A", code: "A-02 (Cutting Dies & Punches)", description: "Tooling dies, punches and cut blades", createdAt: "2026-07-01" },
  { id: "sh-a3", store: "Store A", code: "A-03 (Press Machine Spares)", description: "Hydraulic valves, seal kits, bearings", createdAt: "2026-07-01" },
  { id: "sh-a4", store: "Store A", code: "A-04 (Hardware & Fasteners)", description: "Bolts, Allen keys, washers and clamps", createdAt: "2026-07-01" },
  // Store B
  { id: "sh-b1", store: "Store B", code: "B-01 (Finished Bottom Cups)", description: "Packed finished bottom cup cartons", createdAt: "2026-07-01" },
  { id: "sh-b2", store: "Store B", code: "B-02 (Corrugated Boxes)", description: "Outer packing boxes and liners", createdAt: "2026-07-01" },
  { id: "sh-b3", store: "Store B", code: "B-03 (Strapping & Tape)", description: "BOPP tapes, strapping rolls, shrink wrap", createdAt: "2026-07-01" },
  { id: "sh-b4", store: "Store B", code: "B-04 (Secondary Scrap)", description: "Collected trimmings and scrap containers", createdAt: "2026-07-01" },
  // Store C
  { id: "sh-c1", store: "Store C", code: "C-01 (Lubricants & Oils)", description: "Hydraulic oil ISO 68, gear grease, coolant", createdAt: "2026-07-01" },
  { id: "sh-c2", store: "Store C", code: "C-02 (Electrical & Sensors)", description: "Proximity sensors, relays, wiring looms", createdAt: "2026-07-01" },
  { id: "sh-c3", store: "Store C", code: "C-03 (Safety & PPE)", description: "Kevlar gloves, ear plugs, safety goggles", createdAt: "2026-07-01" },
  { id: "sh-c4", store: "Store C", code: "C-04 (Floor Maintenance Tools)", description: "Wrenches, grease guns, air blowers", createdAt: "2026-07-01" },
];

const INITIAL_DEFAULT_ITEMS: StoreEntry[] = [
  {
    id: "itm-1",
    type: "inward",
    date: "2026-10-15",
    store: "Store A",
    shelfId: "sh-a2",
    shelfCode: "A-02 (Cutting Dies & Punches)",
    productName: "Tungsten Carbide Cup Punch Ø 52mm",
    quantity: 12,
    unit: "Sets",
    remarks: "Received from Apex Precision Tooling, Batch #881",
    createdAt: "2026-10-15T09:00:00Z",
  },
  {
    id: "itm-2",
    type: "inward",
    date: "2026-10-18",
    store: "Store C",
    shelfId: "sh-c1",
    shelfCode: "C-01 (Lubricants & Oils)",
    productName: "Hydraulic Oil ISO VG 68",
    quantity: 4,
    unit: "Drums",
    remarks: "Castrol Industrial 210L drums for Press Line 1 & 2",
    createdAt: "2026-10-18T10:30:00Z",
  },
  {
    id: "itm-3",
    type: "inward",
    date: "2026-10-20",
    store: "Store B",
    shelfId: "sh-b2",
    shelfCode: "B-02 (Corrugated Boxes)",
    productName: "Heavy Duty Corrugated Carton (500-cup)",
    quantity: 2500,
    unit: "Pcs",
    remarks: "Standard size packing boxes from Shree Packaging",
    createdAt: "2026-10-20T11:00:00Z",
  },
  {
    id: "itm-4",
    type: "outward",
    date: "2026-10-22",
    store: "Store A",
    shelfId: "sh-a2",
    shelfCode: "A-02 (Cutting Dies & Punches)",
    productName: "Tungsten Carbide Cup Punch Ø 52mm",
    quantity: 2,
    unit: "Sets",
    remarks: "Issued to Line 2 (Shatrughan group) for scheduled tooling change",
    createdAt: "2026-10-22T14:15:00Z",
  },
  {
    id: "itm-5",
    type: "inward",
    date: "2026-10-24",
    store: "Store C",
    shelfId: "sh-c3",
    shelfCode: "C-03 (Safety & PPE)",
    productName: "Industrial Cut-Resistant Gloves (Size L)",
    quantity: 100,
    unit: "Pairs",
    remarks: "Quarterly factory floor allocation",
    createdAt: "2026-10-24T08:45:00Z",
  },
  {
    id: "itm-6",
    type: "outward",
    date: "2026-10-25",
    store: "Store C",
    shelfId: "sh-c1",
    shelfCode: "C-01 (Lubricants & Oils)",
    productName: "Hydraulic Oil ISO VG 68",
    quantity: 1,
    unit: "Drums",
    remarks: "Issued for Line 3 reservoir replenishment",
    createdAt: "2026-10-25T16:00:00Z",
  },
  {
    id: "itm-7",
    type: "inward",
    date: "2026-10-27",
    store: "Store A",
    shelfId: "sh-a3",
    shelfCode: "A-03 (Press Machine Spares)",
    productName: "SKF High-Load Deep Groove Bearings #6308",
    quantity: 16,
    unit: "Pcs",
    remarks: "Critical breakdown reserve stock",
    createdAt: "2026-10-27T10:00:00Z",
  },
  {
    id: "itm-8",
    type: "outward",
    date: "2026-10-28",
    store: "Store B",
    shelfId: "sh-b2",
    shelfCode: "B-02 (Corrugated Boxes)",
    productName: "Heavy Duty Corrugated Carton (500-cup)",
    quantity: 400,
    unit: "Pcs",
    remarks: "Dispatched to finished goods packing line",
    createdAt: "2026-10-28T13:30:00Z",
  },
];

export default function StoreRoom() {
  // Navigation sub-tab: "entries" (Spreadsheet Mode) vs "records" (Search Records) vs "shelves"
  const [subTab, setSubTab] = useState<"entries" | "records" | "shelves">("entries");

  // Persistent Shelves State
  const [shelves, setShelves] = useState<Shelf[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SHELVES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error("Failed to load shelves from localStorage", e);
    }
    return INITIAL_DEFAULT_SHELVES;
  });

  // Persistent Items/Entries State
  const [items, setItems] = useState<StoreEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ITEMS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error("Failed to load items from localStorage", e);
    }
    return INITIAL_DEFAULT_ITEMS;
  });

  // Save to localStorage when state changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SHELVES, JSON.stringify(shelves));
    } catch (e) {
      console.error("Failed to save shelves to localStorage", e);
    }
  }, [shelves]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch (e) {
      console.error("Failed to save items to localStorage", e);
    }
  }, [items]);

  // Today's date string
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  // -------------------------------------------------------------
  // SUB-SECTION A: "Make Entries" (Spreadsheet Mode) State
  // -------------------------------------------------------------
  const [entryMode, setEntryMode] = useState<"inward" | "outward">("inward");

  const createBlankRow = (initialStore: StoreName = "Store A"): SpreadsheetRow => {
    const storeShelves = shelves.filter((s) => s.store === initialStore);
    const defaultShelfId = storeShelves[0]?.id || "";
    return {
      rowId: `r-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      date: todayStr,
      store: initialStore,
      shelfId: defaultShelfId,
      productName: "",
      quantity: "",
      unit: "Pcs",
      remarks: "",
    };
  };

  const [spreadsheetRows, setSpreadsheetRows] = useState<SpreadsheetRow[]>([
    createBlankRow("Store A"),
    createBlankRow("Store A"),
    createBlankRow("Store B"),
  ]);

  const [entrySuccessToast, setEntrySuccessToast] = useState<string | null>(null);

  // Compute Current Stock Balance Map: Key = `store:productName:unit` -> balance
  const currentStockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const key = `${item.store}::${item.productName.trim().toLowerCase()}::${item.unit.trim().toLowerCase()}`;
      const current = map.get(key) || 0;
      if (item.type === "inward") {
        map.set(key, current + item.quantity);
      } else {
        map.set(key, Math.max(0, current - item.quantity));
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

  // Check stock for a given row in outward mode
  const getRowStockInfo = (row: SpreadsheetRow) => {
    if (!row.productName.trim()) return null;
    const key = `${row.store}::${row.productName.trim().toLowerCase()}::${row.unit.trim().toLowerCase()}`;
    const available = currentStockMap.get(key) ?? 0;
    const requestedQty = parseFloat(row.quantity) || 0;
    const isExceeded = entryMode === "outward" && requestedQty > 0 && requestedQty > available;
    return { available, isExceeded, requestedQty };
  };

  const handleUpdateRow = (rowId: string, field: keyof SpreadsheetRow, value: any) => {
    setSpreadsheetRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const updated = { ...r, [field]: value };
        // If store changed, adjust shelf to first shelf of that store
        if (field === "store") {
          const matchingShelves = shelves.filter((s) => s.store === value);
          if (matchingShelves.length > 0) {
            updated.shelfId = matchingShelves[0].id;
          } else {
            updated.shelfId = "";
          }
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
  };

  const handleBatchSaveEntries = () => {
    const validRows: StoreEntry[] = [];
    const errors: string[] = [];

    spreadsheetRows.forEach((row, idx) => {
      // Skip completely empty rows
      if (!row.productName.trim() && !row.quantity.trim() && !row.remarks.trim()) {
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

      validRows.push({
        id: `itm-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        type: entryMode,
        date: row.date || todayStr,
        store: row.store,
        shelfId: shelf ? shelf.id : "gen",
        shelfCode: shelfCode,
        productName: row.productName.trim(),
        quantity: qty,
        unit: row.unit || "Pcs",
        remarks: row.remarks.trim() || undefined,
        createdAt: new Date().toISOString(),
      });
    });

    if (errors.length > 0) {
      alert(`Please fix the following validation issues:\n\n• ${errors.slice(0, 5).join("\n• ")}`);
      return;
    }

    if (validRows.length === 0) {
      alert("No valid rows to save. Please fill in Product Name and Quantity.");
      return;
    }

    // Save batch entries
    setItems((prev) => [...validRows, ...prev]);

    // Reset spreadsheet with 3 blank rows
    setSpreadsheetRows([createBlankRow(), createBlankRow(), createBlankRow()]);

    const msg = `Successfully saved ${validRows.length} ${
      entryMode === "inward" ? "Inward (+)" : "Outward (-)"
    } store entries!`;
    setEntrySuccessToast(msg);
    setTimeout(() => setEntrySuccessToast(null), 4000);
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

  // Summary Cards Calculations
  const summaryMetrics = useMemo(() => {
    const totalRecords = items.length;
    const storeACount = items.filter((i) => i.store === "Store A").length;
    const storeBCount = items.filter((i) => i.store === "Store B").length;
    const storeCCount = items.filter((i) => i.store === "Store C").length;

    // Past 7 days cutoff
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const addedThisWeek = items.filter((i) => i.type === "inward" && i.date >= sevenDaysAgo).length;
    const removedThisWeek = items.filter((i) => i.type === "outward" && i.date >= sevenDaysAgo).length;

    return {
      totalRecords,
      storeACount,
      storeBCount,
      storeCCount,
      addedThisWeek,
      removedThisWeek,
    };
  }, [items]);

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return items.filter((item) => {
      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.productName.toLowerCase().includes(q);
        const matchesShelf = item.shelfCode.toLowerCase().includes(q);
        const matchesRemarks = item.remarks?.toLowerCase().includes(q);
        if (!matchesName && !matchesShelf && !matchesRemarks) return false;
      }
      // Store filter
      if (filterStore !== "all" && item.store !== filterStore) {
        return false;
      }
      // Shelf filter
      if (filterShelf !== "all" && item.shelfId !== filterShelf) {
        return false;
      }
      // Type filter
      if (filterType !== "all" && item.type !== filterType) {
        return false;
      }
      // Date range filter
      if (fromDate && item.date < fromDate) {
        return false;
      }
      if (toDate && item.date > toDate) {
        return false;
      }
      return true;
    });
  }, [items, searchQuery, filterStore, filterShelf, filterType, fromDate, toDate]);

  // Record Editing State
  const [editingRecord, setEditingRecord] = useState<StoreEntry | null>(null);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);

  // -------------------------------------------------------------
  // MODALS: Create Shelf, Daily Log Sheet (PDF), Backup & Safety
  // -------------------------------------------------------------
  const [showCreateShelfModal, setShowCreateShelfModal] = useState(false);
  const [newShelfStore, setNewShelfStore] = useState<StoreName>("Store A");
  const [newShelfCode, setNewShelfCode] = useState("");
  const [newShelfDesc, setNewShelfDesc] = useState("");

  const handleCreateShelfSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShelfCode.trim()) return;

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
  };

  const handleDeleteShelf = (shelfId: string) => {
    const isUsed = items.some((i) => i.shelfId === shelfId);
    if (isUsed) {
      if (!confirm("This shelf has logged store items. Deleting it will keep the existing items. Proceed?")) {
        return;
      }
    }
    setShelves((prev) => prev.filter((s) => s.id !== shelfId));
  };

  // Printable Daily Log Sheet State
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printStore, setPrintStore] = useState<string>("All Stores");
  const [printDate, setPrintDate] = useState(todayStr);

  // Backup & Safety State
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupRestoreMessage, setBackupRestoreMessage] = useState<string | null>(null);

  const handleExportBackup = () => {
    const backupData = {
      version: "2.0",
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
          setShelves(parsed.shelves);
          setItems(parsed.items);
          setBackupRestoreMessage(`Successfully restored ${parsed.shelves.length} shelves and ${parsed.items.length} items!`);
        } else {
          setBackupRestoreMessage("Invalid backup file structure. Ensure it has 'shelves' and 'items' arrays.");
        }
      } catch (err) {
        setBackupRestoreMessage("Failed to parse backup JSON file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6" id="store-room-root">
      {/* Top Banner & Sub-Navigation */}
      <div className="bg-[#161920] border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-center text-amber-400 shadow-md">
              <Boxes className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded uppercase tracking-wider">
                  Store Room System
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  Store A &bull; Store B &bull; Store C
                </span>
              </div>
              <h2 className="text-lg font-black text-white uppercase tracking-tight mt-0.5">
                Bhagwati Udyog Store Room &amp; Shelf Inventory
              </h2>
              <p className="text-xs text-slate-400">
                Manage raw parts, tooling dies, spares, and finished cartons across all physical factory shelves.
              </p>
            </div>
          </div>

          {/* Quick Utility Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowPrintModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm"
              title="Open printable clipboard log sheet"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-400" />
              <span>Daily Log Sheet (PDF)</span>
            </button>

            <button
              onClick={() => setShowCreateShelfModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm"
            >
              <FolderPlus className="w-3.5 h-3.5 text-indigo-400" />
              <span>+ Create Shelf</span>
            </button>

            <button
              onClick={() => setShowBackupModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm"
              title="Download or upload database backup"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Backup &amp; Safety</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs Switcher */}
        <div className="flex bg-[#0F1115] p-1 rounded-xl mt-5 border border-slate-800 w-full sm:w-fit">
          <button
            onClick={() => setSubTab("entries")}
            className={`flex-1 sm:flex-none px-5 py-2.5 rounded-lg text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              subTab === "entries"
                ? "bg-[#1A1D23] text-white shadow-md border border-slate-700 text-indigo-400"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Make Entries (Spreadsheet)</span>
          </button>

          <button
            onClick={() => setSubTab("records")}
            className={`flex-1 sm:flex-none px-5 py-2.5 rounded-lg text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              subTab === "records"
                ? "bg-[#1A1D23] text-white shadow-md border border-slate-700 text-indigo-400"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Search Records ({items.length})</span>
          </button>

          <button
            onClick={() => setSubTab("shelves")}
            className={`flex-1 sm:flex-none px-4 py-2.5 rounded-lg text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              subTab === "shelves"
                ? "bg-[#1A1D23] text-white shadow-md border border-slate-700 text-indigo-400"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Manage Shelves ({shelves.length})</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {entrySuccessToast && (
        <div className="bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-xl flex items-center justify-between text-xs font-medium shadow-xl animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{entrySuccessToast}</span>
          </div>
          <button onClick={() => setEntrySuccessToast(null)} className="text-emerald-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Autocomplete Datalist for Product Names */}
      <datalist id="bu-product-suggestions">
        {knownProductNames.map((pName) => (
          <option key={pName} value={pName} />
        ))}
      </datalist>

      {/* ------------------------------------------------------------- */}
      {/* SECTION A: MAKE ENTRIES (SPREADSHEET MODE) */}
      {/* ------------------------------------------------------------- */}
      {subTab === "entries" && (
        <div className="bg-[#161920] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5" id="spreadsheet-mode-panel">
          {/* Spreadsheet Header & Inward/Outward Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                Batch Store Room Entry (Spreadsheet Mode)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Log multiple items simultaneously. Quantities will automatically adjust the live shelf inventory.
              </p>
            </div>

            {/* Inward vs Outward Toggle */}
            <div className="flex bg-[#0F1115] p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setEntryMode("inward")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                  entryMode === "inward"
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>Inward (Add Item)</span>
              </button>

              <button
                type="button"
                onClick={() => setEntryMode("outward")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                  entryMode === "outward"
                    ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Outward (Remove / Movement)</span>
              </button>
            </div>
          </div>

          {/* Mode Banner Indicator */}
          <div
            className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs ${
              entryMode === "inward"
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                : "bg-amber-500/10 border-amber-500/20 text-amber-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {entryMode === "inward" ? (
                <ArrowDownLeft className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>
                <strong>{entryMode === "inward" ? "INWARD MODE ACTIVE:" : "OUTWARD REMOVAL MODE ACTIVE:"}</strong>{" "}
                {entryMode === "inward"
                  ? "Adding items increases physical shelf stock across your selected store."
                  : "Removing items issues stock to production lines or maintenance. System will check for sufficient balance."}
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase font-bold opacity-75">
              {spreadsheetRows.length} {spreadsheetRows.length === 1 ? "Row" : "Rows"} in draft
            </span>
          </div>

          {/* Spreadsheet Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0F1115]">
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-[#15181E]">
                  <th className="py-3 px-3 w-10 text-center">#</th>
                  <th className="py-3 px-3 w-36">Date</th>
                  <th className="py-3 px-3 w-36">Store</th>
                  <th className="py-3 px-3 w-56">Shelf Location</th>
                  <th className="py-3 px-3">Product Name</th>
                  <th className="py-3 px-3 w-28">Quantity</th>
                  <th className="py-3 px-3 w-28">Unit</th>
                  <th className="py-3 px-3">Remarks / Reason</th>
                  <th className="py-3 px-2 w-12 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-slate-800/60 font-sans">
                {spreadsheetRows.map((row, idx) => {
                  const stockInfo = getRowStockInfo(row);
                  const matchingShelves = shelves.filter((s) => s.store === row.store);

                  return (
                    <tr
                      key={row.rowId}
                      className={`hover:bg-[#1C2028] transition-colors ${
                        stockInfo?.isExceeded ? "bg-rose-950/20" : ""
                      }`}
                    >
                      {/* Row Index */}
                      <td className="py-2.5 px-3 font-mono text-slate-500 text-center font-bold text-[11px]">
                        {idx + 1}
                      </td>

                      {/* Date */}
                      <td className="py-2 px-3">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => handleUpdateRow(row.rowId, "date", e.target.value)}
                          className="w-full bg-[#161920] border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:border-indigo-500 focus:outline-none"
                        />
                      </td>

                      {/* Store Selector */}
                      <td className="py-2 px-3">
                        <select
                          value={row.store}
                          onChange={(e) => handleUpdateRow(row.rowId, "store", e.target.value as StoreName)}
                          className="w-full bg-[#161920] border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white font-medium focus:border-indigo-500 focus:outline-none cursor-pointer"
                        >
                          <option value="Store A">Store A</option>
                          <option value="Store B">Store B</option>
                          <option value="Store C">Store C</option>
                        </select>
                      </td>

                      {/* Shelf Selector */}
                      <td className="py-2 px-3">
                        <select
                          value={row.shelfId}
                          onChange={(e) => handleUpdateRow(row.rowId, "shelfId", e.target.value)}
                          className="w-full bg-[#161920] border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none cursor-pointer font-mono"
                        >
                          {matchingShelves.length === 0 ? (
                            <option value="">No shelves in {row.store}</option>
                          ) : (
                            matchingShelves.map((sh) => (
                              <option key={sh.id} value={sh.id}>
                                {sh.code}
                              </option>
                            ))
                          )}
                        </select>
                      </td>

                      {/* Product Name (with autocomplete datalist) */}
                      <td className="py-2 px-3">
                        <div className="space-y-1">
                          <input
                            type="text"
                            list="bu-product-suggestions"
                            placeholder="e.g. Punch Set 52mm..."
                            value={row.productName}
                            onChange={(e) => handleUpdateRow(row.rowId, "productName", e.target.value)}
                            className="w-full bg-[#161920] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-medium focus:border-indigo-500 focus:outline-none placeholder:text-slate-600"
                          />
                          {/* Outward Stock Balance Warning Badge */}
                          {entryMode === "outward" && stockInfo && (
                            <div className="text-[10px] font-mono flex items-center gap-1">
                              {stockInfo.isExceeded ? (
                                <span className="text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/30 flex items-center gap-0.5 font-bold">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  Deficit: Only {stockInfo.available} {row.unit} in {row.store}
                                </span>
                              ) : (
                                <span className="text-slate-400">
                                  Available in {row.store}:{" "}
                                  <strong className="text-emerald-400 font-bold">{stockInfo.available} {row.unit}</strong>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Quantity */}
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="any"
                          min="0.001"
                          placeholder="0.00"
                          value={row.quantity}
                          onChange={(e) => handleUpdateRow(row.rowId, "quantity", e.target.value)}
                          className={`w-full bg-[#161920] border rounded-lg px-2.5 py-1.5 text-xs text-white font-mono font-bold text-center focus:outline-none ${
                            stockInfo?.isExceeded
                              ? "border-rose-500 bg-rose-950/20 text-rose-300"
                              : "border-slate-800 focus:border-indigo-500"
                          }`}
                        />
                      </td>

                      {/* Unit */}
                      <td className="py-2 px-3">
                        <select
                          value={row.unit}
                          onChange={(e) => handleUpdateRow(row.rowId, "unit", e.target.value)}
                          className="w-full bg-[#161920] border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none cursor-pointer"
                        >
                          {STANDARD_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Remarks */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          placeholder={
                            entryMode === "inward"
                              ? "Vendor, PO#, invoice..."
                              : "Reason, shift recipient, machine #..."
                          }
                          value={row.remarks}
                          onChange={(e) => handleUpdateRow(row.rowId, "remarks", e.target.value)}
                          className="w-full bg-[#161920] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none placeholder:text-slate-600"
                        />
                      </td>

                      {/* Delete Row Action */}
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.rowId)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          title="Delete row"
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

          {/* Spreadsheet Controls & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddRow}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-700"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-400" />
                <span>+ Add Row</span>
              </button>

              <button
                type="button"
                onClick={handleAddFiveRows}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-800"
              >
                <span>+ 5 Rows</span>
              </button>

              <button
                type="button"
                onClick={handleClearAllRows}
                className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-rose-400 text-xs font-medium rounded-xl transition-all cursor-pointer border border-slate-800"
              >
                Clear Blank Rows
              </button>
            </div>

            <button
              type="button"
              onClick={handleBatchSaveEntries}
              className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-white transition-all shadow-lg cursor-pointer ${
                entryMode === "inward"
                  ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20"
                  : "bg-amber-600 hover:bg-amber-500 shadow-amber-600/20"
              }`}
            >
              <PackageCheck className="w-4 h-4" />
              <span>Batch Save {spreadsheetRows.length} Entries</span>
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION B: SEARCH RECORDS & SUMMARY CARDS */}
      {/* ------------------------------------------------------------- */}
      {subTab === "records" && (
        <div className="space-y-6" id="search-records-panel">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-md">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                Total Items Logged
              </span>
              <p className="text-2xl font-mono font-bold text-white mt-1">
                {summaryMetrics.totalRecords}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Full Ledger</span>
            </div>

            <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-md">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                Store A (Raw &amp; Dies)
              </span>
              <p className="text-2xl font-mono font-bold text-indigo-400 mt-1">
                {summaryMetrics.storeACount}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Logged items</span>
            </div>

            <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-md">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                Store B (Finished)
              </span>
              <p className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                {summaryMetrics.storeBCount}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Logged items</span>
            </div>

            <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-md">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                Store C (Maint/PPE)
              </span>
              <p className="text-2xl font-mono font-bold text-amber-400 mt-1">
                {summaryMetrics.storeCCount}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Logged items</span>
            </div>

            <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-md">
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest block">
                Added this Week
              </span>
              <p className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                +{summaryMetrics.addedThisWeek}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Inward entries</span>
            </div>

            <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-md">
              <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest block">
                Removed this Week
              </span>
              <p className="text-2xl font-mono font-bold text-amber-400 mt-1">
                -{summaryMetrics.removedThisWeek}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Outward movements</span>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-[#161920] border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              {/* Search text input */}
              <div className="sm:col-span-4 relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search by Product Name or Remarks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#0F1115] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 font-medium"
                />
              </div>

              {/* Store Filter */}
              <div className="sm:col-span-2">
                <select
                  value={filterStore}
                  onChange={(e) => {
                    setFilterStore(e.target.value);
                    setFilterShelf("all");
                  }}
                  className="w-full bg-[#0F1115] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="all">All Stores (A, B, C)</option>
                  <option value="Store A">Store A Only</option>
                  <option value="Store B">Store B Only</option>
                  <option value="Store C">Store C Only</option>
                </select>
              </div>

              {/* Shelf Filter */}
              <div className="sm:col-span-2">
                <select
                  value={filterShelf}
                  onChange={(e) => setFilterShelf(e.target.value)}
                  className="w-full bg-[#0F1115] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer font-mono"
                >
                  <option value="all">All Shelves</option>
                  {shelves
                    .filter((s) => filterStore === "all" || s.store === filterStore)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code}
                      </option>
                    ))}
                </select>
              </div>

              {/* Movement Type Filter */}
              <div className="sm:col-span-2">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="w-full bg-[#0F1115] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="all">All Movements</option>
                  <option value="inward">Inward Only (+)</option>
                  <option value="outward">Outward Only (-)</option>
                </select>
              </div>

              {/* Clear filters button */}
              <div className="sm:col-span-2 text-right">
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
                  className="text-xs text-slate-400 hover:text-white font-medium underline cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            </div>

            {/* Date Range Row */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
              <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                Date Range:
              </span>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-500">From:</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-[#0F1115] border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-500">To:</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-[#0F1115] border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
                />
              </div>
              <span className="text-[11px] font-mono text-slate-500 ml-auto">
                Showing <strong>{filteredRecords.length}</strong> of {items.length} records
              </span>
            </div>
          </div>

          {/* Records Table */}
          <div className="bg-[#161920] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-[#15181E] sticky top-0 z-10">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Movement</th>
                    <th className="py-3 px-4">Store &amp; Shelf</th>
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4 text-right">Quantity</th>
                    <th className="py-3 px-4">Remarks / Purpose</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-slate-800/60 font-sans">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 font-mono">
                        No records match your search or filter parameters.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((item) => (
                      <tr key={item.id} className="hover:bg-[#1C2028] transition-colors">
                        {/* Date */}
                        <td className="py-3 px-4 font-mono text-slate-300 font-bold whitespace-nowrap">
                          {item.date}
                        </td>

                        {/* Movement Badge */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.type === "inward" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
                              <ArrowDownLeft className="w-3 h-3" />
                              INWARD (+)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold font-mono bg-amber-500/15 text-amber-400 border border-amber-500/30 uppercase tracking-wider">
                              <ArrowUpRight className="w-3 h-3" />
                              OUTWARD (-)
                            </span>
                          )}
                        </td>

                        {/* Store & Shelf */}
                        <td className="py-3 px-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-white font-mono text-[11px]">{item.store}</span>
                            <span className="text-[10px] text-slate-400 font-mono truncate max-w-xs" title={item.shelfCode}>
                              {item.shelfCode}
                            </span>
                          </div>
                        </td>

                        {/* Product Name */}
                        <td className="py-3 px-4 font-bold text-slate-100 font-sans">
                          {item.productName}
                        </td>

                        {/* Quantity */}
                        <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                          <span className={item.type === "inward" ? "text-emerald-400 text-sm" : "text-amber-400 text-sm"}>
                            {item.type === "inward" ? "+" : "-"}
                            {item.quantity.toLocaleString()} {item.unit}
                          </span>
                        </td>

                        {/* Remarks */}
                        <td className="py-3 px-4 text-slate-400 text-[11px] max-w-sm">
                          {item.remarks || <span className="text-slate-600 italic">—</span>}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setEditingRecord(item)}
                              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Edit record"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeletingRecordId(item.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION C: MANAGE SHELVES */}
      {/* ------------------------------------------------------------- */}
      {subTab === "shelves" && (
        <div className="bg-[#161920] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5" id="shelves-manager-panel">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-400" />
                Physical Shelves &amp; Location Architecture
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Shelves partition Store A, Store B, and Store C into labeled racks, bins, and pallets.
              </p>
            </div>

            <button
              onClick={() => setShowCreateShelfModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add New Shelf</span>
            </button>
          </div>

          {/* Grid of Store Sections */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(["Store A", "Store B", "Store C"] as StoreName[]).map((storeName) => {
              const storeShelves = shelves.filter((s) => s.store === storeName);
              return (
                <div key={storeName} className="bg-[#0F1115] border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-indigo-500"></div>
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">
                        {storeName}
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                      {storeShelves.length} Shelves
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {storeShelves.length === 0 ? (
                      <p className="text-xs text-slate-600 italic py-4 text-center">No shelves defined.</p>
                    ) : (
                      storeShelves.map((sh) => (
                        <div
                          key={sh.id}
                          className="bg-[#161920] border border-slate-800/80 rounded-xl p-3 flex items-start justify-between gap-2"
                        >
                          <div className="overflow-hidden">
                            <span className="text-xs font-mono font-bold text-slate-200 block truncate">
                              {sh.code}
                            </span>
                            {sh.description && (
                              <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">
                                {sh.description}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => handleDeleteShelf(sh.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer shrink-0"
                            title="Delete shelf"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: CREATE SHELF MODAL */}
      {/* ------------------------------------------------------------- */}
      {showCreateShelfModal && (
        <div className="fixed inset-0 bg-[#0F1115]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1D23] border border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-indigo-400" />
                Create New Shelf Location
              </h4>
              <button onClick={() => setShowCreateShelfModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateShelfSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Target Store <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["Store A", "Store B", "Store C"] as StoreName[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNewShelfStore(st)}
                      className={`py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer ${
                        newShelfStore === st
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                          : "bg-[#15181E] border border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Shelf Code / Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. A-05 (Die Springs & Bushings) or Rack 12"
                  value={newShelfCode}
                  onChange={(e) => setNewShelfCode(e.target.value)}
                  className="w-full bg-[#15181E] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Description / Stored Category (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Dedicated bin for replacement coil feeds and punch pins..."
                  value={newShelfDesc}
                  onChange={(e) => setNewShelfDesc(e.target.value)}
                  className="w-full bg-[#15181E] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateShelfModal(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl uppercase tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl uppercase tracking-wider cursor-pointer shadow-md"
                >
                  Save Shelf
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: EDIT STORE RECORD MODAL */}
      {/* ------------------------------------------------------------- */}
      {editingRecord && (
        <div className="fixed inset-0 bg-[#0F1115]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1D23] border border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-indigo-400" />
                Edit Store Room Record
              </h4>
              <button onClick={() => setEditingRecord(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setItems((prev) =>
                  prev.map((i) => (i.id === editingRecord.id ? editingRecord : i))
                );
                setEditingRecord(null);
                setEntrySuccessToast("Store entry updated successfully.");
                setTimeout(() => setEntrySuccessToast(null), 3000);
              }}
              className="space-y-3 text-xs"
            >
              {/* Type toggle */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Movement Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingRecord({ ...editingRecord, type: "inward" })}
                    className={`py-2 rounded-xl text-xs font-bold uppercase ${
                      editingRecord.type === "inward"
                        ? "bg-emerald-600 text-white"
                        : "bg-[#15181E] text-slate-400"
                    }`}
                  >
                    Inward (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRecord({ ...editingRecord, type: "outward" })}
                    className={`py-2 rounded-xl text-xs font-bold uppercase ${
                      editingRecord.type === "outward"
                        ? "bg-amber-600 text-white"
                        : "bg-[#15181E] text-slate-400"
                    }`}
                  >
                    Outward (-)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={editingRecord.date}
                  onChange={(e) => setEditingRecord({ ...editingRecord, date: e.target.value })}
                  className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Store
                  </label>
                  <select
                    value={editingRecord.store}
                    onChange={(e) => {
                      const newStore = e.target.value as StoreName;
                      const storeShelves = shelves.filter((s) => s.store === newStore);
                      setEditingRecord({
                        ...editingRecord,
                        store: newStore,
                        shelfId: storeShelves[0]?.id || "",
                        shelfCode: storeShelves[0]?.code || `${newStore} - General`,
                      });
                    }}
                    className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="Store A">Store A</option>
                    <option value="Store B">Store B</option>
                    <option value="Store C">Store C</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Shelf
                  </label>
                  <select
                    value={editingRecord.shelfId}
                    onChange={(e) => {
                      const sh = shelves.find((s) => s.id === e.target.value);
                      setEditingRecord({
                        ...editingRecord,
                        shelfId: e.target.value,
                        shelfCode: sh ? sh.code : editingRecord.shelfCode,
                      });
                    }}
                    className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                  >
                    {shelves
                      .filter((s) => s.store === editingRecord.store)
                      .map((sh) => (
                        <option key={sh.id} value={sh.id}>
                          {sh.code}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  value={editingRecord.productName}
                  onChange={(e) => setEditingRecord({ ...editingRecord, productName: e.target.value })}
                  className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    value={editingRecord.quantity}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, quantity: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Unit
                  </label>
                  <select
                    value={editingRecord.unit}
                    onChange={(e) => setEditingRecord({ ...editingRecord, unit: e.target.value })}
                    className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    {STANDARD_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Remarks / Reason
                </label>
                <textarea
                  rows={2}
                  value={editingRecord.remarks || ""}
                  onChange={(e) => setEditingRecord({ ...editingRecord, remarks: e.target.value })}
                  className="w-full bg-[#15181E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl uppercase tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl uppercase tracking-wider cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingRecordId && (
        <div className="fixed inset-0 bg-[#0F1115]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1D23] border border-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h4 className="text-sm font-black text-white uppercase tracking-wider text-rose-400">
              Confirm Record Deletion
            </h4>
            <p className="text-xs text-slate-300">
              Are you sure you want to delete this store room log? This will remove the transaction from the ledger.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDeletingRecordId(null)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setItems((prev) => prev.filter((i) => i.id !== deletingRecordId));
                  setDeletingRecordId(null);
                  setEntrySuccessToast("Record deleted from store ledger.");
                  setTimeout(() => setEntrySuccessToast(null), 3000);
                }}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl uppercase tracking-wider cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: DAILY LOG SHEET (PDF / PRINTABLE) */}
      {/* ------------------------------------------------------------- */}
      {showPrintModal && (
        <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-[#1A1D23] border border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl my-auto overflow-hidden">
            {/* Modal Controls Header */}
            <div className="p-4 bg-[#15181E] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-indigo-400" />
                <h4 className="text-sm font-black text-white uppercase tracking-wider">
                  Printable A4 Daily Store Room Log Sheet
                </h4>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer uppercase tracking-wider"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Print Preview Container (Styled in Light Mode to match physical paper A4) */}
            <div className="p-6 bg-slate-900 max-h-[75vh] overflow-y-auto">
              <div
                id="printable-a4-logsheet"
                className="bg-white text-black p-8 rounded-lg shadow-2xl max-w-[800px] mx-auto font-sans border border-slate-300"
              >
                {/* Printable Header */}
                <div className="border-b-2 border-black pb-4 text-center">
                  <div className="text-[12px] font-black tracking-widest uppercase">
                    BHAGWATI UDYOG &bull; MANUFACTURING &bull; BOTTOM CUP DIVISION
                  </div>
                  <h1 className="text-2xl font-black uppercase tracking-tight mt-1 text-black">
                    DAILY STORE ROOM LOG SHEET
                  </h1>
                  <p className="text-[11px] font-serif italic text-gray-700">
                    Physical Clipboard Register for Inward &amp; Outward Shelf Inventory
                  </p>
                </div>

                {/* Meta details bar */}
                <div className="grid grid-cols-4 gap-4 py-3 border-b border-black text-xs font-mono">
                  <div>
                    <span className="font-bold">DATE:</span> {printDate}
                  </div>
                  <div>
                    <span className="font-bold">LOCATION:</span> Store A, B, C
                  </div>
                  <div>
                    <span className="font-bold">SUPERVISOR:</span> ________________
                  </div>
                  <div>
                    <span className="font-bold">PAGE:</span> 1 of 1
                  </div>
                </div>

                {/* Printable Table */}
                <table className="w-full text-left border-collapse mt-4 text-[11px]">
                  <thead>
                    <tr className="border-b-2 border-black bg-gray-100 font-bold uppercase text-[10px]">
                      <th className="border border-black p-1.5 w-8 text-center">#</th>
                      <th className="border border-black p-1.5 w-20">Date</th>
                      <th className="border border-black p-1.5 w-16">Store</th>
                      <th className="border border-black p-1.5 w-24">Shelf No.</th>
                      <th className="border border-black p-1.5">Product / Item Description</th>
                      <th className="border border-black p-1.5 w-14 text-center">IN [✓]</th>
                      <th className="border border-black p-1.5 w-14 text-center">OUT [✓]</th>
                      <th className="border border-black p-1.5 w-16 text-center">Qty / Unit</th>
                      <th className="border border-black p-1.5 w-28">Receiver Sign</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Render up to 16 lines for clipboard recording */}
                    {Array.from({ length: 16 }).map((_, i) => (
                      <tr key={i} className="border-b border-gray-400 h-8">
                        <td className="border border-black text-center font-mono text-[10px] text-gray-600">
                          {i + 1}
                        </td>
                        <td className="border border-black px-1.5 font-mono text-[10px]">
                          {i === 0 ? todayStr : ""}
                        </td>
                        <td className="border border-black px-1.5"></td>
                        <td className="border border-black px-1.5"></td>
                        <td className="border border-black px-1.5"></td>
                        <td className="border border-black text-center font-mono">☐</td>
                        <td className="border border-black text-center font-mono">☐</td>
                        <td className="border border-black px-1.5 text-center"></td>
                        <td className="border border-black px-1.5"></td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Footer Signatures */}
                <div className="grid grid-cols-3 gap-8 pt-10 text-xs font-mono text-center">
                  <div className="border-t border-black pt-1">
                    Store In-Charge Signature
                  </div>
                  <div className="border-t border-black pt-1">
                    Floor Supervisor Verification
                  </div>
                  <div className="border-t border-black pt-1">
                    Security / Gate Inspection
                  </div>
                </div>

                <div className="text-[9px] text-gray-500 font-mono text-center mt-6 uppercase">
                  CONFIDENTIAL &bull; BHAGWATI UDYOG STORE ROOM CONTROLS &bull; DO NOT REMOVE FROM PREMISES
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: BACKUP & SAFETY MODAL */}
      {/* ------------------------------------------------------------- */}
      {showBackupModal && (
        <div className="fixed inset-0 bg-[#0F1115]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1D23] border border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                Store Room Backup &amp; Data Safety
              </h4>
              <button onClick={() => setShowBackupModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <p className="leading-relaxed">
                All store entries and shelves are continuously preserved in your browser's local database storage (keys: <code className="text-amber-400 font-mono">bu_shelves_v2</code> and <code className="text-amber-400 font-mono">bu_items_v2</code>).
              </p>

              <div className="bg-[#15181E] p-3 rounded-xl border border-slate-800 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Shelves:</span>
                  <span className="text-white font-bold">{shelves.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Ledger Entries:</span>
                  <span className="text-white font-bold">{items.length}</span>
                </div>
              </div>

              {backupRestoreMessage && (
                <div className="bg-indigo-950/80 border border-indigo-500/40 text-indigo-200 p-3 rounded-xl text-xs">
                  {backupRestoreMessage}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md uppercase tracking-wider"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Full JSON Database Backup</span>
                </button>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Restore Previous Store Backup (.json)
                  </label>
                  <label className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer">
                    <Upload className="w-4 h-4 text-indigo-400" />
                    <span>Upload &amp; Restore Backup</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
