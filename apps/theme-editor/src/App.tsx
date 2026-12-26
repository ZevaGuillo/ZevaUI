import { type ProposableThemeId, proposeTheme, type Theme } from "@zevaui/constraints";
import { useState } from "react";
import { Controls } from "./Controls.js";
import { ExportTheme } from "./ExportTheme.js";
import { ImportTheme } from "./ImportTheme.js";
import { Preview } from "./Preview.js";
import { Report } from "./Report.js";
import { TokenFields } from "./TokenFields.js";

export const INITIAL_BRAND = "#2563eb";

type Edits = Readonly<Record<ProposableThemeId, Theme["colors"]>>;
const NO_EDITS: Edits = { light: {}, dark: {}, "high-contrast": {} };

export function App() {
  const [themeId, setThemeId] = useState<ProposableThemeId>("light");
  const [brandColor, setBrandColor] = useState(INITIAL_BRAND);
  // Kept per base theme: a text color picked for light is unreadable on dark.
  const [allEdits, setAllEdits] = useState(NO_EDITS);
  const [importCount, setImportCount] = useState(0);

  const edits = allEdits[themeId];
  const setEdits = (next: Theme["colors"]) => setAllEdits({ ...allEdits, [themeId]: next });

  const proposal = proposeTheme({ id: themeId, brandColor });
  const theme: Theme = { id: themeId, colors: { ...proposal.theme.colors, ...edits } };

  return (
    <main className="editor">
      <header className="editor__header">
        <h1>Theme editor</h1>
        <p>Pick a brand color, see the theme ZevaUI derives from it, and adjust any color.</p>
      </header>
      <div className="editor__panel">
        {/* Keyed, like the colors below, so an import clears half-typed text. */}
        <Controls
          key={`controls-${importCount}`}
          themeId={themeId}
          onThemeChange={setThemeId}
          brandColor={brandColor}
          onBrandChange={setBrandColor}
        />
        <Report
          theme={theme}
          adjustments={proposal.adjustments.filter(({ token }) => !Object.hasOwn(edits, token))}
        />
        {/* Keyed so half-typed text does not follow a switch of base theme or an import. */}
        <TokenFields
          key={`${themeId}-${importCount}`}
          colors={theme.colors}
          edits={edits}
          onEdit={(token, color) => setEdits({ ...edits, [token]: color })}
          onReset={(token) => {
            const { [token]: _, ...rest } = edits;
            setEdits(rest);
          }}
        />
        <ExportTheme theme={theme} />
        <ImportTheme
          brandColor={brandColor}
          onImport={(imported) => {
            setThemeId(imported.themeId);
            setBrandColor(imported.brandColor);
            setAllEdits({ ...allEdits, [imported.themeId]: imported.edits });
            setImportCount(importCount + 1);
          }}
        />
      </div>
      <Preview theme={theme} themeId={themeId} />
    </main>
  );
}
