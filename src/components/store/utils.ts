import { Shelf, StoreEntry, StoreName } from "./types";

export const STORAGE_KEY_SHELVES = "bu_shelves_v2";
export const STORAGE_KEY_ITEMS = "bu_items_v2";
export const STORAGE_KEY_THEME = "bu_storeroom_theme_mode";
export const STORAGE_KEY_MIGRATED = "bu_storeroom_migrated_291026_v4";

export const STANDARD_UNITS = [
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

export const normalizeStoreName = (name: unknown): StoreName => {
  if (!name) return "Store A";
  const str = String(name).trim();
  const lower = str.toLowerCase();
  if (
    lower === "other-placed-items" ||
    lower === "other placed items" ||
    lower.includes("other-placed") ||
    lower.includes("other placed")
  ) {
    return "other-placed-items";
  }
  if (
    str === "Store B" ||
    str === "Store 2" ||
    str.includes("Store B") ||
    lower.includes("finished")
  ) {
    return "Store B";
  }
  if (
    str === "Repairing / Sizing" ||
    str === "Store C" ||
    str === "Store 3" ||
    str.includes("Store C") ||
    lower.includes("repairing") ||
    lower.includes("reparing") ||
    lower.includes("sizing") ||
    lower.includes("maintenance") ||
    lower.includes("spares") ||
    lower.includes("oils")
  ) {
    return "Repairing / Sizing";
  }
  return "Store A";
};

export const normalizeUnitDisplay = (unit?: string): string => {
  const clean = (unit || "Pcs").trim();
  if (!clean) return "Pcs";
  const match = STANDARD_UNITS.find((u) => u.toLowerCase() === clean.toLowerCase());
  return match || clean;
};

export const formatUnitBreakdown = (
  byUnit: Record<string, number>,
  options?: { signed?: boolean; emptyLabel?: string }
): string => {
  const entries = Object.entries(byUnit).filter(([, val]) => Math.abs(val) > 1e-9);
  if (entries.length === 0) return options?.emptyLabel ?? "0";
  return entries
    .map(([unit, val]) => {
      const rounded = Number.isInteger(val) ? val.toString() : Number(val.toFixed(2)).toString();
      const prefix = options?.signed && val > 0 ? "+" : "";
      return `${prefix}${rounded} ${unit}`;
    })
    .join(" · ");
};

export const INITIAL_DEFAULT_SHELVES: Shelf[] = [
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
  // Repairing / Sizing (formerly Store C)
  { id: "sh-c1", store: "Repairing / Sizing", code: "C-01 (Lubricants & Oils)", description: "Hydraulic oil ISO 68, gear grease, coolant", createdAt: "2026-10-01" },
  { id: "sh-c2", store: "Repairing / Sizing", code: "C-02 (Electrical & Sensors)", description: "Proximity sensors, relays, wiring looms", createdAt: "2026-10-01" },
  { id: "sh-c3", store: "Repairing / Sizing", code: "C-03 (Safety & PPE)", description: "Kevlar gloves, ear plugs, safety goggles", createdAt: "2026-10-01" },
  { id: "sh-c4", store: "Repairing / Sizing", code: "Tooling Cabinet - Cell 1", description: "Precision taps, cutters, dies and gauges", createdAt: "2026-10-01" },
  { id: "sh-c5", store: "Repairing / Sizing", code: "C-04 (Floor Maintenance Tools)", description: "Wrenches, grease guns, air blowers", createdAt: "2026-10-01" },
  // other-placed-items
  { id: "sh-o1", store: "other-placed-items", code: "OP-01 (Floor Zone)", description: "Other placed items and temporary storage", createdAt: "2026-10-01" },
  { id: "sh-o2", store: "other-placed-items", code: "OP-02 (Overflow Rack)", description: "Ad-hoc spares and uncategorized materials", createdAt: "2026-10-01" },
];

export const INITIAL_DEFAULT_ITEMS: StoreEntry[] = [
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
    store: "Repairing / Sizing",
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
    store: "Repairing / Sizing",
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
    store: "Repairing / Sizing",
    shelfId: "sh-c4",
    shelfCode: "Tooling Cabinet - Cell 1",
    productName: "M16 Spiral Flute Machine Tap",
    quantity: 2,
    unit: "Pcs",
    personName: "Rajesh Verma (Operator)",
    remarks: "Taken for Job Card #401",
    createdAt: "2026-10-26T14:30:00Z",
  },
];
