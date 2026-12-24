import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { db } from "./src/db/index.ts";
import { purchases, production, users, teamMembers, storeShelves, storeEntries } from "./src/db/schema.ts";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { requireAuth, AuthRequest, requireEditAccess } from "./src/middleware/auth.ts";
import { initialPurchaseLogs, initialProductionLogs } from "./src/data/sampleData.ts";
import {
  INITIAL_DEFAULT_SHELVES,
  INITIAL_DEFAULT_ITEMS,
  normalizeStoreName,
  normalizeToISO,
  normalizeUnitDisplay,
} from "./src/components/store/utils.ts";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Body parser middleware
  app.use(express.json({ limit: "5mb" }));

  // Verify required schema tables and columns exist on live Cloud SQL deployments.
  // Runtime connections use the restricted SQL_USER role (DML only); DDL is managed
  // by drizzle-kit push using SQL_ADMIN_USER via src/db/drizzle.config.ts.
  const ensureSchemaReady = async () => {
    if (!process.env.SQL_HOST) return;
    const requiredColumns = [
      "users.is_store_seeded",
      "purchases.commission",
      "production.raw_consumed",
      "production.yield_percent",
      "production.product_spec",
      "store_shelves.id",
      "store_entries.id",
    ];
    try {
      const result = await db.execute(sql`
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public';
      `);
      const rows = (result as unknown as { rows?: Array<{ table_name: string; column_name: string }> }).rows ?? [];
      const existing = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
      const missing = requiredColumns.filter((col) => !existing.has(col));

      if (missing.length > 0) {
        console.warn(
          `Cloud SQL schema is missing expected columns (${missing.join(", ")}). Run drizzle-kit push with SQL_ADMIN_USER to apply migrations.`
        );
      } else {
        console.log("Cloud SQL schema verified.");
      }
    } catch (err) {
      console.warn(
        "Cloud SQL schema verification skipped:",
        err instanceof Error ? err.message : String(err)
      );
    }
  };
  await ensureSchemaReady();

  const mapPurchaseRow = (p: any, userId: number, idOverride?: string) => ({
    id: idOverride || p.id,
    userId,
    date: String(p.date || ""),
    quantity: Number(p.quantity) || 0,
    supplier: String(p.supplier || "Standard").trim() || "Standard",
    costPerTon:
      p.costPerTon !== undefined && p.costPerTon !== null && p.costPerTon !== ""
        ? Number(p.costPerTon)
        : null,
    commission:
      p.commission !== undefined && p.commission !== null && p.commission !== ""
        ? Number(p.commission)
        : null,
    notes: p.notes ? String(p.notes) : null,
    status: p.status === "pending" ? "pending" : "delivered",
  });

  const mapProductionRow = (p: any, userId: number, idPrefix?: string) => ({
    id: idPrefix ? `${idPrefix}-${p.id || Date.now()}` : p.id,
    userId,
    date: p.date,
    line1: Number(p.line1) || 0,
    line2: Number(p.line2) || 0,
    line3: Number(p.line3) || 0,
    rawConsumed:
      p.rawConsumed !== undefined && p.rawConsumed !== null && p.rawConsumed !== ""
        ? Number(p.rawConsumed)
        : null,
    yieldPercent:
      p.yieldPercent !== undefined && p.yieldPercent !== null && p.yieldPercent !== ""
        ? Number(p.yieldPercent)
        : null,
    productSpec: p.productSpec ? String(p.productSpec).trim() : null,
    notes: p.notes || null,
  });

  // Helper to seed default Bottom Cup data if user is new
  const seedUserIfEmpty = async (userId: number) => {
    try {
      const userRecord = await db
        .select({ isSeeded: users.isSeeded })
        .from(users)
        .where(eq(users.id, userId));

      const isSeeded = userRecord[0]?.isSeeded ?? false;

      if (!isSeeded) {
        console.log(`Seeding initial purchase logs for user ID: ${userId}`);
        const purchasesToInsert = initialPurchaseLogs.map((p) =>
          mapPurchaseRow(p, userId, `${p.id}-${userId}`)
        );
        if (purchasesToInsert.length > 0) {
          await db.insert(purchases).values(purchasesToInsert);
        }

        console.log(`Seeding initial production logs for user ID: ${userId}`);
        const productionToInsert = initialProductionLogs.map((p) =>
          mapProductionRow({ ...p, id: `${p.id}-${userId}` }, userId)
        );
        if (productionToInsert.length > 0) {
          await db.insert(production).values(productionToInsert);
        }

        await db
          .update(users)
          .set({ isSeeded: true })
          .where(eq(users.id, userId));
      }
    } catch (error) {
      console.error("Error during automatic seed check:", error);
    }
  };

  // Helper to seed default Store Room shelves & entries for new or shelf-empty workspaces
  const storeSeedLocks = new Map<number, Promise<void>>();
  const seedStoreIfEmpty = async (userId: number) => {
    const active = storeSeedLocks.get(userId);
    if (active) return active;

    const run = (async () => {
      try {
        const userRecord = await db
          .select({ isStoreSeeded: users.isStoreSeeded })
          .from(users)
          .where(eq(users.id, userId));

        const isStoreSeeded = userRecord[0]?.isStoreSeeded ?? false;

        const existingShelves = await db
          .select()
          .from(storeShelves)
          .where(eq(storeShelves.userId, userId));

        if (existingShelves.length === 0) {
          const shelvesToInsert = INITIAL_DEFAULT_SHELVES.map((s) => ({
            id: `${s.id}-${userId}`,
            userId,
            store: s.store,
            code: s.code,
            description: s.description || null,
            createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
          }));
          if (shelvesToInsert.length > 0) {
            await db.insert(storeShelves).values(shelvesToInsert).onConflictDoNothing();
          }
        }

        if (!isStoreSeeded) {
          if (existingShelves.length === 0) {
            const entriesToInsert = INITIAL_DEFAULT_ITEMS.map((item) => ({
              id: `${item.id}-${userId}`,
              userId,
              type: item.type,
              date: normalizeToISO(item.date) || item.date,
              store: item.store,
              shelfId: `${item.shelfId}-${userId}`,
              shelfCode: item.shelfCode,
              productName: item.productName,
              quantity: item.quantity,
              unit: normalizeUnitDisplay(item.unit),
              personName: item.personName || null,
              remarks: item.remarks || null,
              createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
            }));
            if (entriesToInsert.length > 0) {
              await db.insert(storeEntries).values(entriesToInsert).onConflictDoNothing();
            }
          }

          await db
            .update(users)
            .set({ isStoreSeeded: true })
            .where(eq(users.id, userId));
        }

        if (existingShelves.length > 0) {
          // Migrate legacy sample shelves (A-01..A-04, B-01..B-04) & store names in existing Cloud SQL workspaces
          const legacyDefaultIds = new Set([
            `sh-a1-${userId}`,
            `sh-a2-${userId}`,
            `sh-a3-${userId}`,
            `sh-a4-${userId}`,
            `sh-b1-${userId}`,
            `sh-b2-${userId}`,
            `sh-b3-${userId}`,
            `sh-b4-${userId}`,
            "sh-a1",
            "sh-a2",
            "sh-a3",
            "sh-a4",
            "sh-b1",
            "sh-b2",
            "sh-b3",
            "sh-b4",
          ]);

          const legacySampleShelvesToReplace = existingShelves.filter(
            (s) => legacyDefaultIds.has(s.id) && /^(A|B)-0[1-4]\b/.test(s.code)
          );

          const storeNameFixes = existingShelves.filter((s) => normalizeStoreName(s.store) !== s.store);
          if (storeNameFixes.length > 0) {
            for (const s of storeNameFixes) {
              await db
                .update(storeShelves)
                .set({ store: normalizeStoreName(s.store) })
                .where(eq(storeShelves.id, s.id));
            }
            await db
              .update(storeEntries)
              .set({ store: "Repairing / Sizing" })
              .where(and(eq(storeEntries.userId, userId), inArray(storeEntries.store, ["Store C", "Store 3"])));
            await db
              .update(storeEntries)
              .set({ store: "order-placed" })
              .where(
                and(
                  eq(storeEntries.userId, userId),
                  inArray(storeEntries.store, ["other-placed-items", "Other Placed Items"])
                )
              );
          }

          if (legacySampleShelvesToReplace.length > 0) {
            const replaceIds = legacySampleShelvesToReplace.map((s) => s.id);
            await db.transaction(async (tx) => {
              await tx
                .delete(storeShelves)
                .where(and(eq(storeShelves.userId, userId), inArray(storeShelves.id, replaceIds)));

              const existingIdsAfterDelete = new Set(
                existingShelves.filter((s) => !replaceIds.includes(s.id)).map((s) => s.id)
              );

              const missingDefaults = INITIAL_DEFAULT_SHELVES.filter(
                (s) => !existingIdsAfterDelete.has(`${s.id}-${userId}`)
              ).map((s) => ({
                id: `${s.id}-${userId}`,
                userId,
                store: s.store,
                code: s.code,
                description: s.description || null,
                createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
              }));

              if (missingDefaults.length > 0) {
                await tx.insert(storeShelves).values(missingDefaults).onConflictDoNothing();
              }
            });
          }
        }
      } catch (error) {
        console.error("Error during Store Room seed check:", error);
      } finally {
        storeSeedLocks.delete(userId);
      }
    })();

    storeSeedLocks.set(userId, run);
    return run;
  };

  // API Route - Get current workspace info
  app.get("/api/workspace", requireAuth, async (req: AuthRequest, res) => {
    res.json({
      workspace: req.workspace,
      userEmail: req.dbUser?.email,
    });
  });

  // API Route - Update workspace website URL (only allowed for the owner of the workspace)
  app.put("/api/workspace/website", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const dbUserId = req.dbUser?.id;
      if (!dbUserId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      if (req.workspace?.isCollaborative) {
        return res.status(403).json({ error: "Only the primary workspace owner can update the team website" });
      }

      const { websiteUrl } = req.body;
      let normalizedUrl = websiteUrl ? websiteUrl.trim() : null;
      if (normalizedUrl) {
        if (!/^https?:\/\//i.test(normalizedUrl)) {
          normalizedUrl = "https://" + normalizedUrl;
        }
      }

      await db
        .update(users)
        .set({ websiteUrl: normalizedUrl })
        .where(eq(users.id, dbUserId));

      res.json({ success: true, websiteUrl: normalizedUrl });
    } catch (error: any) {
      console.error("PUT /api/workspace/website failed:", error);
      res.status(500).json({ error: "Failed to update website URL", details: error.message });
    }
  });

  // API Route - Team members list (only allowed for the owner of the workspace)
  app.get("/api/team", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUserId = req.dbUser?.id;
      if (!dbUserId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Fetch invited members for this owner
      const members = await db
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.ownerId, dbUserId))
        .orderBy(teamMembers.createdAt);

      res.json(members);
    } catch (error: any) {
      console.error("GET /api/team failed:", error);
      res.status(500).json({ error: "Failed to retrieve team members", details: error.message });
    }
  });

  // API Route - Add team member
  app.post("/api/team", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const dbUserId = req.dbUser?.id;
      if (!dbUserId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Don't allow adding yourself as a team member
      if (normalizedEmail === req.dbUser?.email.toLowerCase()) {
        return res.status(400).json({ error: "You cannot add yourself as a team member" });
      }

      // Check if already added
      const existing = await db
        .select()
        .from(teamMembers)
        .where(and(eq(teamMembers.ownerId, dbUserId), eq(teamMembers.memberEmail, normalizedEmail)));

      if (existing.length > 0) {
        return res.status(400).json({ error: "This email is already in your team" });
      }

      const newMember = await db
        .insert(teamMembers)
        .values({
          ownerId: dbUserId,
          memberEmail: normalizedEmail,
        })
        .returning();

      res.status(201).json(newMember[0]);
    } catch (error: any) {
      console.error("POST /api/team failed:", error);
      res.status(500).json({ error: "Failed to add team member", details: error.message });
    }
  });

  // API Route - Delete team member
  app.delete("/api/team/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const dbUserId = req.dbUser?.id;
      if (!dbUserId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const memberId = Number(req.params.id);
      if (isNaN(memberId)) {
        return res.status(400).json({ error: "Invalid team member ID" });
      }

      const deleted = await db
        .delete(teamMembers)
        .where(and(eq(teamMembers.id, memberId), eq(teamMembers.ownerId, dbUserId)))
        .returning();

      if (deleted.length === 0) {
        return res.status(404).json({ error: "Team member not found" });
      }

      res.json({ success: true, message: "Team member removed successfully" });
    } catch (error: any) {
      console.error("DELETE /api/team failed:", error);
      res.status(500).json({ error: "Failed to remove team member", details: error.message });
    }
  });

  // API Route - Purchases GET
  app.get("/api/purchases", requireAuth, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      // Automatically seed if the database is completely empty for this workspace
      await seedUserIfEmpty(workspaceOwnerId);

      // Fetch all purchases for this workspace
      const allPurchases = await db
        .select()
        .from(purchases)
        .where(eq(purchases.userId, workspaceOwnerId))
        .orderBy(purchases.createdAt);

      res.json(allPurchases);
    } catch (error: any) {
      console.error("GET /api/purchases failed:", error);
      res.status(500).json({ error: "Failed to retrieve purchase records", details: error.message });
    }
  });

  // API Route - Purchases POST
  app.post("/api/purchases", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id, date, quantity, supplier, costPerTon, commission, notes, status } = req.body;
      const qtyNum = Number(quantity);
      const commNum = Number(commission);
      if (
        !id ||
        !date ||
        isNaN(qtyNum) ||
        qtyNum <= 0 ||
        !supplier ||
        !String(supplier).trim() ||
        commission === undefined ||
        commission === null ||
        commission === "" ||
        isNaN(commNum) ||
        commNum < 0
      ) {
        return res.status(400).json({
          error: "Missing or invalid required fields for purchase log (date, positive quantity, supplier, commission + freight)",
        });
      }

      const newRecord = await db
        .insert(purchases)
        .values(
          mapPurchaseRow({ id, date, quantity, supplier, costPerTon, commission, notes, status }, workspaceOwnerId)
        )
        .returning();

      res.status(201).json(newRecord[0]);
    } catch (error: any) {
      console.error("POST /api/purchases failed:", error);
      res.status(500).json({ error: "Failed to create purchase record", details: error.message });
    }
  });

  // API Route - Purchases PUT
  app.put("/api/purchases/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const { date, quantity, supplier, costPerTon, commission, notes, status } = req.body;

      if (quantity !== undefined && (isNaN(Number(quantity)) || Number(quantity) <= 0)) {
        return res.status(400).json({ error: "Purchase quantity must be a positive number" });
      }
      if (
        commission !== undefined &&
        commission !== null &&
        commission !== "" &&
        (isNaN(Number(commission)) || Number(commission) < 0)
      ) {
        return res.status(400).json({ error: "Commission + freight must be 0 or greater" });
      }
      if (
        costPerTon !== undefined &&
        costPerTon !== null &&
        costPerTon !== "" &&
        (isNaN(Number(costPerTon)) || Number(costPerTon) < 0)
      ) {
        return res.status(400).json({ error: "Rate per MT cannot be negative" });
      }

      const updatedRecord = await db
        .update(purchases)
        .set({
          date,
          quantity: quantity !== undefined ? Number(quantity) : undefined,
          supplier: supplier !== undefined ? String(supplier).trim() : undefined,
          costPerTon:
            costPerTon !== undefined
              ? costPerTon !== null && costPerTon !== ""
                ? Number(costPerTon)
                : null
              : undefined,
          commission:
            commission !== undefined
              ? commission !== null && commission !== ""
                ? Number(commission)
                : null
              : undefined,
          notes: notes !== undefined ? (notes || null) : undefined,
          status: status !== undefined ? status : undefined,
        })
        .where(and(eq(purchases.id, id), eq(purchases.userId, workspaceOwnerId)))
        .returning();

      if (updatedRecord.length === 0) {
        return res.status(404).json({ error: "Purchase record not found or unauthorized" });
      }

      res.json(updatedRecord[0]);
    } catch (error: any) {
      console.error(`PUT /api/purchases/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to update purchase record", details: error.message });
    }
  });

  // API Route - Purchases DELETE
  app.delete("/api/purchases/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const deletedRecord = await db
        .delete(purchases)
        .where(and(eq(purchases.id, id), eq(purchases.userId, workspaceOwnerId)))
        .returning();

      if (deletedRecord.length === 0) {
        return res.status(404).json({ error: "Purchase record not found or unauthorized" });
      }

      res.json({ success: true, message: "Purchase record deleted successfully" });
    } catch (error: any) {
      console.error(`DELETE /api/purchases/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to delete purchase record", details: error.message });
    }
  });

  // API Route - Production GET
  app.get("/api/production", requireAuth, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      // Automatically seed if the database is completely empty for this workspace
      await seedUserIfEmpty(workspaceOwnerId);

      // Fetch all production logs for this workspace
      const allProduction = await db
        .select()
        .from(production)
        .where(eq(production.userId, workspaceOwnerId))
        .orderBy(production.createdAt);

      res.json(allProduction);
    } catch (error: any) {
      console.error("GET /api/production failed:", error);
      res.status(500).json({ error: "Failed to retrieve production records", details: error.message });
    }
  });

  // API Route - Production POST
  app.post("/api/production", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id, date, line1, line2, line3, rawConsumed, yieldPercent, productSpec, notes } = req.body;
      const l1 = Number(line1);
      const l2 = Number(line2);
      const l3 = Number(line3);
      if (
        !id ||
        !date ||
        isNaN(l1) ||
        isNaN(l2) ||
        isNaN(l3) ||
        l1 < 0 ||
        l2 < 0 ||
        l3 < 0 ||
        l1 + l2 + l3 <= 0
      ) {
        return res.status(400).json({ error: "Production log requires a date and positive output across lines" });
      }

      const newRecord = await db
        .insert(production)
        .values(
          mapProductionRow(
            { id, date, line1, line2, line3, rawConsumed, yieldPercent, productSpec, notes },
            workspaceOwnerId
          )
        )
        .returning();

      res.status(201).json(newRecord[0]);
    } catch (error: any) {
      console.error("POST /api/production failed:", error);
      res.status(500).json({ error: "Failed to create production record", details: error.message });
    }
  });

  // API Route - Production PUT
  app.put("/api/production/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const { date, line1, line2, line3, rawConsumed, yieldPercent, productSpec, notes } = req.body;

      const updatedRecord = await db
        .update(production)
        .set({
          date,
          line1: line1 !== undefined ? Number(line1) : undefined,
          line2: line2 !== undefined ? Number(line2) : undefined,
          line3: line3 !== undefined ? Number(line3) : undefined,
          rawConsumed:
            rawConsumed !== undefined
              ? rawConsumed !== null && rawConsumed !== ""
                ? Number(rawConsumed)
                : null
              : undefined,
          yieldPercent:
            yieldPercent !== undefined
              ? yieldPercent !== null && yieldPercent !== ""
                ? Number(yieldPercent)
                : null
              : undefined,
          productSpec:
            productSpec !== undefined
              ? productSpec && String(productSpec).trim()
                ? String(productSpec).trim()
                : null
              : undefined,
          notes: notes !== undefined ? (notes || null) : undefined,
        })
        .where(and(eq(production.id, id), eq(production.userId, workspaceOwnerId)))
        .returning();

      if (updatedRecord.length === 0) {
        return res.status(404).json({ error: "Production record not found or unauthorized" });
      }

      res.json(updatedRecord[0]);
    } catch (error: any) {
      console.error(`PUT /api/production/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to update production record", details: error.message });
    }
  });

  // API Route - Production DELETE
  app.delete("/api/production/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const deletedRecord = await db
        .delete(production)
        .where(and(eq(production.id, id), eq(production.userId, workspaceOwnerId)))
        .returning();

      if (deletedRecord.length === 0) {
        return res.status(404).json({ error: "Production record not found or unauthorized" });
      }

      res.json({ success: true, message: "Production record deleted successfully" });
    } catch (error: any) {
      console.error(`DELETE /api/production/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to delete production record", details: error.message });
    }
  });

  // API Route - Bulk Import Bottom Cup JSON Backup into Cloud SQL
  app.post("/api/import", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { purchases: importedPurchases, production: importedProduction } = req.body;
      if (!Array.isArray(importedPurchases) || !Array.isArray(importedProduction)) {
        return res.status(400).json({ error: "Expected purchases and production arrays" });
      }

      const ts = Date.now();
      const result = await db.transaction(async (tx) => {
        await tx.delete(purchases).where(eq(purchases.userId, workspaceOwnerId));
        await tx.delete(production).where(eq(production.userId, workspaceOwnerId));

        let insertedPurchases: any[] = [];
        if (importedPurchases.length > 0) {
          const rows = importedPurchases.map((p: any, idx: number) =>
            mapPurchaseRow(p, workspaceOwnerId, `p-imp-${workspaceOwnerId}-${ts}-${idx}`)
          );
          insertedPurchases = await tx.insert(purchases).values(rows).returning();
        }

        let insertedProduction: any[] = [];
        if (importedProduction.length > 0) {
          const rows = importedProduction.map((p: any, idx: number) =>
            mapProductionRow(
              { ...p, id: `l-imp-${workspaceOwnerId}-${ts}-${idx}` },
              workspaceOwnerId
            )
          );
          insertedProduction = await tx.insert(production).values(rows).returning();
        }

        await tx.update(users).set({ isSeeded: true }).where(eq(users.id, workspaceOwnerId));

        return { purchases: insertedPurchases, production: insertedProduction };
      });

      res.json({
        success: true,
        message: "JSON backup persisted to Cloud SQL successfully",
        ...result,
      });
    } catch (error: any) {
      console.error("POST /api/import failed:", error);
      res.status(500).json({ error: "Failed to import operational backup", details: error.message });
    }
  });

  // -----------------------------------------------------------------
  // STORE ROOM API ROUTES (PostgreSQL / Cloud SQL Sync)
  // -----------------------------------------------------------------

  // GET all shelves for workspace
  app.get("/api/store/shelves", requireAuth, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      await seedStoreIfEmpty(workspaceOwnerId);

      const rows = await db
        .select()
        .from(storeShelves)
        .where(eq(storeShelves.userId, workspaceOwnerId))
        .orderBy(storeShelves.createdAt);

      res.json(rows);
    } catch (error: any) {
      console.error("GET /api/store/shelves failed:", error);
      res.status(500).json({ error: "Failed to retrieve store shelves", details: error.message });
    }
  });

  // POST create a new shelf
  app.post("/api/store/shelves", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id, store, code, description } = req.body;
      if (!code || !String(code).trim()) {
        return res.status(400).json({ error: "Shelf code/name is required" });
      }

      const shelfId = id || `sh-${workspaceOwnerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const created = await db
        .insert(storeShelves)
        .values({
          id: shelfId,
          userId: workspaceOwnerId,
          store: normalizeStoreName(store),
          code: String(code).trim(),
          description: description ? String(description).trim() : null,
        })
        .returning();

      res.status(201).json(created[0]);
    } catch (error: any) {
      console.error("POST /api/store/shelves failed:", error);
      res.status(500).json({ error: "Failed to create store shelf", details: error.message });
    }
  });

  // DELETE a shelf
  app.delete("/api/store/shelves/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const deleted = await db
        .delete(storeShelves)
        .where(and(eq(storeShelves.id, id), eq(storeShelves.userId, workspaceOwnerId)))
        .returning();

      if (deleted.length === 0) {
        return res.status(404).json({ error: "Shelf not found or unauthorized" });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error(`DELETE /api/store/shelves/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to delete store shelf", details: error.message });
    }
  });

  // GET all store entries for workspace
  app.get("/api/store/entries", requireAuth, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      await seedStoreIfEmpty(workspaceOwnerId);

      const rows = await db
        .select()
        .from(storeEntries)
        .where(eq(storeEntries.userId, workspaceOwnerId))
        .orderBy(desc(storeEntries.date), desc(storeEntries.createdAt));

      res.json(rows);
    } catch (error: any) {
      console.error("GET /api/store/entries failed:", error);
      res.status(500).json({ error: "Failed to retrieve store entries", details: error.message });
    }
  });

  // POST single store entry
  app.post("/api/store/entries", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id, type, date, store, shelfId, shelfCode, productName, quantity, unit, personName, remarks } = req.body;
      const qtyNum = Number(quantity);
      if (!productName || !String(productName).trim() || isNaN(qtyNum) || qtyNum <= 0) {
        return res.status(400).json({ error: "Product name and positive quantity are required" });
      }

      const entryId = id || `itm-${workspaceOwnerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const created = await db
        .insert(storeEntries)
        .values({
          id: entryId,
          userId: workspaceOwnerId,
          type: type === "outward" ? "outward" : "inward",
          date: normalizeToISO(date) || new Date().toISOString().split("T")[0],
          store: normalizeStoreName(store),
          shelfId: String(shelfId || "gen"),
          shelfCode: String(shelfCode || `${normalizeStoreName(store)} - General`),
          productName: String(productName).trim(),
          quantity: qtyNum,
          unit: normalizeUnitDisplay(unit),
          personName: personName && String(personName).trim() ? String(personName).trim() : null,
          remarks: remarks && String(remarks).trim() ? String(remarks).trim() : null,
        })
        .returning();

      res.status(201).json(created[0]);
    } catch (error: any) {
      console.error("POST /api/store/entries failed:", error);
      res.status(500).json({ error: "Failed to create store entry", details: error.message });
    }
  });

  // POST bulk batch-insert for Spreadsheet Mode
  app.post("/api/store/entries/batch", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { entries } = req.body;
      if (!Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: "At least one valid entry is required for batch save" });
      }

      const ts = Date.now();
      const rowsToInsert = entries.map((entry: any, idx: number) => {
        const qtyNum = Number(entry.quantity);
        if (!entry.productName || !String(entry.productName).trim() || isNaN(qtyNum) || qtyNum <= 0) {
          throw new Error(`Row #${idx + 1}: Product Name and positive quantity are required`);
        }
        const normalizedStore = normalizeStoreName(entry.store);
        return {
          id: entry.id || `itm-${workspaceOwnerId}-${ts}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          userId: workspaceOwnerId,
          type: entry.type === "outward" ? "outward" : "inward",
          date: normalizeToISO(entry.date) || new Date().toISOString().split("T")[0],
          store: normalizedStore,
          shelfId: String(entry.shelfId || "gen"),
          shelfCode: String(entry.shelfCode || `${normalizedStore} - General`),
          productName: String(entry.productName).trim(),
          quantity: qtyNum,
          unit: normalizeUnitDisplay(entry.unit),
          personName: entry.personName && String(entry.personName).trim() ? String(entry.personName).trim() : null,
          remarks: entry.remarks && String(entry.remarks).trim() ? String(entry.remarks).trim() : null,
        };
      });

      const inserted = await db.insert(storeEntries).values(rowsToInsert).returning();
      res.status(201).json(inserted);
    } catch (error: any) {
      console.error("POST /api/store/entries/batch failed:", error);
      res.status(400).json({ error: error.message || "Failed to batch save store entries" });
    }
  });

  // PUT update a store entry
  app.put("/api/store/entries/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const { type, date, store, shelfId, shelfCode, productName, quantity, unit, personName, remarks } = req.body;

      if (productName !== undefined && !String(productName).trim()) {
        return res.status(400).json({ error: "Product name cannot be empty" });
      }
      if (quantity !== undefined && (isNaN(Number(quantity)) || Number(quantity) <= 0)) {
        return res.status(400).json({ error: "Quantity must be a positive number" });
      }

      const updated = await db
        .update(storeEntries)
        .set({
          type: type !== undefined ? (type === "outward" ? "outward" : "inward") : undefined,
          date: date !== undefined ? (normalizeToISO(date) || date) : undefined,
          store: store !== undefined ? normalizeStoreName(store) : undefined,
          shelfId: shelfId !== undefined ? String(shelfId) : undefined,
          shelfCode: shelfCode !== undefined ? String(shelfCode) : undefined,
          productName: productName !== undefined ? String(productName).trim() : undefined,
          quantity: quantity !== undefined ? Number(quantity) : undefined,
          unit: unit !== undefined ? normalizeUnitDisplay(unit) : undefined,
          personName: personName !== undefined ? (personName && String(personName).trim() ? String(personName).trim() : null) : undefined,
          remarks: remarks !== undefined ? (remarks && String(remarks).trim() ? String(remarks).trim() : null) : undefined,
        })
        .where(and(eq(storeEntries.id, id), eq(storeEntries.userId, workspaceOwnerId)))
        .returning();

      if (updated.length === 0) {
        return res.status(404).json({ error: "Store entry not found or unauthorized" });
      }

      res.json(updated[0]);
    } catch (error: any) {
      console.error(`PUT /api/store/entries/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to update store entry", details: error.message });
    }
  });

  // DELETE a store entry
  app.delete("/api/store/entries/:id", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { id } = req.params;
      const deleted = await db
        .delete(storeEntries)
        .where(and(eq(storeEntries.id, id), eq(storeEntries.userId, workspaceOwnerId)))
        .returning();

      if (deleted.length === 0) {
        return res.status(404).json({ error: "Store entry not found or unauthorized" });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error(`DELETE /api/store/entries/${req.params.id} failed:`, error);
      res.status(500).json({ error: "Failed to delete store entry", details: error.message });
    }
  });

  // POST reset Store Room (defaults or clear-items)
  app.post("/api/store/reset", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const mode = req.body?.mode === "clear-items" ? "clear-items" : "defaults";

      if (mode === "clear-items") {
        await db.delete(storeEntries).where(eq(storeEntries.userId, workspaceOwnerId));
        await db.update(users).set({ isStoreSeeded: true }).where(eq(users.id, workspaceOwnerId));
        const currentShelves = await db
          .select()
          .from(storeShelves)
          .where(eq(storeShelves.userId, workspaceOwnerId))
          .orderBy(storeShelves.createdAt);
        return res.json({ success: true, shelves: currentShelves, items: [] });
      }

      const result = await db.transaction(async (tx) => {
        await tx.delete(storeEntries).where(eq(storeEntries.userId, workspaceOwnerId));
        await tx.delete(storeShelves).where(eq(storeShelves.userId, workspaceOwnerId));

        const shelvesToInsert = INITIAL_DEFAULT_SHELVES.map((s) => ({
          id: `${s.id}-${workspaceOwnerId}`,
          userId: workspaceOwnerId,
          store: s.store,
          code: s.code,
          description: s.description || null,
          createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
        }));
        const insertedShelves = await tx.insert(storeShelves).values(shelvesToInsert).returning();

        const entriesToInsert = INITIAL_DEFAULT_ITEMS.map((item) => ({
          id: `${item.id}-${workspaceOwnerId}`,
          userId: workspaceOwnerId,
          type: item.type,
          date: normalizeToISO(item.date) || item.date,
          store: item.store,
          shelfId: `${item.shelfId}-${workspaceOwnerId}`,
          shelfCode: item.shelfCode,
          productName: item.productName,
          quantity: item.quantity,
          unit: normalizeUnitDisplay(item.unit),
          personName: item.personName || null,
          remarks: item.remarks || null,
          createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
        }));
        const insertedItems = await tx.insert(storeEntries).values(entriesToInsert).returning();

        await tx.update(users).set({ isStoreSeeded: true }).where(eq(users.id, workspaceOwnerId));

        return { shelves: insertedShelves, items: insertedItems };
      });

      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("POST /api/store/reset failed:", error);
      res.status(500).json({ error: "Failed to reset store room", details: error.message });
    }
  });

  // POST import Store Room JSON backup
  app.post("/api/store/import", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      const { shelves: importedShelves, items: importedItems } = req.body;
      if (!Array.isArray(importedShelves) || !Array.isArray(importedItems)) {
        return res.status(400).json({ error: "Expected shelves and items arrays" });
      }

      const ts = Date.now();
      const result = await db.transaction(async (tx) => {
        await tx.delete(storeEntries).where(eq(storeEntries.userId, workspaceOwnerId));
        await tx.delete(storeShelves).where(eq(storeShelves.userId, workspaceOwnerId));

        const shelfIdMap = new Map<string, string>();
        const shelvesToInsert = importedShelves.map((s: any, idx: number) => {
          const newId = `sh-imp-${workspaceOwnerId}-${ts}-${idx}`;
          if (s.id) shelfIdMap.set(String(s.id), newId);
          return {
            id: newId,
            userId: workspaceOwnerId,
            store: normalizeStoreName(s.store),
            code: String(s.code || `Shelf-${idx + 1}`),
            description: s.description ? String(s.description) : null,
            createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
          };
        });

        let insertedShelves: any[] = [];
        if (shelvesToInsert.length > 0) {
          insertedShelves = await tx.insert(storeShelves).values(shelvesToInsert).returning();
        }

        const itemsToInsert = importedItems.map((item: any, idx: number) => {
          const mappedShelfId = item.shelfId && shelfIdMap.has(String(item.shelfId))
            ? shelfIdMap.get(String(item.shelfId))!
            : String(item.shelfId || "gen");
          const normStore = normalizeStoreName(item.store);
          return {
            id: `itm-imp-${workspaceOwnerId}-${ts}-${idx}`,
            userId: workspaceOwnerId,
            type: item.type === "outward" ? "outward" : "inward",
            date: normalizeToISO(item.date) || new Date().toISOString().split("T")[0],
            store: normStore,
            shelfId: mappedShelfId,
            shelfCode: String(item.shelfCode || `${normStore} - General`),
            productName: String(item.productName || "Unnamed Item").trim(),
            quantity: Number(item.quantity) || 0,
            unit: normalizeUnitDisplay(item.unit),
            personName: item.personName ? String(item.personName) : null,
            remarks: item.remarks ? String(item.remarks) : null,
            createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          };
        });

        let insertedItems: any[] = [];
        if (itemsToInsert.length > 0) {
          insertedItems = await tx.insert(storeEntries).values(itemsToInsert).returning();
        }

        await tx.update(users).set({ isStoreSeeded: true }).where(eq(users.id, workspaceOwnerId));

        return { shelves: insertedShelves, items: insertedItems };
      });

      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("POST /api/store/import failed:", error);
      res.status(500).json({ error: "Failed to import store room backup", details: error.message });
    }
  });

  // API Route - Reset defaults
  app.post("/api/reset", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      // Purge only the workspace's records
      await db.delete(purchases).where(eq(purchases.userId, workspaceOwnerId));
      await db.delete(production).where(eq(production.userId, workspaceOwnerId));

      // Seed them with fresh defaults associated with this workspace
      console.log(`Re-seeding database for workspace user ${workspaceOwnerId}`);
      
      const purchasesToInsert = initialPurchaseLogs.map((p) =>
        mapPurchaseRow(p, workspaceOwnerId, `${p.id}-${workspaceOwnerId}`)
      );
      let insertedPurchases: any[] = [];
      if (purchasesToInsert.length > 0) {
        insertedPurchases = await db.insert(purchases).values(purchasesToInsert).returning();
      }

      const productionToInsert = initialProductionLogs.map((p) =>
        mapProductionRow({ ...p, id: `${p.id}-${workspaceOwnerId}` }, workspaceOwnerId)
      );
      let insertedProduction: any[] = [];
      if (productionToInsert.length > 0) {
        insertedProduction = await db.insert(production).values(productionToInsert).returning();
      }

      // Ensure user is marked as seeded
      await db
        .update(users)
        .set({ isSeeded: true })
        .where(eq(users.id, workspaceOwnerId));

      res.json({
        success: true,
        message: "Database reset to defaults successfully",
        purchases: insertedPurchases,
        production: insertedProduction,
      });
    } catch (error: any) {
      console.error("POST /api/reset failed:", error);
      res.status(500).json({ error: "Failed to reset database", details: error.message });
    }
  });

  // API Route - Benchmark 29-10-26 Data (Public access for instant client sync)
  app.get("/api/benchmark-data", (req, res) => {
    res.json({
      success: true,
      asOfDate: "2026-10-29",
      purchases: initialPurchaseLogs,
      production: initialProductionLogs,
    });
  });

  // API Route - Restore Data to 29-10-26 Benchmark in Cloud SQL (authenticated & workspace-scoped)
  app.post("/api/restore-data", requireAuth, requireEditAccess, async (req: AuthRequest, res) => {
    try {
      const workspaceOwnerId = req.workspace?.ownerId;
      if (!workspaceOwnerId) {
        return res.status(401).json({ error: "Unauthorized: Workspace owner not found" });
      }

      await db.transaction(async (tx) => {
        await tx.delete(purchases).where(eq(purchases.userId, workspaceOwnerId));
        await tx.delete(production).where(eq(production.userId, workspaceOwnerId));

        const purchasesToInsert = initialPurchaseLogs.map((p) =>
          mapPurchaseRow(p, workspaceOwnerId, `${p.id}-${workspaceOwnerId}`)
        );
        if (purchasesToInsert.length > 0) {
          await tx.insert(purchases).values(purchasesToInsert);
        }

        const productionToInsert = initialProductionLogs.map((p) =>
          mapProductionRow({ ...p, id: `${p.id}-${workspaceOwnerId}` }, workspaceOwnerId)
        );
        if (productionToInsert.length > 0) {
          await tx.insert(production).values(productionToInsert);
        }

        await tx.update(users).set({ isSeeded: true }).where(eq(users.id, workspaceOwnerId));
      });

      const freshPurchases = await db
        .select()
        .from(purchases)
        .where(eq(purchases.userId, workspaceOwnerId));
      const freshProduction = await db
        .select()
        .from(production)
        .where(eq(production.userId, workspaceOwnerId));

      res.json({
        success: true,
        message: "Successfully restored Bottom Cup data as of 29-10-26",
        purchases: freshPurchases.length > 0 ? freshPurchases : initialPurchaseLogs,
        production: freshProduction.length > 0 ? freshProduction : initialProductionLogs,
      });
    } catch (error: any) {
      console.error("POST /api/restore-data failed:", error);
      res.status(500).json({ error: "Failed to restore data", details: error.message });
    }
  });

  // Vite integration / Static file serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
