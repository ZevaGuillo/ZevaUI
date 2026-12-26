import { Alert } from "@zevaui/components";
import {
  type Adjustment,
  type Theme,
  uncoveredPairWarnings,
  validateTheme,
} from "@zevaui/constraints";

type ReportProps = { readonly theme: Theme; readonly adjustments: readonly Adjustment[] };

export function Report({ theme, adjustments }: ReportProps) {
  const { pass, violations } = validateTheme(theme);
  const warnings = uncoveredPairWarnings(theme);

  return (
    <section className="report" aria-label="Report">
      {!pass && (
        <>
          <Alert tone="danger">This theme fails the contrast contract.</Alert>
          <ul>
            {violations.map(({ message }) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </>
      )}
      {pass && warnings.length === 0 && (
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
