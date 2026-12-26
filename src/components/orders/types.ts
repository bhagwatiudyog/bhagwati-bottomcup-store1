export type OrderType = "purchase" | "sales";
export type OrderStatus = "pending" | "partial" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";
export type FirmColor = "indigo" | "emerald" | "amber" | "blue" | "rose";

export interface OrderFirm {
  id: string;
  name: string;
  shortCode?: string;
  gstin?: string;
  color: FirmColor;
  createdAt?: string;
}

export interface OrderLineItem {
  id: string;
  itemName: string;
  hsnCode?: string;
  quantity: number;
  unit: string;
  rate: number;
  taxPercent?: number;
  lineTotal: number;
}

export interface FirmFulfillmentAllocation {
  id: string;
  firmId: string;
  firmName: string;
  deliveryParty?: string;
  quantity: number;
  rate?: number;
  amount?: number;
  completedDate: string; // YYYY-MM-DD
  invoiceNumber?: string;
  billId?: string;
  notes?: string;
}

export interface TradeBill {
  id: string;
  billType: OrderType; // 'purchase' | 'sales'
  billNumber: string;
  billDate: string; // YYYY-MM-DD
  linkedOrderId?: string;
  linkedOrderNumber?: string;
  firmId?: string;
  firmName: string;
  partyName: string;
  partyGstin?: string;
  quantity: number;
  unit: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentData?: string;
  notes?: string;
  createdAt?: string;
}

export interface TradeOrder {
  id: string;
  orderType: OrderType;
  orderNumber: string;
  orderDate: string; // YYYY-MM-DD
  expectedDeliveryDate?: string;
  partyName: string;
  partyGstin?: string;
  primaryFirmId?: string;
  primaryFirmName: string;
  items: OrderLineItem[];
  allocations: FirmFulfillmentAllocation[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  paymentTerms?: string;
  paymentStatus: PaymentStatus;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentData?: string;
  notes?: string;
  createdAt?: string;
}

export interface ExtractedOrderDraft {
  orderType?: OrderType;
  orderNumber?: string;
  orderDate?: string;
  expectedDeliveryDate?: string;
  partyName?: string;
  partyGstin?: string;
  firmName?: string;
  paymentTerms?: string;
  notes?: string;
  items?: Array<{
    itemName: string;
    hsnCode?: string;
    quantity: number;
    unit: string;
    rate: number;
    taxPercent?: number;
    lineTotal?: number;
  }>;
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  confidenceSummary?: string;
}
