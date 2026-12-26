// D3: append-only submissions + a report_latest view (never destructive
// upsert). deprecated_components and tokens: NULL = unknown, {} = known-none.
// View DDL is in drizzle/*.sql (D2, plain SQL); columns are declared once
// here and shared with the view, so both are typed identically.
import {
  bigint,
  bigserial,
  index,
  jsonb,
  pgTable,
  pgView,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const reportColumns = {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  repositoryId: bigint("repository_id", { mode: "number" }).notNull(),
  repository: text("repository").notNull(),
  appLabel: text("app_label").notNull(),
  dsVersion: text("ds_version").notNull(),
  dsVersionSource: text("ds_version_source").notNull(),
  components: text("components").array().notNull(),
  deprecatedComponents: text("deprecated_components").array(),
  schemaVersion: smallint("schema_version").notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  tokens: text("tokens").array(),
};

export const submissions = pgTable(
  "submissions",
  { ...reportColumns, payload: jsonb("payload").notNull() },
  (table) => [
    index("submissions_repo_app_generated_idx").on(
      table.repositoryId,
      table.appLabel,
      table.generatedAt,
    ),
  ],
);

export const reportLatest = pgView("report_latest", reportColumns).existing();

export type NewSubmission = typeof submissions.$inferInsert;

// D1: OIDC `jti` replay guard, one row per seen token, pruned by expiresAt.
export const oidcJti = pgTable("oidc_jti", {
  jti: text("jti").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
