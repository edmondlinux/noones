import { Router, type Request } from "express";
import nacl from "tweetnacl";
import { logger } from "../lib/logger";
import {
  handleTradeStarted,
  handleTradePaid,
  handleTradeMessage,
  handleTradeCancelled,
} from "../lib/bot";

const router = Router();

const NOONES_PUBLIC_KEY = Buffer.from(
  "fvcYFZlQl21obFbW5+RK2/foq8JzK/Y5fCEqg+NEy+k=",
  "base64"
);

function verifySignature(req: Request): boolean {
  const signature = req.headers["x-noones-signature"] as string | undefined;
  if (!signature) return false;

  const webhookUrl = process.env.WEBHOOK_TARGET_URL;
  if (!webhookUrl) {
    logger.warn("WEBHOOK_TARGET_URL not set — skipping signature validation");
    return true;
  }

  const rawBody = (req as Request & { rawBody?: string }).rawBody ?? "";
  const payload = `${webhookUrl}:${rawBody}`;

  try {
    return nacl.sign.detached.verify(
      Buffer.from(payload, "utf8"),
      Buffer.from(signature, "base64"),
      NOONES_PUBLIC_KEY
    );
  } catch {
    return false;
  }
}

router.post("/webhook", async (req, res) => {
  const challengeHeader = req.headers["x-noones-request-challenge"] as string | undefined;
  if (challengeHeader) {
    logger.info("Received Noones webhook challenge validation request");
    res.set("x-noones-request-challenge", challengeHeader);
    res.status(200).send();
    return;
  }

  if (process.env.WEBHOOK_TARGET_URL) {
    if (!verifySignature(req)) {
      logger.warn("Webhook signature validation failed — rejecting request");
      res.status(401).json({ ok: false, error: "Invalid signature" });
      return;
    }
  }

  const event = req.body as Record<string, unknown>;
  const eventType = event?.type as string;

  logger.info({ eventType }, "Received Noones webhook event");

  try {
    switch (eventType) {
      case "trade.started":
        await handleTradeStarted(event);
        break;

      case "trade.paid":
        await handleTradePaid(event);
        break;

      case "trade.chat_message_received":
        await handleTradeMessage(event);
        break;

      case "trade.attachment_uploaded":
        await handleTradeMessage(event);
        break;

      case "trade.cancelled_or_expired":
        await handleTradeCancelled(event);
        break;

      case "trade.released":
        logger.info({ event }, "Trade released — logged only, bot never triggers release");
        break;

      case "trade.dispute_started":
      case "trade.dispute_finished":
        logger.info({ eventType }, "Trade dispute event — logged");
        break;

      default:
        logger.info({ eventType }, "Unhandled webhook event type");
    }
  } catch (err) {
    logger.error({ err, eventType }, "Error processing webhook");
    res.status(500).json({ ok: false, error: "Internal error" });
    return;
  }

  res.status(200).json({ ok: true });
});

export default router;
