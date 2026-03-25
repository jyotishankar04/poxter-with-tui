# Poxter

Self-hosted Twitter/X automation tool with AI-powered content generation.

## Quick Start

```bash
# Clone and setup
git clone https://github.com/yourname/poxter.git
cd poxter

# Copy env template
cp .env.example .env
# Edit .env with your API keys

# Install dependencies
pnpm install

# Generate Prisma client
pnpm db:push

# Start the interactive TUI
pnpm tui
```

### Docker (one command)

```bash
cp .env.example .env
# Edit .env with your API keys
docker compose run --rm poxter
```

## Features

- **Interactive Chat TUI** — Chat naturally with the AI to draft, research, and post tweets
- **AI-Powered Generation** — Uses LangChain/LangGraph supporting OpenAI, Anthropic, Ollama
- **Smart Research** — Web search + X/Twitter trends + recent tweets fed into AI for context-aware content
- **Scheduling** — Cron-style scheduler to post at specific times
- **Analytics** — Track engagement metrics for posted tweets
- **Slash Commands** — `/post`, `/generate`, `/sync`, `/schedule`, `/analytics`, `/config`, `/help`
- **Docker Ready** — Single container with SQLite persistence via volumes

## Slash Commands

| Command | Description |
|---------|-------------|
| `/post [text/topic]` | Generate and post a tweet |
| `/generate [topic]` | Preview a tweet without posting |
| `/sync` | Run web + X research on your interests |
| `/schedule` | List scheduled posts |
| `/analytics` | Show engagement stats |
| `/config` | Show current configuration |
| `/model [name]` | Switch AI model |
| `/clear` | Clear chat history |
| `/help` | Show all commands |

## Configuration

All configuration is via `.env`:

```env
AI_PROVIDER=openai          # openai | anthropic | ollama
OPENAI_API_KEY=sk-...
X_BEARER_TOKEN=...
TAVILY_API_KEY=tvly-...
INTERESTS=backend,ai,startups
DEFAULT_TONE=professional
DRY_RUN=false
```

## Architecture

```
packages/
  core/       - Config, types, logging
  db/         - Prisma + SQLite persistence
  twitter/    - X API v2 client
  ai/         - LangChain/LangGraph AI engine
  research/   - Web search + X research
  scheduler/  - Cron job processor
  api/        - Express REST API
  tui/        - Interactive ink chat interface
```

## X / Twitter Compliance

- Posts only original or AI-assisted content to YOUR authenticated account
- Respects X API rate limits per endpoint
- No auto-DMs, no auto-follows, no mass-mentions
- No spam, no impersonation, no misleading content
- Default dry-run mode — must explicitly disable to post

## Privacy & Security

- Self-hosted only — runs on your machine or server
- SQLite database stored locally (or in Docker volume)
- `.env` never committed (in `.gitignore`)
- No external data transmission except configured APIs (X, OpenAI, Tavily)

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/schedule` | List schedule |
| POST | `/api/schedule` | Add schedule item |
| DELETE | `/api/schedule/:id` | Remove schedule item |
| POST | `/api/post` | Post tweet now |
| POST | `/api/post/generate` | Generate tweet preview |
| GET | `/api/analytics` | Get analytics |
| POST | `/api/analytics/refresh` | Refresh tweet metrics |

## License

MIT
