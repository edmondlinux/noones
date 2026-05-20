import { Router } from "express";
import { db } from "@workspace/db";
import { tradesTable, tradeEventsTable, paymentEvidenceTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { ListTradesQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const parsed = ListTradesQueryParams.safeParse(req.query);
  const params = parsed.success ? parsed.data : {};

  let query = db.select().from(tradesTable);

  const trades = await query.orderBy(desc(tradesTable.createdAt));

  let filtered = trades;
  if (params.status) {
    const statusLower = params.status.toLowerCase();
    filtered = filtered.filter((t) => t.noonesStatus.toLowerCase() === statusLower);
  }
  if (params.botState) {
    filtered = filtered.filter((t) => t.botState === params.botState);
  }

  res.json(
    filtered.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    }))
  );
});

router.get("/:tradeHash", async (req, res) => {
  const { tradeHash } = req.params;
  const rows = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.tradeHash, tradeHash))
    .limit(1);

  if (rows.length === 0) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  const t = rows[0];
  res.json({
    ...t,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  });
});

router.get("/:tradeHash/events", async (req, res) => {
  const { tradeHash } = req.params;
  const rows = await db
    .select()
    .from(tradeEventsTable)
    .where(eq(tradeEventsTable.tradeHash, tradeHash))
    .orderBy(desc(tradeEventsTable.createdAt));

  res.json(
    rows.map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
    }))
  );
});

router.get("/:tradeHash/evidence", async (req, res) => {
  const { tradeHash } = req.params;
  const rows = await db
    .select()
    .from(paymentEvidenceTable)
    .where(eq(paymentEvidenceTable.tradeHash, tradeHash))
    .orderBy(desc(paymentEvidenceTable.createdAt));

  res.json(
    rows.map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
    }))
  );
});

export default router;
