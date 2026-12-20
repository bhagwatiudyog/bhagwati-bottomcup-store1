export interface PurchaseLog {
  id: string;
  date: string; // YYYY-MM-DD (For pending logs, this is the expected delivery date)
  quantity: number; // in Metric Tons (MT)
  supplier: string;
  costPerTon?: number; // INR (₹) per MT base rate (optional)
  commission?: number; // INR (₹) per MT commission + freight (compulsory on entry)
  notes?: string;
  status?: "delivered" | "pending"; // default: delivered
}

export interface ProductionLog {
  id: string;
  date: string; // YYYY-MM-DD
  line1: number; // in MT
  line2: number; // in MT
  line3: number; // in MT
  rawConsumed?: number; // Optional actual raw material consumed in MT (defaults to 2.0x finished / 50% yield)
  yieldPercent?: number; // Optional yield percentage (0-100, defaults to 50%)
  productSpec?: string; // Optional cup size / sheet gauge spec
  notes?: string;
}

export interface DashboardMetrics {
  currentStock: number; // in MT
  avgDailyConsumption: number; // in MT/day
  daysOfStockRemaining: number;
  safetyBufferStock: number; // in MT (5 days of stock)
  isReorderRequired: boolean;
  totalProduction: number; // Cumulative in MT
  totalScrap: number; // Cumulative in MT
  lineMetrics: {
    line1Total: number;
    line2Total: number;
    line3Total: number;
    line1Avg: number;
    line2Avg: number;
    line3Avg: number;
  };
  nextConsignmentDate?: string;
  daysUntilNextConsignment?: number;
  isConsignmentOverdue?: boolean;
  overdueDays?: number;
  stockGapBeforeConsignment?: number;
  hasPendingConsignment?: boolean;
  totalPendingQuantity?: number;
  totalPurchasedDelivered?: number;
  totalRawConsumed?: number;
}
