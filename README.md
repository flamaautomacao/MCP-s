# MCP-s

Monorepo de servidores MCP (Model Context Protocol) hospedados no Railway e consumidos por agentes do **n8n** (nó MCP Client Tool) via HTTP.

Cada subpasta é um serviço independente, com seu próprio `Dockerfile` e variáveis de ambiente. Cada uma vira **um serviço separado** no Railway, apontando para a mesma branch do repositório, mas com **Root Directory** diferente.

## Serviços

| Pasta | O que é | Auth do upstream |
|---|---|---|
| [`uazapi/`](uazapi) | MCP custom em TypeScript pra [uazapi](https://docs.uazapi.com/) (WhatsApp). Tools: `send_text`, `send_image`, `send_document`, `send_audio`, `send_video`, `send_location`, `send_buttons`, `check_number`, `instance_status`, `uazapi_request` | `UAZAPI_TOKEN`, `UAZAPI_INSTANCE` |
| [`supabase/`](supabase) | Bridge HTTP do [Supabase MCP oficial](https://github.com/supabase-community/supabase-mcp) | `SUPABASE_ACCESS_TOKEN` |
| [`perplexity/`](perplexity) | Bridge HTTP do [server-perplexity-ask](https://github.com/ppl-ai/modelcontextprotocol) | `PERPLEXITY_API_KEY` |

> **Google Docs / Sheets**: usar [Composio](https://mcp.composio.dev) direto no n8n. Composio já entrega URL HTTP autenticada com OAuth resolvido — não vale a pena reimplementar.

## Padrão de auth

Todos os serviços expõem `POST /mcp` (Streamable HTTP) e exigem header:

```
Authorization: Bearer <MCP_AUTH_TOKEN>
```

`MCP_AUTH_TOKEN` é uma string aleatória que você define por serviço. Gere com:

```bash
openssl rand -hex 32
```

Cada serviço também expõe `GET /health` (sem auth) para o healthcheck do Railway.

## Deploy no Railway (manual via dashboard)

Faça **uma vez por serviço**:

1. **New Project → Deploy from GitHub repo** → escolha `flamaautomacao/MCP-s`.
2. Após criar, vá no serviço → **Settings → Source**:
   - **Root Directory**: `uazapi` (ou `supabase`, ou `perplexity`).
3. **Settings → Networking → Generate Domain** — gera a URL pública.
4. **Variables**: copie do `.env.example` da subpasta. No mínimo:
   - `MCP_AUTH_TOKEN` (gere um por serviço)
   - As credenciais específicas de cada upstream
5. **Deploy**. O healthcheck em `/health` confirma que subiu.

Para criar mais um serviço a partir do mesmo repo, repita: **New Service → GitHub Repo** dentro do mesmo projeto Railway, mude o **Root Directory** e as **Variables**.

## Uso no n8n

No nó **MCP Client Tool**:

- **Endpoint**: `https://<dominio-railway>/mcp`
- **Server Transport**: `HTTP Streamable`
- **Headers**: `Authorization: Bearer <MCP_AUTH_TOKEN>`

Cada serviço é um MCP separado — adicione um nó por serviço dentro do agente.

## Desenvolvimento local

Em cada subpasta:

```bash
cp .env.example .env
# preencha
npm install
npm run dev
```
