import express, { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { fetch } from "undici";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const PORT = Number(process.env.PORT ?? 3000);
const MCP_AUTH_TOKEN = required("MCP_AUTH_TOKEN");
const UAZAPI_BASE_URL = (process.env.UAZAPI_BASE_URL ?? "https://api.uazapi.com").replace(/\/+$/, "");
const UAZAPI_TOKEN = required("UAZAPI_TOKEN");
const UAZAPI_INSTANCE = required("UAZAPI_INSTANCE");

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`[uazapi-mcp] Missing required env var: ${name}`);
    process.exit(1);
  }
  return v;
}

async function uazapi<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown; query?: Record<string, string | number | undefined> } = {}
): Promise<T> {
  const url = new URL(UAZAPI_BASE_URL + path);
  for (const [k, v] of Object.entries(init.query ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    method: init.method ?? "POST",
    headers: {
      Authorization: `Bearer ${UAZAPI_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`uazapi ${res.status}: ${text.slice(0, 500)}`);
  }
  return json as T;
}

function buildServer(): McpServer {
  const server = new McpServer({ name: "uazapi", version: "0.1.0" });

  server.tool(
    "send_text",
    "Send a WhatsApp text message via uazapi.",
    {
      number: z.string().describe("Recipient phone number with country code, e.g. 5511999999999"),
      message: z.string().describe("Message body"),
    },
    async ({ number, message }) => {
      const data = await uazapi("/v1/messages/text", {
        body: { instance: UAZAPI_INSTANCE, number, message },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "send_image",
    "Send a WhatsApp image. Provide a public URL or a base64 string in `image`.",
    {
      number: z.string().describe("Recipient phone number with country code"),
      image: z.string().describe("Image URL or base64 data"),
      caption: z.string().optional(),
    },
    async ({ number, image, caption }) => {
      const data = await uazapi("/v1/messages/image", {
        body: { instance: UAZAPI_INSTANCE, number, image, caption },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "send_document",
    "Send a document (PDF, etc.).",
    {
      number: z.string(),
      document: z.string().describe("Document URL or base64"),
      filename: z.string().optional(),
      caption: z.string().optional(),
    },
    async ({ number, document, filename, caption }) => {
      const data = await uazapi("/v1/messages/document", {
        body: { instance: UAZAPI_INSTANCE, number, document, filename, caption },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "send_audio",
    "Send an audio (voice note).",
    {
      number: z.string(),
      audio: z.string().describe("Audio URL or base64"),
    },
    async ({ number, audio }) => {
      const data = await uazapi("/v1/messages/audio", {
        body: { instance: UAZAPI_INSTANCE, number, audio },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "send_video",
    "Send a video.",
    {
      number: z.string(),
      video: z.string().describe("Video URL or base64"),
      caption: z.string().optional(),
    },
    async ({ number, video, caption }) => {
      const data = await uazapi("/v1/messages/video", {
        body: { instance: UAZAPI_INSTANCE, number, video, caption },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "send_location",
    "Send a location (lat/lng).",
    {
      number: z.string(),
      latitude: z.number(),
      longitude: z.number(),
      name: z.string().optional(),
    },
    async ({ number, latitude, longitude, name }) => {
      const data = await uazapi("/v1/messages/location", {
        body: { instance: UAZAPI_INSTANCE, number, latitude, longitude, name },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "send_buttons",
    "Send a quick-reply buttons message.",
    {
      number: z.string(),
      message: z.string(),
      buttons: z
        .array(z.object({ id: z.string(), text: z.string() }))
        .min(1)
        .max(3),
    },
    async ({ number, message, buttons }) => {
      const data = await uazapi("/v1/messages/buttons", {
        body: { instance: UAZAPI_INSTANCE, number, message, buttons },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "check_number",
    "Check whether a phone number exists on WhatsApp.",
    { number: z.string() },
    async ({ number }) => {
      const data = await uazapi("/v1/contacts/check", {
        body: { instance: UAZAPI_INSTANCE, number },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "instance_status",
    "Get the connection status of the WhatsApp instance.",
    {},
    async () => {
      const data = await uazapi("/v1/instance/status", {
        method: "GET",
        query: { instance: UAZAPI_INSTANCE },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "uazapi_request",
    "Escape hatch: call any uazapi endpoint. Use only when no specific tool covers it.",
    {
      path: z.string().describe("Path starting with /, e.g. /v1/messages/list"),
      method: z.enum(["GET", "POST", "PUT", "DELETE", "PATCH"]).default("POST"),
      body: z.record(z.any()).optional(),
      query: z.record(z.string()).optional(),
    },
    async ({ path, method, body, query }) => {
      const merged = body ? { instance: UAZAPI_INSTANCE, ...body } : undefined;
      const data = await uazapi(path, { method, body: merged, query });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  return server;
}

const app = express();
app.use(express.json({ limit: "25mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "uazapi" });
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
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
  });
  res.on("close", () => transport.close());
  const server = buildServer();
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.listen(PORT, () => {
  console.log(`[uazapi-mcp] listening on :${PORT}`);
});
