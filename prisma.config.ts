import { defineConfig } from "prisma/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) loadEnvFile(".env");
// Client generation does not connect to PostgreSQL; a placeholder keeps clean installs reproducible.
if (process.argv.includes("generate"))
  process.env.DATABASE_URL ??= "postgresql://localhost:5432/nova_stream";
// The configured JS engine needs neither native binary. Prisma CLI still probes for them on clean installs.
const unusedEngine = process.platform === "win32" ? "NUL" : "/dev/null";
process.env.PRISMA_QUERY_ENGINE_LIBRARY ??= unusedEngine;
process.env.PRISMA_SCHEMA_ENGINE_BINARY ??= unusedEngine;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Prisma 6.19's JS engine avoids downloading native binaries for migrations.
  engine: "js",
  experimental: { adapter: true },
  adapter: async () =>
    new PrismaPg({
      connectionString:
        process.env.DATABASE_URL ??
        "postgresql://nova:nova_dev_password@localhost:5432/nova_stream?schema=public",
    }),
});
