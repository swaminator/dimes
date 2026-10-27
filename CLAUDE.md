@AGENTS.md

# Dimes

A monthly fantasy basketball game. [RULEBOOK.md](RULEBOOK.md) is the source of truth for game rules; [PLAN.md](PLAN.md) is the build plan.

- `app/`, `lib/`, `components/`: Next.js app (npm)
- `supabase/`: local Supabase config and migrations (`npx supabase start`)
- `ingest/`: Python NBA.com stats ingest (`uv`)
