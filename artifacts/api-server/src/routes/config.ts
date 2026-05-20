import { Router } from "express";
import { db } from "@workspace/db";
import { botConfigTable, tradesTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { UpdateConfigBody } from "@workspace/api-zod";
import { noonesClient } from "../lib/noones";
import { getLastWebhookAt } from "../lib/bot";

const router = Router();

async function ensureConfig() {
  const rows = await db.select().from(botConfigTable).limit(1);
  if (rows.length > 0) return rows[0];
  const inserted = await db.insert(botConfigTable).values({}).returning();
  return inserted[0];
}

router.get("/config", async (_req, res) => {
  const config = await ensureConfig();
  res.json({
    ...config,
    updatedAt: config.updatedAt.toISOString(),
  });
});

router.put("/config", async (req, res) => {
  const parsed = UpdateConfigBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }

  const config = await ensureConfig();
  const updates: Partial<typeof config> = {
    updatedAt: new Date(),
  };

  if (parsed.data.paymentDetails !== undefined) {
    updates.paymentDetails = parsed.data.paymentDetails;
  }
  if (parsed.data.evidenceRequestMessage !== undefined) {
    updates.evidenceRequestMessage = parsed.data.evidenceRequestMessage;
  }
  if (parsed.data.isActive !== undefined) {
    updates.isActive = parsed.data.isActive;
  }

  const updated = await db
    .update(botConfigTable)
    .set(updates)
    .where(eq(botConfigTable.id, config.id))
    .returning();

  const c = updated[0];
  res.json({
    ...c,
    updatedAt: c.updatedAt.toISOString(),
  });
});

router.get("/bot/status", async (_req, res) => {
  const configRows = await db.select().from(botConfigTable).limit(1);
  const isActive = configRows[0]?.isActive ?? true;

  const connectionStatus = await noonesClient.testConnection();

  const activeRows = await db
    .select()
    .from(tradesTable)
    .then((rows) => rows.filter((t) =>
      inArray(tradesTable.noonesStatus, ["active", "paid"]) &&
      ["active", "paid"].includes(t.noonesStatus)
    ));

  res.json({
    connected: connectionStatus === "connected",
    connectionStatus,
    activeTradeCount: activeRows.length,
    lastWebhookAt: getLastWebhookAt(),
    pollingEnabled: isActive,
  });
});

router.post("/sync", async (_req, res) => {
  const { syncTradesFromNoones } = await import("../lib/bot");
  await syncTradesFromNoones();
  res.json({ ok: true, synced: true });
});

export default router;
