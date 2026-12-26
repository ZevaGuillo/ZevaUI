import { Button, Input } from "@zevaui/components";
import { toHex } from "@zevaui/constraints";
import { useState } from "react";

type ColorFieldProps = {
  readonly label: string;
  readonly description?: string;
  readonly value: string;
  readonly onChange: (color: string) => void;
  /** Present only when there is an edit to undo. */
  readonly onReset?: (() => void) | undefined;
};

/**
 * Only readable colors leave this field. Half-typed text stays here, so the
 * theme, the preview and the report never hold a value they cannot use.
 */
export function ColorField({ label, description, value, onChange, onReset }: ColorFieldProps) {
  const [unreadable, setUnreadable] = useState<string>();

  const change = (text: string) => {
    if (toHex(text) === undefined) return setUnreadable(text);
    setUnreadable(undefined);
    onChange(text);
  };

  return (
    <div className="color-field">
      <Input
        label={label}
        {...(description !== undefined && { description })}
        errorMessage="Use a hex color, like #2563eb, or oklch(L C H)."
        value={unreadable ?? value}
        isInvalid={unreadable !== undefined}
        onChange={change}
      />
      {/* The native picker only speaks six-digit hex, so it sits invisible over a
          swatch that paints the color as written. */}
      <span className="swatch" style={{ backgroundColor: value }}>
        <input
          type="color"
          aria-label={`Pick ${label}`}
          value={toHex(value)}
          onChange={(event) => change(event.target.value)}
        />
      </span>
      {(onReset !== undefined || unreadable !== undefined) && (
        <div className="color-field__reset">
          <Button
            visual="subtle"
            size="sm"
            aria-label={`Reset ${label}`}
            onPress={() => {
              setUnreadable(undefined);
              onReset?.();
            }}
          >
            Reset
          </Button>
        </div>
      )}
    </div>
  );
}
