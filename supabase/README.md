# Supabase MCP

HTTP bridge in front of the official [Supabase MCP server](https://github.com/supabase-community/supabase-mcp). The upstream package speaks stdio; this service exposes it over HTTP with Bearer auth so n8n can call it.

## Environment variables

See [.env.example](.env.example).

| Var | Required | Description |
|---|---|---|
| `MCP_AUTH_TOKEN` | yes | Bearer token n8n sends |
| `SUPABASE_ACCESS_TOKEN` | yes | Personal Access Token from Supabase dashboard |
| `SUPABASE_PROJECT_REF` | recommended | Scope to a single project |
| `SUPABASE_READ_ONLY` | no | Default `true`. Set to `false` only if the agent needs writes |
| `PORT` | no | injected by Railway |

> **Security**: leave `SUPABASE_READ_ONLY=true` unless you really need an agent writing to your database. A read-only token plus project scoping is the safe default.

## Deploy on Railway

1. Railway → **New Project → Deploy from GitHub repo** → `flamaautomacao/MCP-s`.
2. **Service Settings → Source → Root Directory** = `supabase`.
3. **Variables**: set `MCP_AUTH_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`.
4. **Networking → Generate Domain**.

## Use in n8n

- **Endpoint**: `https://<seu-dominio>.up.railway.app/mcp`
- **Server Transport**: `HTTP Streamable`
- **Headers**: `Authorization: Bearer <MCP_AUTH_TOKEN>`

The tools from `@supabase/mcp-server-supabase` (list_projects, list_tables, execute_sql, apply_migration, etc.) are forwarded automatically.
