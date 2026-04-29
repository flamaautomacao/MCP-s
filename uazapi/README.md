# uazapi MCP

HTTP MCP server wrapping the [uazapi](https://docs.uazapi.com/) WhatsApp API. Designed to be deployed as a Railway service and consumed by the n8n MCP Client Tool node.

## Tools

- `send_text` — text message
- `send_image` — image with optional caption
- `send_document` — PDF/file
- `send_audio` — voice/audio
- `send_video` — video with caption
- `send_location` — location
- `send_buttons` — quick-reply buttons (max 3)
- `check_number` — verify number on WhatsApp
- `instance_status` — connection status of the WhatsApp instance
- `uazapi_request` — generic escape hatch for any uazapi endpoint

> Endpoint paths follow `/v1/messages/*`, `/v1/contacts/*`, `/v1/instance/*`. Adjust [src/index.ts](src/index.ts) if your uazapi plan exposes a different path layout.

## Environment variables

See [.env.example](.env.example).

| Var | Required | Description |
|---|---|---|
| `MCP_AUTH_TOKEN` | yes | Bearer token clients (n8n) must send |
| `UAZAPI_TOKEN` | yes | uazapi API token from the uazapi dashboard |
| `UAZAPI_INSTANCE` | yes | uazapi instance ID |
| `UAZAPI_BASE_URL` | no | defaults to `https://api.uazapi.com` |
| `PORT` | no | injected by Railway |

## Deploy on Railway

1. Railway → **New Project → Deploy from GitHub repo** → pick `flamaautomacao/MCP-s`.
2. **Service Settings → Source → Root Directory** = `uazapi`.
3. **Variables** tab: set `MCP_AUTH_TOKEN`, `UAZAPI_TOKEN`, `UAZAPI_INSTANCE`.
4. **Networking → Generate Domain**. The URL is what n8n will call.

## Use in n8n

In the **MCP Client Tool** node:

- **Endpoint**: `https://<seu-dominio>.up.railway.app/mcp`
- **Server Transport**: `HTTP Streamable`
- **Headers**: `Authorization: Bearer <MCP_AUTH_TOKEN>`

## Local dev

```bash
cp .env.example .env
# fill values
npm install
npm run dev
```

Health check: `GET http://localhost:3000/health`.
