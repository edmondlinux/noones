import { Router } from "express";
import { db } from "@workspace/db";
import { tradesTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router = Router();

router.get("/stats", async (_req, res) => {
  const allTrades = await db.select().from(tradesTable);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalTrades = allTrades.length;
  const activeTrades = allTrades.filter(
    (t) => t.noonesStatus === "active" || t.noonesStatus === "paid"
  ).length;
  const paidPendingRelease = allTrades.filter(
    (t) =>
      t.botState === "PAID_MARKED" ||
      t.botState === "EVIDENCE_REQUESTED" ||
      t.botState === "EVIDENCE_RECEIVED"
  ).length;
  const evidenceReceived = allTrades.filter(
    (t) => t.botState === "EVIDENCE_RECEIVED"
  ).length;
  const todayTrades = allTrades.filter(
    (t) => new Date(t.createdAt) >= today
  ).length;

  res.json({
    totalTrades,
    activeTrades,
    paidPendingRelease,
    evidenceReceived,
    todayTrades,
  });
});

export default router;
