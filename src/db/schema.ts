import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, doublePrecision, boolean } from 'drizzle-orm/pg-core';

// Define the 'users' table.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  isSeeded: boolean('is_seeded').default(false).notNull(),
  isStoreSeeded: boolean('is_store_seeded').default(false).notNull(),
  isOrdersSeeded: boolean('is_orders_seeded').default(false).notNull(),
  websiteUrl: text('website_url'), // Custom team website URL
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'purchases' table with a foreign key to 'users'.
export const purchases = pgTable('purchases', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(), // Format: YYYY-MM-DD
  quantity: doublePrecision('quantity').notNull(), // in Metric Tons (MT)
  supplier: text('supplier').notNull(),
  costPerTon: doublePrecision('cost_per_ton'), // INR (₹) per MT
  commission: doublePrecision('commission'), // INR (₹) per MT commission
  notes: text('notes'),
  status: text('status').default('delivered').notNull(), // 'delivered' | 'pending'
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'production' table with a foreign key to 'users'.
export const production = pgTable('production', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(), // Format: YYYY-MM-DD
  line1: doublePrecision('line1').notNull(), // in MT
  line2: doublePrecision('line2').notNull(), // in MT
  line3: doublePrecision('line3').notNull(), // in MT
  rawConsumed: doublePrecision('raw_consumed'), // Optional actual raw material consumed in MT
  yieldPercent: doublePrecision('yield_percent'), // Optional yield % (default 50%)
  productSpec: text('product_spec'), // Optional cup size / sheet gauge spec
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'store_shelves' table with a foreign key to 'users'.
export const storeShelves = pgTable('store_shelves', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  store: text('store').notNull(), // 'Store A' | 'Store B' | 'Repairing / Sizing' | 'order-placed'
  code: text('code').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'store_entries' table with a foreign key to 'users'.
export const storeEntries = pgTable('store_entries', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'inward' | 'outward'
  date: text('date').notNull(), // Format: YYYY-MM-DD
  store: text('store').notNull(), // 'Store A' | 'Store B' | 'Repairing / Sizing' | 'order-placed'
  shelfId: text('shelf_id').notNull(),
  shelfCode: text('shelf_code').notNull(),
  productName: text('product_name').notNull(),
  quantity: doublePrecision('quantity').notNull(),
  unit: text('unit').notNull(),
  personName: text('person_name'),
  remarks: text('remarks'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'order_firms' table with a foreign key to 'users'.
export const orderFirms = pgTable('order_firms', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  shortCode: text('short_code'),
  gstin: text('gstin'),
  color: text('color').default('indigo').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'trade_orders' table for Purchase & Sales Orders across multiple firms.
export const tradeOrders = pgTable('trade_orders', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderType: text('order_type').notNull(), // 'purchase' | 'sales'
  orderNumber: text('order_number').notNull(),
  orderDate: text('order_date').notNull(), // YYYY-MM-DD
  expectedDeliveryDate: text('expected_delivery_date'),
  partyName: text('party_name').notNull(),
  partyGstin: text('party_gstin'),
  primaryFirmId: text('primary_firm_id'),
  primaryFirmName: text('primary_firm_name').notNull(),
  itemsJson: text('items_json').notNull(),
  allocationsJson: text('allocations_json').notNull(),
  subtotal: doublePrecision('subtotal').notNull(),
  taxAmount: doublePrecision('tax_amount').notNull(),
  totalAmount: doublePrecision('total_amount').notNull(),
  status: text('status').default('pending').notNull(), // 'pending' | 'partial' | 'completed' | 'cancelled'
  paymentTerms: text('payment_terms'),
  paymentStatus: text('payment_status').default('unpaid').notNull(), // 'unpaid' | 'partial' | 'paid'
  attachmentName: text('attachment_name'),
  attachmentMimeType: text('attachment_mime_type'),
  attachmentData: text('attachment_data'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'trade_bills' table for Purchase & Sales Bills tracked against Orders across firms.
export const tradeBills = pgTable('trade_bills', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  billType: text('bill_type').notNull(), // 'purchase' | 'sales'
  billNumber: text('bill_number').notNull(),
  billDate: text('bill_date').notNull(), // YYYY-MM-DD
  linkedOrderId: text('linked_order_id'),
  linkedOrderNumber: text('linked_order_number'),
  firmId: text('firm_id'),
  firmName: text('firm_name').notNull(),
  partyName: text('party_name').notNull(),
  partyGstin: text('party_gstin'),
  quantity: doublePrecision('quantity').notNull(),
  unit: text('unit').notNull(),
  subtotal: doublePrecision('subtotal').notNull(),
  taxAmount: doublePrecision('tax_amount').notNull(),
  totalAmount: doublePrecision('total_amount').notNull(),
  paymentStatus: text('payment_status').default('unpaid').notNull(), // 'unpaid' | 'partial' | 'paid'
  attachmentName: text('attachment_name'),
  attachmentMimeType: text('attachment_mime_type'),
  attachmentData: text('attachment_data'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define relationships for the 'users' table.
export const usersRelations = relations(users, ({ many }) => ({
  purchases: many(purchases),
  production: many(production),
  teamMembers: many(teamMembers),
  storeShelves: many(storeShelves),
  storeEntries: many(storeEntries),
  orderFirms: many(orderFirms),
  tradeOrders: many(tradeOrders),
  tradeBills: many(tradeBills),
}));

export const orderFirmsRelations = relations(orderFirms, ({ one }) => ({
  author: one(users, {
    fields: [orderFirms.userId],
    references: [users.id],
  }),
}));

export const tradeOrdersRelations = relations(tradeOrders, ({ one }) => ({
  author: one(users, {
    fields: [tradeOrders.userId],
    references: [users.id],
  }),
}));

export const tradeBillsRelations = relations(tradeBills, ({ one }) => ({
  author: one(users, {
    fields: [tradeBills.userId],
    references: [users.id],
  }),
}));

// Define relationships for the 'purchases' table.
export const purchasesRelations = relations(purchases, ({ one }) => ({
  author: one(users, {
    fields: [purchases.userId],
    references: [users.id],
  }),
}));

// Define relationships for the 'production' table.
export const productionRelations = relations(production, ({ one }) => ({
  author: one(users, {
    fields: [production.userId],
    references: [users.id],
  }),
}));

// Define relationships for the 'store_shelves' table.
export const storeShelvesRelations = relations(storeShelves, ({ one }) => ({
  author: one(users, {
    fields: [storeShelves.userId],
    references: [users.id],
  }),
}));

// Define relationships for the 'store_entries' table.
export const storeEntriesRelations = relations(storeEntries, ({ one }) => ({
  author: one(users, {
    fields: [storeEntries.userId],
    references: [users.id],
  }),
}));

// Define the 'team_members' table.
export const teamMembers = pgTable('team_members', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  memberEmail: text('member_email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define relationships for the 'team_members' table.
export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  owner: one(users, {
    fields: [teamMembers.ownerId],
    references: [users.id],
  }),
}));
