import { logger } from "./logger";

const NOONES_API_BASE = "https://api.noones.com";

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

class NoonesClient {
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  private get clientId(): string | undefined {
    return process.env.NOONES_CLIENT_ID;
  }

  private get clientSecret(): string | undefined {
    return process.env.NOONES_CLIENT_SECRET;
  }

  get isConfigured(): boolean {
    return !!(this.clientId && this.clientSecret);
  }

  async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.accessToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error("NOONES_CLIENT_ID and NOONES_CLIENT_SECRET must be set");
    }

    const resp = await fetch("https://auth.noones.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Failed to get Noones access token: ${resp.status} ${text}`);
    }

    const data = await resp.json() as { access_token: string; expires_in: number };
    this.accessToken = data.access_token;
    this.tokenExpiresAt = Date.now() + data.expires_in * 1000;
    logger.info("Noones access token refreshed");
    return this.accessToken;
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

  async getActiveTrades(): Promise<unknown[]> {
    const data = await this.request<{ data: { trades: unknown[] } }>(
      "POST",
      "/noones/v1/trade/list",
      { type: "sell", status: "active" }
    );
    return data?.data?.trades ?? [];
  }
}

export const noonesClient = new NoonesClient();
