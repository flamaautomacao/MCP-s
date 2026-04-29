import express, { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const PORT = Number(process.env.PORT ?? 3000);
const MCP_AUTH_TOKEN = required("MCP_AUTH_TOKEN");
const SUPABASE_ACCESS_TOKEN = required("SUPABASE_ACCESS_TOKEN");
const SUPABASE_PROJECT_REF = process.env.SUPABASE_PROJECT_REF;
const SUPABASE_READ_ONLY = (process.env.SUPABASE_READ_ONLY ?? "true").toLowerCase() === "true";

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`[supabase-mcp] Missing required env var: ${name}`);
    process.exit(1);
  }
  return v;
}

async function buildUpstreamClient(): Promise<Client> {
  const args = ["-y", "@supabase/mcp-server-supabase@latest"];
  if (SUPABASE_READ_ONLY) args.push("--read-only");
  if (SUPABASE_PROJECT_REF) args.push("--project-ref", SUPABASE_PROJECT_REF);
  args.push("--access-token", SUPABASE_ACCESS_TOKEN);

  const transport = new StdioClientTransport({
    command: process.platform === "win32" ? "npx.cmd" : "npx",
    args,
    env: { ...process.env, SUPABASE_ACCESS_TOKEN },
  });
  const client = new Client(
    { name: "supabase-bridge", version: "0.1.0" },
    { capabilities: { tools: {}, resources: {}, prompts: {} } }
  );
  await client.connect(transport);
  return client;
}

function buildBridgeServer(upstream: Client): Server {
  const server = new Server(
    { name: "supabase", version: "0.1.0" },
    { capabilities: { tools: {}, resources: {}, prompts: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => upstream.listTools());
  server.setRequestHandler(CallToolRequestSchema, async (req) =>
    upstream.callTool(req.params)
  );
  server.setRequestHandler(ListResourcesRequestSchema, async () =>
    upstream.listResources()
  );
  server.setRequestHandler(ReadResourceRequestSchema, async (req) =>
    upstream.readResource(req.params)
  );
  server.setRequestHandler(ListPromptsRequestSchema, async () => upstream.listPrompts());
  server.setRequestHandler(GetPromptRequestSchema, async (req) =>
    upstream.getPrompt(req.params)
  );

  return server;
}

const upstreamPromise = buildUpstreamClient();
upstreamPromise.catch((err) => {
  console.error("[supabase-mcp] Failed to start upstream:", err);
  process.exit(1);
});

const app = express();
app.use(express.json({ limit: "25mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "supabase" });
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
    console.error("[supabase-mcp] /mcp error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "internal_error" });
    }
  }
});

app.listen(PORT, () => {
  console.log(`[supabase-mcp] listening on :${PORT}`);
});
