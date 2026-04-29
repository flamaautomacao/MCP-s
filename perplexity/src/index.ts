import express, { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const PORT = Number(process.env.PORT ?? 3000);
const MCP_AUTH_TOKEN = required("MCP_AUTH_TOKEN");
const PERPLEXITY_API_KEY = required("PERPLEXITY_API_KEY");

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`[perplexity-mcp] Missing required env var: ${name}`);
    process.exit(1);
  }
  return v;
}

async function buildUpstreamClient(): Promise<Client> {
  const transport = new StdioClientTransport({
    command: process.platform === "win32" ? "npx.cmd" : "npx",
    args: ["-y", "server-perplexity-ask"],
    env: { ...process.env, PERPLEXITY_API_KEY },
  });
  const client = new Client(
    { name: "perplexity-bridge", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );
  await client.connect(transport);
  return client;
}

function buildBridgeServer(upstream: Client): Server {
  const server = new Server(
    { name: "perplexity", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => upstream.listTools());
  server.setRequestHandler(CallToolRequestSchema, async (req) =>
    upstream.callTool(req.params)
  );

  return server;
}

const upstreamPromise = buildUpstreamClient();
upstreamPromise.catch((err) => {
  console.error("[perplexity-mcp] Failed to start upstream:", err);
  process.exit(1);
});

const app = express();
app.use(express.json({ limit: "25mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "perplexity" });
});

function checkAuth(req: Request, res: Response): boolean {
  const header = req.header("authorization") ?? "";
  if (header !== `Bearer ${MCP_AUTH_TOKEN}`) {
    res.status(401).json({ error: "unauthorized" });
    return false;
  }
  return true;
}

app.post("/mcp", async (req, res) => {
  if (!checkAuth(req, res)) return;
  try {
    const upstream = await upstreamPromise;
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
    });
    res.on("close", () => transport.close());
    const server = buildBridgeServer(upstream);
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("[perplexity-mcp] /mcp error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "internal_error" });
    }
  }
});

app.listen(PORT, () => {
  console.log(`[perplexity-mcp] listening on :${PORT}`);
});
