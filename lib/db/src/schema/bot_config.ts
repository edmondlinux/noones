import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const botConfigTable = pgTable("bot_config", {
  id: serial("id").primaryKey(),
  paymentDetails: text("payment_details").notNull().default(""),
  evidenceRequestMessage: text("evidence_request_message").notNull().default(
    "Thank you for marking as paid. Please provide:\n1. The full name of the sender\n2. A screenshot of your payment confirmation\n\nThis is required before we can proceed."
  ),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertBotConfigSchema = createInsertSchema(botConfigTable).omit({ id: true, updatedAt: true });
export type InsertBotConfig = z.infer<typeof insertBotConfigSchema>;
export type BotConfig = typeof botConfigTable.$inferSelect;
