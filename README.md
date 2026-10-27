# Dimes

Monthly fantasy basketball with a falling-price draft. Rules: [RULEBOOK.md](RULEBOOK.md). Build plan: [PLAN.md](PLAN.md).

## Local development

Needs Node 22+, Docker (for local Supabase) and [uv](https://docs.astral.sh/uv/) (for the stats ingest).

```bash
npm install
npm run db:start        # local Supabase in Docker; prints URLs and keys
cp .env.example .env.local   # fill in the publishable key from `npx supabase status`
npm run db:migrate      # apply supabase/migrations
npm run dev             # http://localhost:3000
```

Sign-in emails go to the local mail viewer at http://127.0.0.1:54324 (Mailpit).
Supabase Studio is at http://127.0.0.1:54323.

### Database changes

1. Edit `lib/db/schema.ts`.
2. `npm run db:generate -- --name <change>` writes a SQL migration to `supabase/migrations/`.
3. `npm run db:migrate` applies it locally.

### Stats ingest

```bash
cd ingest && uv run --python 3.12 spike.py --date 2026-10-24
```
