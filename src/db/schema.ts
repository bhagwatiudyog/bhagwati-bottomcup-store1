import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, doublePrecision, boolean } from 'drizzle-orm/pg-core';

// Define the 'users' table.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  isSeeded: boolean('is_seeded').default(false).notNull(),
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
  costPerTon: doublePrecision('cost_per_ton'), // USD per MT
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
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define relationships for the 'users' table.
export const usersRelations = relations(users, ({ many }) => ({
  purchases: many(purchases),
  production: many(production),
  teamMembers: many(teamMembers),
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
