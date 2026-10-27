import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local (e.g. CI): rely on the environment.
}

// Drizzle generates the SQL; the Supabase CLI applies it (`npx supabase migration up`).
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./supabase/migrations",
  migrations: { prefix: "supabase" },
  schemaFilter: ["public"],
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
