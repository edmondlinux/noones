import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tradeEventsTable = pgTable("trade_events", {
  id: serial("id").primaryKey(),
  tradeHash: text("trade_hash").notNull(),
  eventType: text("event_type").notNull(),
  data: text("data"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTradeEventSchema = createInsertSchema(tradeEventsTable).omit({ id: true, createdAt: true });
export type InsertTradeEvent = z.infer<typeof insertTradeEventSchema>;
export type TradeEvent = typeof tradeEventsTable.$inferSelect;
