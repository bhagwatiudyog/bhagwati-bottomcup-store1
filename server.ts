import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { db } from "./src/db/index.ts";
import { purchases, production, users, teamMembers } from "./src/db/schema.ts";
import { eq, count, and } from "drizzle-orm";
import { requireAuth, AuthRequest, requireEditAccess } from "./src/middleware/auth.ts";
import { initialPurchaseLogs, initialProductionLogs } from "./src/data/sampleData.ts";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Body parser middleware
  app.use(express.json());

  // Helper to seed default data if user is new
  const seedUserIfEmpty = async (userId: number) => {
    try {
      // Check if user is already marked as seeded in database
      const userRecord = await db
        .select({ isSeeded: users.isSeeded })
        .from(users)
        .where(eq(users.id, userId));

      const isSeeded = userRecord[0]?.isSeeded ?? false;

      if (!isSeeded) {
        console.log(`Seeding initial purchase logs for user ID: ${userId}`);
        const purchasesToInsert = initialPurchaseLogs.map((p) => ({
          id: `${p.id}-${userId}`,
          userId: userId,
          date: p.date,
          quantity: p.quantity,
          supplier: p.supplier,
          costPerTon: p.costPerTon || null,
          notes: p.notes || null,
          status: p.status || "delivered",
        }));
        if (purchasesToInsert.length > 0) {
          await db.insert(purchases).values(purchasesToInsert);
        }

        console.log(`Seeding initial production logs for user ID: ${userId}`);
        const productionToInsert = initialProductionLogs.map((p) => ({
          id: `${p.id}-${userId}`,
          userId: userId,
          date: p.date,
          line1: p.line1,
          line2: p.line2,
          line3: p.line3,
          notes: p.notes || null,
        }));
        if (productionToInsert.length > 0) {
          await db.insert(production).values(productionToInsert);
        }

        // Mark user as seeded in users table
        await db
          .update(users)
          .set({ isSeeded: true })
          .where(eq(users.id, userId));
      }
    } catch (error) {
      console.error("Error during automatic seed check:", error);
    }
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

      const { id, date, quantity, supplier, costPerTon, notes, status } = req.body;
      if (!id || !date || quantity === undefined || !supplier) {
        return res.status(400).json({ error: "Missing required fields for purchase log" });
      }

      const newRecord = await db
        .insert(purchases)
        .values({
          id,
          userId: workspaceOwnerId,
          date,
          quantity: Number(quantity),
          supplier,
          costPerTon: costPerTon ? Number(costPerTon) : null,
          notes: notes || null,
          status: status || "delivered",
        })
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
      const { date, quantity, supplier, costPerTon, notes, status } = req.body;

      const updatedRecord = await db
        .update(purchases)
        .set({
          date,
          quantity: quantity !== undefined ? Number(quantity) : undefined,
          supplier,
          costPerTon: costPerTon !== undefined ? (costPerTon ? Number(costPerTon) : null) : undefined,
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

      const { id, date, line1, line2, line3, notes } = req.body;
      if (!id || !date || line1 === undefined || line2 === undefined || line3 === undefined) {
        return res.status(400).json({ error: "Missing required fields for production log" });
      }

      const newRecord = await db
        .insert(production)
        .values({
          id,
          userId: workspaceOwnerId,
          date,
          line1: Number(line1),
          line2: Number(line2),
          line3: Number(line3),
          notes: notes || null,
        })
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
      const { date, line1, line2, line3, notes } = req.body;

      const updatedRecord = await db
        .update(production)
        .set({
          date,
          line1: line1 !== undefined ? Number(line1) : undefined,
          line2: line2 !== undefined ? Number(line2) : undefined,
          line3: line3 !== undefined ? Number(line3) : undefined,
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
      
      const purchasesToInsert = initialPurchaseLogs.map((p) => ({
        id: `${p.id}-${workspaceOwnerId}`,
        userId: workspaceOwnerId,
        date: p.date,
        quantity: p.quantity,
        supplier: p.supplier,
        costPerTon: p.costPerTon || null,
        notes: p.notes || null,
        status: p.status || "delivered",
      }));
      let insertedPurchases: any[] = [];
      if (purchasesToInsert.length > 0) {
        insertedPurchases = await db.insert(purchases).values(purchasesToInsert).returning();
      }

      const productionToInsert = initialProductionLogs.map((p) => ({
        id: `${p.id}-${workspaceOwnerId}`,
        userId: workspaceOwnerId,
        date: p.date,
        line1: p.line1,
        line2: p.line2,
        line3: p.line3,
        notes: p.notes || null,
      }));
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

  // API Route - Restore Data to 29-10-26 Benchmark in Cloud SQL
  app.post("/api/restore-data", async (req, res) => {
    try {
      let targetUserId = 1;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        try {
          const token = authHeader.split("Bearer ")[1];
          const decoded = await (await import("./src/lib/firebase-admin.ts")).adminAuth.verifyIdToken(token);
          const email = (decoded.email || "").toLowerCase().trim();
          const userRec = await db.select().from(users).where(eq(users.email, email)).limit(1);
          if (userRec.length > 0) {
            targetUserId = userRec[0].id;
          }
        } catch (e) {
          console.warn("Restore called with unverified token, defaulting to workspace 1:", e);
        }
      }

      // Purge and re-seed for target user and workspace 1
      const usersToRestore = targetUserId === 1 ? [1] : [1, targetUserId];
      for (const uId of usersToRestore) {
        await db.delete(purchases).where(eq(purchases.userId, uId));
        await db.delete(production).where(eq(production.userId, uId));

        const purchasesToInsert = initialPurchaseLogs.map((p) => ({
          id: `${p.id}-${uId}`,
          userId: uId,
          date: p.date,
          quantity: p.quantity,
          supplier: p.supplier,
          costPerTon: p.costPerTon || null,
          notes: p.notes || null,
          status: p.status || "delivered",
        }));
        if (purchasesToInsert.length > 0) {
          await db.insert(purchases).values(purchasesToInsert);
        }

        const productionToInsert = initialProductionLogs.map((p) => ({
          id: `${p.id}-${uId}`,
          userId: uId,
          date: p.date,
          line1: p.line1,
          line2: p.line2,
          line3: p.line3,
          notes: p.notes || null,
        }));
        if (productionToInsert.length > 0) {
          await db.insert(production).values(productionToInsert);
        }

        await db.update(users).set({ isSeeded: true }).where(eq(users.id, uId));
      }

      const freshPurchases = await db.select().from(purchases).where(eq(purchases.userId, targetUserId));
      const freshProduction = await db.select().from(production).where(eq(production.userId, targetUserId));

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
