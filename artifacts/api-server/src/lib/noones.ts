import { logger } from "./logger";

const NOONES_API_BASE = "https://api.noones.com";
const NOONES_AUTH_URL = "https://auth.noones.com/oauth2/token";

export type ConnectionStatus = "not_configured" | "auth_failed" | "connected";

export interface NoonesChatMessage {
  id: string;
  trade_id?: string;
  sender: string;
  message: string;
  created_at: string;
  type?: string;
  attachment?: {
    url?: string;
    file_type?: string;
  };
}

export interface NoonesTradeData {
  trade_hash: string;
  status: string;
  buyer?: { username?: string };
  fiat_amount_requested?: string;
  fiat_currency?: string;
  crypto_amount?: string;
  crypto_currency_code?: string;
  payment_method_name?: string;
  created_at?: string;
}

class NoonesClient {
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  private cachedStatus: ConnectionStatus = "not_configured";
  private lastStatusCheck: number = 0;
  private readonly STATUS_CACHE_MS = 60_000;

  private get clientId(): string | undefined {
    return process.env.NOONES_CLIENT_ID;
  }

  private get clientSecret(): string | undefined {
    return process.env.NOONES_CLIENT_SECRET;
  }

  get hasCredentials(): boolean {
    return !!(this.clientId?.trim() && this.clientSecret?.trim());
  }

  async testConnection(): Promise<ConnectionStatus> {
    if (!this.hasCredentials) {
      this.cachedStatus = "not_configured";
      return "not_configured";
    }

    const now = Date.now();
    if (now - this.lastStatusCheck < this.STATUS_CACHE_MS && this.lastStatusCheck > 0) {
      return this.cachedStatus;
    }

    this.lastStatusCheck = now;

    try {
      const resp = await fetch(NOONES_AUTH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: this.clientId!,
          client_secret: this.clientSecret!,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!resp.ok) {
        const text = await resp.text();
        logger.warn({ status: resp.status, body: text }, "Noones auth failed — invalid credentials");
        this.accessToken = null;
        this.tokenExpiresAt = 0;
        this.cachedStatus = "auth_failed";
        return "auth_failed";
      }

      const data = await resp.json() as { access_token: string; expires_in: number };
      this.accessToken = data.access_token;
      this.tokenExpiresAt = Date.now() + data.expires_in * 1000;
      logger.info("Noones auth verified — access token acquired");
      this.cachedStatus = "connected";
      return "connected";
    } catch (err) {
      logger.error({ err }, "Noones auth request failed (network/timeout)");
      this.cachedStatus = "auth_failed";
      return "auth_failed";
    }
  }

  async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.accessToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error("NOONES_CLIENT_ID and NOONES_CLIENT_SECRET must be set");
    }

    const resp = await fetch(NOONES_AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!resp.ok) {
      const text = await resp.text();
      this.cachedStatus = "auth_failed";
      this.lastStatusCheck = Date.now();
      throw new Error(`Noones auth failed: ${resp.status} ${text}`);
    }

    const data = await resp.json() as { access_token: string; expires_in: number };
    this.accessToken = data.access_token;
    this.tokenExpiresAt = Date.now() + data.expires_in * 1000;
    this.cachedStatus = "connected";
    this.lastStatusCheck = Date.now();
    logger.info("Noones access token refreshed");
    return this.accessToken;
  }

  invalidateCache() {
    this.lastStatusCheck = 0;
    this.accessToken = null;
    this.tokenExpiresAt = 0;
    this.cachedStatus = "not_configured";
  }

  private async request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
    const token = await this.getAccessToken();
    const resp = await fetch(`${NOONES_API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Noones API error ${resp.status}: ${text}`);
    }

    return resp.json() as Promise<T>;
  }

  async sendChatMessage(tradeHash: string, message: string): Promise<void> {
    await this.request("POST", "/noones/v1/trade/chat/post", {
      trade_id: tradeHash,
      message,
    });
    logger.info({ tradeHash }, "Sent chat message to trade");
  }

  async getChatMessages(tradeHash: string): Promise<NoonesChatMessage[]> {
    const data = await this.request<{ data: { messages: NoonesChatMessage[] } }>(
      "GET",
      `/noones/v1/trade/chat?trade_id=${tradeHash}`
    );
    return data?.data?.messages ?? [];
  }

  async getTradesByStatus(status: "active" | "paid" | "released" | "cancelled"): Promise<NoonesTradeData[]> {
    const data = await this.request<{ data: { trades: NoonesTradeData[] } }>(
      "POST",
      "/noones/v1/trade/list",
      { offer_type: "sell", trade_status: status }
    );
    return data?.data?.trades ?? [];
  }

  async getActiveTrades(): Promise<NoonesTradeData[]> {
    const [active, paid] = await Promise.all([
      this.getTradesByStatus("active"),
      this.getTradesByStatus("paid"),
    ]);
    return [...active, ...paid];
  }
}

export const noonesClient = new NoonesClient();
