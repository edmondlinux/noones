import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tradesTable = pgTable("trades", {
  id: serial("id").primaryKey(),
  tradeHash: text("trade_hash").notNull().unique(),
  buyerUsername: text("buyer_username").notNull(),
  fiatAmount: text("fiat_amount").notNull().default("0"),
  fiatCurrency: text("fiat_currency").notNull().default("USD"),
  cryptoAmount: text("crypto_amount").notNull().default("0"),
  cryptoCurrency: text("crypto_currency").notNull().default("BTC"),
  paymentMethod: text("payment_method"),
  noonesStatus: text("noones_status").notNull().default("active"),
  botState: text("bot_state").notNull().default("STARTED"),
  senderName: text("sender_name"),
  screenshotUrl: text("screenshot_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertTradeSchema = createInsertSchema(tradesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTrade = z.infer<typeof insertTradeSchema>;
export type Trade = typeof tradesTable.$inferSelect;
