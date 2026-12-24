export const STORE_NAMES = [
  "Store A",
  "Store B",
  "Repairing / Sizing",
  "other-placed-items",
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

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
  date: string; // YYYY-MM-DD (or DD/MM/YY in legacy localStorage)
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

export interface StockBalanceRow {
  key: string;
  store: StoreName;
  shelfId: string;
  shelfCode: string;
  productName: string;
  unit: string;
  totalInward: number;
  totalOutward: number;
  balance: number;
  entryCount: number;
  lastMovementDate: string;
}

export interface StoreSummaryMetrics {
  totalRecords: number;
  activeSkusCount: number;
  totalTrackedSkus: number;
  lowOrZeroStockCount: number;
  unitBalances: Record<string, number>;
  storeStats: Record<
    StoreName,
    {
      recordCount: number;
      activeSkus: number;
      unitBalances: Record<string, number>;
    }
  >;
  addedThisWeekByUnit: Record<string, number>;
  inwardBatchesCount: number;
  removedThisWeekByUnit: Record<string, number>;
  outwardLogsCount: number;
}
