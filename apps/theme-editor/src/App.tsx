import { type ProposableThemeId, proposeTheme, type ThemeProposal } from "@zevaui/constraints";
import { useState } from "react";
import { Controls } from "./Controls.js";
import { Preview } from "./Preview.js";
import { Report } from "./Report.js";

export const INITIAL_BRAND = "#2563eb";

export function App() {
  const [themeId, setThemeId] = useState<ProposableThemeId>("light");
  // The draft is what the field shows; the brand is the last draft that parsed.
  // Splitting them keeps the preview alive while a color is half typed.
  const [draft, setDraft] = useState(INITIAL_BRAND);
  const [brandColor, setBrandColor] = useState(INITIAL_BRAND);

  const changeDraft = (next: string) => {
    setDraft(next);
    if (tryPropose(themeId, next) !== undefined) setBrandColor(next);
  };

  const proposal = proposeTheme({ id: themeId, brandColor });

  return (
    <main className="editor">
      <header className="editor__header">
        <h1>Theme editor</h1>
        <p>Pick a brand color and see the theme ZevaUI derives from it.</p>
      </header>
      <div className="editor__panel">
        <Controls
          themeId={themeId}
          onThemeChange={setThemeId}
          draft={draft}
          brandColor={brandColor}
          onDraftChange={changeDraft}
        />
        <Report proposal={proposal} />
      </div>
      <Preview theme={proposal.theme} themeId={themeId} />
    </main>
  );
}

// proposeTheme owns which notations are readable; asking it is what keeps a
// second color parser out of this app.
function tryPropose(id: ProposableThemeId, brandColor: string): ThemeProposal | undefined {
  try {
    return proposeTheme({ id, brandColor });
  } catch {
    return undefined;
  }
}
