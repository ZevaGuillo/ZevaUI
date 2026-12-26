import { Alert, Button, Textarea } from "@zevaui/components";
import { useState } from "react";
import { type ImportedTheme, importTheme } from "./theme-json.js";

type ImportThemeProps = {
  readonly brandColor: string;
  readonly onImport: (imported: ImportedTheme) => void;
};

type Outcome = { readonly error: string } | Pick<ImportedTheme, "missing" | "ignored"> | undefined;

export function ImportTheme({ brandColor, onImport }: ImportThemeProps) {
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<Outcome>();
  const error = outcome !== undefined && "error" in outcome ? outcome.error : undefined;

  const load = () => {
    try {
      const imported = importTheme(text, brandColor);
      onImport(imported);
      setOutcome(imported);
      setText("");
    } catch (cause) {
      setOutcome({ error: (cause as Error).message });
    }
  };

  return (
    <section className="transfer" aria-label="Import">
      <h2>Import</h2>
      <Textarea
        label="Theme JSON"
        description="Paste an exported theme, or the output of the propose_theme tool. It replaces your edits to that base theme."
        rows={4}
        value={text}
        isInvalid={error !== undefined}
        {...(error !== undefined && { errorMessage: error })}
        onChange={(next) => {
          setText(next);
          setOutcome(undefined);
        }}
      />
      <div className="transfer__actions">
        <Button size="sm" visual="subtle" isDisabled={text.trim() === ""} onPress={load}>
          Import
        </Button>
      </div>
      {outcome !== undefined && !("error" in outcome) && (
        <>
          <Alert tone="success">Theme imported.</Alert>
          {outcome.missing.length > 0 && (
            <p>Missing, derived from the brand color: {outcome.missing.join(", ")}.</p>
          )}
          {outcome.ignored.length > 0 && (
            <p>Not a ZevaUI color, ignored: {outcome.ignored.join(", ")}.</p>
          )}
        </>
      )}
    </section>
  );
}
