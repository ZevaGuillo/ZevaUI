import { Alert } from "@zevaui/components";
import type { ThemeProposal } from "@zevaui/constraints";

export function Report({ proposal }: { readonly proposal: ThemeProposal }) {
  const { validation, warnings, adjustments } = proposal;

  return (
    <section className="report" aria-label="Report">
      {!validation.pass && <Alert tone="danger">This theme fails the contrast contract.</Alert>}
      {validation.pass && warnings.length === 0 && (
        <Alert tone="success">Every checked color pair is readable.</Alert>
      )}
      {warnings.length > 0 && (
        <>
          <h2>Warnings</h2>
          <ul>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </>
      )}
      {adjustments.length > 0 && (
        <>
          <h2>Adjusted colors</h2>
          <ul>
            {adjustments.map(({ token, from, to, reason }) => (
              <li key={token}>
                <strong>{token}</strong>
                <span>
                  {from} → {to}
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
