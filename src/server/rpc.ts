interface JsonRpcResponse<T> {
  result?: T;
  error?: {
    code: number;
    message: string;
  };
}

export class AlchemyRpc {
  private readonly endpoint: string;

  constructor(networkSlug: string, apiKey: string) {
    this.endpoint = `https://${networkSlug}.g.alchemy.com/v2/${encodeURIComponent(apiKey)}`;
  }

  async call<T>(method: string, params: unknown[] = []): Promise<T> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      throw new Error(`Alchemy returned HTTP ${response.status} for ${method}.`);
    }

    const payload = await response.json() as JsonRpcResponse<T>;
    if (payload.error) {
      throw new Error(`Alchemy RPC error ${payload.error.code} for ${method}: ${payload.error.message}`);
    }
    if (!("result" in payload)) {
      throw new Error(`Alchemy returned no result for ${method}.`);
    }
    return payload.result as T;
  }
}
