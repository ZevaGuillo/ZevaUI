import type { Theme } from "@zevaui/constraints";
import { ColorField } from "./ColorField.js";

const GROUPS: readonly { readonly title: string; readonly prefix: RegExp }[] = [
  { title: "Text", prefix: /^color-text-/ },
  { title: "Background", prefix: /^color-bg-/ },
  { title: "Border", prefix: /^color-border-/ },
  { title: "Accent", prefix: /^color-(accent|focus)-/ },
  { title: "Status", prefix: /^color-(danger|success|warning)-/ },
];

type TokenFieldsProps = {
  readonly colors: Theme["colors"];
  readonly edits: Theme["colors"];
  readonly onEdit: (token: string, color: string) => void;
  readonly onReset: (token: string) => void;
};

export function TokenFields({ colors, edits, onEdit, onReset }: TokenFieldsProps) {
  return (
    <section className="tokens" aria-label="Colors">
      <h2>Colors</h2>
      {GROUPS.map(({ title, prefix }) => (
        <details key={title}>
          <summary>{title}</summary>
          {Object.entries(colors)
            .filter(([token]) => prefix.test(token))
            .map(([token, color]) => (
              <ColorField
                key={token}
                label={token}
                value={color}
                onChange={(next) => onEdit(token, next)}
                onReset={Object.hasOwn(edits, token) ? () => onReset(token) : undefined}
              />
            ))}
        </details>
      ))}
    </section>
  );
}
