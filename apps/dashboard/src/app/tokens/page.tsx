import manifest from "@zevaui/tokens/tokens.manifest.json";
import { getDb } from "../../db/client";
import { allLatestReportsQuery } from "../../db/queries";
import { missingTokens, tokenNamesFromManifest } from "../../panel/tokens-logic";
import { type TokensEntry, TokensView } from "../../panel/tokens-view";
import { serializeReport } from "../../reports/serialize";

// Rendered per request so the build never needs the database; see
// deprecated/page.tsx for the full reason.
export const dynamic = "force-dynamic";

export default async function TokensPage() {
  const rows = await allLatestReportsQuery(getDb());
  const known = tokenNamesFromManifest(manifest);
  const entries: TokensEntry[] = rows.map(serializeReport).map((report) => ({
    repository: report.repository,
    app: report.app,
    dsVersion: report.dsVersion,
    tokens: report.tokens,
    missing: missingTokens(report.tokens, known),
  }));
  return (
    <>
      <header className="stack">
        <h1 className="screen__heading">Tokens in use</h1>
        <p className="screen__lede">
          The design tokens each app references in its own styles, compared with the ones the design
          system has today. A missing name is a rename, a removal, a typo, or a variable the app
          declares itself. An app on an older version may still work, and will break when it
          upgrades.
        </p>
      </header>
      <TokensView entries={entries} />
    </>
  );
}
