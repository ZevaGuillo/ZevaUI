import { Alert, Button } from "@zevaui/components";
import { type Theme, validateTheme } from "@zevaui/constraints";
import { useState } from "react";
import { exportTheme } from "./theme-json.js";

export function ExportTheme({ theme }: { readonly theme: Theme }) {
  // Holds the JSON it speaks about, so the message goes away once the theme changes.
  const [copy, setCopy] = useState<{ readonly json: string; readonly done: boolean }>();
  const { pass } = validateTheme(theme);
  const json = exportTheme(theme);

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopy({ json, done: true });
    } catch {
      setCopy({ json, done: false });
    }
  };

  return (
    <section className="transfer" aria-label="Export">
      <h2>Export</h2>
      <div className="transfer__actions">
        <Button size="sm" isDisabled={!pass} onPress={copyJson}>
          Copy JSON
        </Button>
        <Button
          size="sm"
          visual="subtle"
          isDisabled={!pass}
          onPress={() => download(json, `zevaui-theme-${theme.id}.json`)}
        >
          Download JSON
        </Button>
      </div>
      {!pass && <p>Export is off until the theme passes the contrast contract.</p>}
      {pass && copy?.json === json && (
        <Alert tone={copy.done ? "success" : "warning"}>
          {copy.done ? "Copied." : "Could not copy. Download the file instead."}
        </Alert>
      )}
    </section>
  );
}

function download(json: string, name: string) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
