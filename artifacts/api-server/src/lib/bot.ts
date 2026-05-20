import { db } from "@workspace/db";
import {
  tradesTable,
  tradeEventsTable,
  paymentEvidenceTable,
  botConfigTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { noonesClient } from "./noones";
import { logger } from "./logger";

export type BotState =
  | "STARTED"
  | "PAYMENT_DETAILS_SENT"
  | "PAID_MARKED"
  | "EVIDENCE_REQUESTED"
  | "EVIDENCE_RECEIVED";

let lastWebhookAt: string | null = null;

export function getLastWebhookAt() {
  return lastWebhookAt;
}

async function getConfig() {
  const configs = await db.select().from(botConfigTable).limit(1);
  if (configs.length > 0) return configs[0];
  const inserted = await db.insert(botConfigTable).values({}).returning();
  return inserted[0];
}

async function logEvent(tradeHash: string, eventType: string, data?: unknown) {
  await db.insert(tradeEventsTable).values({
    tradeHash,
    eventType,
    data: data ? JSON.stringify(data) : null,
  });
  logger.info({ tradeHash, eventType }, "Trade event logged");
}

async function updateBotState(tradeHash: string, state: BotState) {
  await db
    .update(tradesTable)
    .set({ botState: state, updatedAt: new Date() })
    .where(eq(tradesTable.tradeHash, tradeHash));
}

export async function syncTradesFromNoones(): Promise<void> {
  if (!noonesClient.hasCredentials) return;

  try {
    const trades = await noonesClient.getActiveTrades();
    logger.info({ count: trades.length }, "Syncing trades from Noones API");

    for (const trade of trades) {
      if (!trade.trade_hash) continue;

      const existing = await db
        .select()
        .from(tradesTable)
        .where(eq(tradesTable.tradeHash, trade.trade_hash))
        .limit(1);

      const noonesStatus = trade.status ?? "active";
      const buyerUsername = trade.buyer?.username ?? "unknown";
      const fiatAmount = trade.fiat_amount_requested ?? "0";
      const fiatCurrency = trade.fiat_currency ?? "USD";
      const cryptoAmount = trade.crypto_amount ?? "0";
      const cryptoCurrency = trade.crypto_currency_code ?? "BTC";
      const paymentMethod = trade.payment_method_name ?? null;

      if (existing.length === 0) {
        await db.insert(tradesTable).values({
          tradeHash: trade.trade_hash,
          buyerUsername,
          fiatAmount,
          fiatCurrency,
          cryptoAmount,
          cryptoCurrency,
          paymentMethod,
          noonesStatus,
          botState: "STARTED",
        });
        await logEvent(trade.trade_hash, "bot.sync_imported", { source: "noones_api" });
        logger.info({ tradeHash: trade.trade_hash }, "Imported trade from Noones sync");
      } else {
        await db
          .update(tradesTable)
          .set({ noonesStatus, updatedAt: new Date() })
          .where(eq(tradesTable.tradeHash, trade.trade_hash));
      }
    }
  } catch (err) {
    logger.error({ err }, "Failed to sync trades from Noones API");
  }
}

let syncInterval: ReturnType<typeof setInterval> | null = null;

export function startPolling(intervalMs = 60_000) {
  syncTradesFromNoones().catch((err) => logger.error({ err }, "Initial sync error"));

  if (syncInterval) clearInterval(syncInterval);
  syncInterval = setInterval(() => {
    syncTradesFromNoones().catch((err) => logger.error({ err }, "Periodic sync error"));
  }, intervalMs);

  logger.info({ intervalMs }, "Trade polling started");
}

export async function handleTradeStarted(payload: Record<string, unknown>) {
  const trade = (payload.trade as Record<string, unknown>) ?? payload;
  const tradeHash = (trade.trade_hash ?? payload.trade_hash) as string;

  if (!tradeHash) {
    logger.warn({ payload }, "No trade_hash in trade.started event");
    return;
  }

  lastWebhookAt = new Date().toISOString();

  const buyerUsername =
    ((trade.buyer as Record<string, unknown>)?.username as string) ??
    "unknown";
  const fiatAmount = (trade.fiat_amount_requested as string) ?? "0";
  const fiatCurrency = (trade.fiat_currency as string) ?? "USD";
  const cryptoAmount = (trade.crypto_amount as string) ?? "0";
  const cryptoCurrency =
    (trade.crypto_currency_code as string) ?? "BTC";
  const paymentMethod = (trade.payment_method_name as string) ?? null;

  const existing = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.tradeHash, tradeHash))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(tradesTable).values({
      tradeHash,
      buyerUsername,
      fiatAmount,
      fiatCurrency,
      cryptoAmount,
      cryptoCurrency,
      paymentMethod,
      noonesStatus: "active",
      botState: "STARTED",
    });
  }

  await logEvent(tradeHash, "trade.started", { buyerUsername, fiatAmount, fiatCurrency });

  const config = await getConfig();

  if (!config.isActive) {
    logger.info({ tradeHash }, "Bot is inactive, skipping auto-reply");
    return;
  }

  if (!noonesClient.hasCredentials) {
    logger.warn({ tradeHash }, "Noones API not configured, cannot send payment details");
    await updateBotState(tradeHash, "STARTED");
    return;
  }

  try {
    const paymentMessage = config.paymentDetails?.trim()
      ? config.paymentDetails
      : "Hello! Please make payment and mark as paid once done.";

    await noonesClient.sendChatMessage(tradeHash, paymentMessage);
    await updateBotState(tradeHash, "PAYMENT_DETAILS_SENT");
    await logEvent(tradeHash, "bot.payment_details_sent", { message: paymentMessage });
  } catch (err) {
    logger.error({ err, tradeHash }, "Failed to send payment details");
    await logEvent(tradeHash, "bot.error", { error: String(err) });
  }
}

export async function handleTradePaid(payload: Record<string, unknown>) {
  const trade = (payload.trade as Record<string, unknown>) ?? payload;
  const tradeHash = (trade.trade_hash ?? payload.trade_hash) as string;

  if (!tradeHash) {
    logger.warn({ payload }, "No trade_hash in trade.paid event");
    return;
  }

  lastWebhookAt = new Date().toISOString();

  await db
    .update(tradesTable)
    .set({ noonesStatus: "paid", botState: "PAID_MARKED", updatedAt: new Date() })
    .where(eq(tradesTable.tradeHash, tradeHash));

  await logEvent(tradeHash, "trade.paid", { note: "Buyer marked as paid — NOT releasing trade" });

  const config = await getConfig();

  if (!config.isActive) {
    logger.info({ tradeHash }, "Bot inactive, not requesting evidence");
    return;
  }

  if (!noonesClient.hasCredentials) {
    logger.warn({ tradeHash }, "Noones not configured, skipping evidence request");
    await updateBotState(tradeHash, "PAID_MARKED");
    return;
  }

  try {
    await noonesClient.sendChatMessage(tradeHash, config.evidenceRequestMessage);
    await updateBotState(tradeHash, "EVIDENCE_REQUESTED");
    await logEvent(tradeHash, "bot.evidence_requested");
  } catch (err) {
    logger.error({ err, tradeHash }, "Failed to send evidence request");
    await logEvent(tradeHash, "bot.error", { error: String(err) });
  }
}

export async function handleTradeMessage(payload: Record<string, unknown>) {
  const message = (payload.message as Record<string, unknown>) ?? {};
  const tradeHash = (message.trade_hash ?? payload.trade_hash) as string;

  if (!tradeHash) return;

  lastWebhookAt = new Date().toISOString();

  const sender = message.sender as string;
  const text = (message.message ?? message.text) as string;
  const attachmentUrl = (
    (message.attachment as Record<string, unknown>)?.url
  ) as string | undefined;

  const trades = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.tradeHash, tradeHash))
    .limit(1);

  if (trades.length === 0) return;
  const tradeRecord = trades[0];

  if (tradeRecord.botState !== "EVIDENCE_REQUESTED" && tradeRecord.botState !== "PAID_MARKED") {
    return;
  }

  await logEvent(tradeHash, "trade.chat.message", { sender, text, attachmentUrl });

  const looksLikeName =
    text && text.trim().length > 0 && text.trim().split(" ").length <= 6;

  const evidenceRows = await db
    .select()
    .from(paymentEvidenceTable)
    .where(eq(paymentEvidenceTable.tradeHash, tradeHash))
    .limit(1);

  const existingEvidence = evidenceRows[0];

  if (attachmentUrl) {
    if (existingEvidence) {
      await db
        .update(paymentEvidenceTable)
        .set({ screenshotUrl: attachmentUrl, messageText: text ?? existingEvidence.messageText })
        .where(eq(paymentEvidenceTable.tradeHash, tradeHash));
    } else {
      await db.insert(paymentEvidenceTable).values({
        tradeHash,
        screenshotUrl: attachmentUrl,
        messageText: text ?? null,
      });
    }
    await db
      .update(tradesTable)
      .set({ screenshotUrl: attachmentUrl, updatedAt: new Date() })
      .where(eq(tradesTable.tradeHash, tradeHash));
    await logEvent(tradeHash, "bot.screenshot_received", { url: attachmentUrl });
  } else if (looksLikeName && text) {
    if (existingEvidence) {
      await db
        .update(paymentEvidenceTable)
        .set({ senderName: text.trim(), messageText: text })
        .where(eq(paymentEvidenceTable.tradeHash, tradeHash));
    } else {
      await db.insert(paymentEvidenceTable).values({
        tradeHash,
        senderName: text.trim(),
        messageText: text,
      });
    }
    await db
      .update(tradesTable)
      .set({ senderName: text.trim(), updatedAt: new Date() })
      .where(eq(tradesTable.tradeHash, tradeHash));
    await logEvent(tradeHash, "bot.sender_name_received", { name: text.trim() });
  }

  const updatedEvidence = await db
    .select()
    .from(paymentEvidenceTable)
    .where(eq(paymentEvidenceTable.tradeHash, tradeHash))
    .limit(1);

  const ev = updatedEvidence[0];
  if (ev && ev.senderName && ev.screenshotUrl) {
    await updateBotState(tradeHash, "EVIDENCE_RECEIVED");
    await logEvent(tradeHash, "bot.evidence_complete", { senderName: ev.senderName });
  }
}

export async function handleTradeCancelled(payload: Record<string, unknown>) {
  const trade = (payload.trade as Record<string, unknown>) ?? payload;
  const tradeHash = (trade.trade_hash ?? payload.trade_hash) as string;
  if (!tradeHash) return;

  lastWebhookAt = new Date().toISOString();

  await db
    .update(tradesTable)
    .set({ noonesStatus: "cancelled", updatedAt: new Date() })
    .where(eq(tradesTable.tradeHash, tradeHash));
  await logEvent(tradeHash, "trade.cancelled");
}
