# Perplexity MCP

HTTP bridge in front of [server-perplexity-ask](https://github.com/ppl-ai/modelcontextprotocol). Exposes the upstream stdio MCP over HTTP with Bearer auth so n8n can call it.

## Environment variables

| Var | Required | Description |
|---|---|---|
| `MCP_AUTH_TOKEN` | yes | Bearer token n8n sends |
| `PERPLEXITY_API_KEY` | yes | Perplexity API key from https://www.perplexity.ai/settings/api |
| `PORT` | no | injected by Railway |

## Deploy on Railway

1. Railway → **New Project → Deploy from GitHub repo** → `flamaautomacao/MCP-s`.
2. **Service Settings → Source → Root Directory** = `perplexity`.
3. **Variables**: set `MCP_AUTH_TOKEN`, `PERPLEXITY_API_KEY`.
4. **Networking → Generate Domain**.

## Use in n8n

- **Endpoint**: `https://<seu-dominio>.up.railway.app/mcp`
- **Server Transport**: `HTTP Streamable`
- **Headers**: `Authorization: Bearer <MCP_AUTH_TOKEN>`

The `perplexity_ask` tool is forwarded automatically.
