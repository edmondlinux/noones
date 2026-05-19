import { Router } from "express";
import { logger } from "../lib/logger";
import {
  handleTradeStarted,
  handleTradePaid,
  handleTradeMessage,
  handleTradeCancelled,
} from "../lib/bot";

const router = Router();

router.post("/webhook", async (req, res) => {
  const event = req.body as Record<string, unknown>;
  const eventType = event?.type as string;

  logger.info({ eventType }, "Received noones webhook");

  try {
    switch (eventType) {
      case "trade.started":
      case "trade_started":
        await handleTradeStarted(event);
        break;
      case "trade.paid":
      case "trade_paid":
        await handleTradePaid(event);
        break;
      case "trade.chat.message":
      case "trade_chat_message":
        await handleTradeMessage(event);
        break;
      case "trade.cancelled":
      case "trade_cancelled":
        await handleTradeCancelled(event);
        break;
      default:
        logger.info({ eventType }, "Unhandled webhook event type");
    }
  } catch (err) {
    logger.error({ err, eventType }, "Error processing webhook");
    res.status(500).json({ ok: false, error: "Internal error" });
    return;
  }

  res.json({ ok: true });
});

export default router;
