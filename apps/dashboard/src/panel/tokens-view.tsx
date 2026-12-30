// The tokens each app references, and which of them this design system no longer
// has. Same layout and same three provenance states as deprecated-view.tsx,
// which explains both; a server component for the reason given there.
import { Card } from "@zevaui/components";

export type TokensEntry = {
  readonly repository: string;
  readonly app: string;
  readonly dsVersion: string;
  /** `null` = the report did not say; `[]` = it looked and found none. */
  readonly tokens: readonly string[] | null;
  readonly missing: readonly string[] | null;
};

export type TokensViewProps = { readonly entries: readonly TokensEntry[] };

function NameList({ names }: { readonly names: readonly string[] }) {
  return (
    <ul className="debt__names">
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}

function MissingField({ value }: { readonly value: TokensEntry["missing"] }) {
  if (value === null) return <span data-missing="unknown">cannot be checked</span>;
  if (value.length === 0) return <span data-missing="none">none</span>;
  return (
    <div data-missing="known">
      <NameList names={value} />
    </div>
  );
}

// Folded, because an app can reference hundreds and the missing ones are what
// the screen is for. `<details>` needs no script and changes nothing.
function ReferencedField({ value }: { readonly value: TokensEntry["tokens"] }) {
  if (value === null) {
    return <span data-provenance="unknown">unknown &middot; not reported</span>;
  }
  if (value.length === 0) {
    return <span data-provenance="known-none">none referenced &middot; measured zero</span>;
  }
  return (
    <details data-provenance="known">
      <summary>{`${value.length} ${value.length === 1 ? "token" : "tokens"}`}</summary>
      <NameList names={value} />
    </details>
  );
}

export function TokensView({ entries }: TokensViewProps) {
  if (entries.length === 0) {
    return <p>No reports yet.</p>;
  }
  return (
    <div className="group-stack">
      {entries.map((entry) => (
        <Card key={`${entry.repository}:${entry.app}`} surface="outlined">
          <Card.Header>
            <h2 className="group-title">
              {entry.repository} / {entry.app}
            </h2>
          </Card.Header>
          <Card.Body>
            <div className="debt__columns">
              <div className="debt__source">
                <p className="debt__source-label">Not in the current design system</p>
                <MissingField value={entry.missing} />
              </div>
              <div className="debt__source">
                <p className="debt__source-label">Referenced</p>
                <ReferencedField value={entry.tokens} />
              </div>
            </div>
            {entry.missing !== null && entry.missing.length > 0 ? (
              <p className="debt__verdict" data-verdict="diverges">
                {`This app reports version ${entry.dsVersion}. The current one does not have the missing names.`}
              </p>
            ) : null}
          </Card.Body>
        </Card>
      ))}
    </div>
  );
}
