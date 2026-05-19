import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const paymentEvidenceTable = pgTable("payment_evidence", {
  id: serial("id").primaryKey(),
  tradeHash: text("trade_hash").notNull(),
  senderName: text("sender_name"),
  screenshotUrl: text("screenshot_url"),
  messageText: text("message_text"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPaymentEvidenceSchema = createInsertSchema(paymentEvidenceTable).omit({ id: true, createdAt: true });
export type InsertPaymentEvidence = z.infer<typeof insertPaymentEvidenceSchema>;
export type PaymentEvidence = typeof paymentEvidenceTable.$inferSelect;
