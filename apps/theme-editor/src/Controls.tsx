import { RadioGroup } from "@zevaui/components";
import type { ProposableThemeId } from "@zevaui/constraints";
import { themeIds } from "@zevaui/tokens";
import { ColorField } from "./ColorField.js";

const THEME_LABELS: Readonly<Record<ProposableThemeId, string>> = {
  light: "Light",
  dark: "Dark",
  "high-contrast": "High contrast",
};

type ControlsProps = {
  readonly themeId: ProposableThemeId;
  readonly onThemeChange: (id: ProposableThemeId) => void;
  readonly brandColor: string;
  readonly onBrandChange: (color: string) => void;
};

export function Controls({ themeId, onThemeChange, brandColor, onBrandChange }: ControlsProps) {
  return (
    <section className="controls" aria-label="Controls">
      <ColorField
        label="Brand color"
        description="Hex or oklch(L C H)"
        value={brandColor}
        onChange={onBrandChange}
      />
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
