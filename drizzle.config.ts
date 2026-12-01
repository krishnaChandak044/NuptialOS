import { defineConfig } from "drizzle-kit";

const isTurso = Boolean(process.env.DATABASE_AUTH_TOKEN);

export default defineConfig(
  isTurso
    ? {
        schema: "./src/db/schema.ts",
        out: "./drizzle",
        dialect: "turso",
        dbCredentials: {
          url: process.env.DATABASE_URL || "",
          authToken: process.env.DATABASE_AUTH_TOKEN,
        },
      }
    : {
        schema: "./src/db/schema.ts",
        out: "./drizzle",
        dialect: "sqlite",
        dbCredentials: {
          url: process.env.DATABASE_URL || "file:./nuptialos.db",
        },
      }
);
