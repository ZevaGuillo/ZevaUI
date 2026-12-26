import { Input, RadioGroup } from "@zevaui/components";
import type { ProposableThemeId } from "@zevaui/constraints";
import { themeIds } from "@zevaui/tokens";

const THEME_LABELS: Readonly<Record<ProposableThemeId, string>> = {
  light: "Light",
  dark: "Dark",
  "high-contrast": "High contrast",
};

const HEX_6 = /^#[0-9a-f]{6}$/i;

type ControlsProps = {
  readonly themeId: ProposableThemeId;
  readonly onThemeChange: (id: ProposableThemeId) => void;
  readonly draft: string;
  readonly brandColor: string;
  readonly onDraftChange: (draft: string) => void;
};

export function Controls({
  themeId,
  onThemeChange,
  draft,
  brandColor,
  onDraftChange,
}: ControlsProps) {
  return (
    <section className="controls" aria-label="Controls">
      <div className="controls__brand">
        <Input
          label="Brand color"
          description="Hex or oklch(L C H)"
          errorMessage="Use a hex color, like #2563eb, or oklch(L C H)."
          value={draft}
          isInvalid={draft !== brandColor}
          onChange={onDraftChange}
        />
        {/* The swatch paints the real color. The native picker on top only speaks
            6-digit hex, so by itself it would show black for an oklch brand. */}
        <span className="swatch" style={{ backgroundColor: brandColor }}>
          <input
            type="color"
            aria-label="Pick a brand color"
            value={HEX_6.test(brandColor) ? brandColor : "#000000"}
            onChange={(event) => onDraftChange(event.target.value)}
          />
        </span>
      </div>
      <RadioGroup
        label="Base theme"
        options={themeIds.map((id) => ({ value: id, label: THEME_LABELS[id] }))}
        value={themeId}
        onChange={(value) => {
          const next = themeIds.find((id) => id === value);
          if (next !== undefined) onThemeChange(next);
        }}
      />
    </section>
  );
}
