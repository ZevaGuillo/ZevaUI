import { Alert, Badge, Button, Card, Checkbox, Input, Link } from "@zevaui/components";
import type { ProposableThemeId, Theme } from "@zevaui/constraints";
import type { CSSProperties } from "react";

type PreviewProps = { readonly theme: Theme; readonly themeId: ProposableThemeId };

/**
 * The class brings the base theme's shadows; the inline variables override its
 * colors. Overlays are left out on purpose: they mount on <body>, outside this
 * element, and would show the editor's colors instead of the theme's.
 */
export function Preview({ theme, themeId }: PreviewProps) {
  return (
    <section
      className={`preview theme-${themeId}`}
      style={toCssVariables(theme.colors)}
      aria-label="Preview"
    >
      <Card shadow="card">
        <Card.Header>Create your account</Card.Header>
        <Card.Body>
          <div className="preview__stack">
            <Input label="Email" type="email" placeholder="you@example.com" />
            <Input label="Password" type="password" isInvalid errorMessage="Too short." />
            <Checkbox defaultSelected>Send me product news</Checkbox>
            <p>
              Already registered? <Link href="#sign-in">Sign in</Link>
            </p>
          </div>
        </Card.Body>
        <Card.Footer>
          <div className="preview__row">
            <Button>Create account</Button>
            <Button visual="subtle">Cancel</Button>
            <Button visual="danger">Delete</Button>
          </div>
        </Card.Footer>
      </Card>
      <div className="preview__row">
        <Badge>Neutral</Badge>
        <Badge tone="accent">Accent</Badge>
        <Badge tone="success">Success</Badge>
        <Badge tone="warning">Warning</Badge>
        <Badge tone="danger">Danger</Badge>
      </div>
      <Alert tone="success">Your changes were saved.</Alert>
      <Alert tone="warning">Your trial ends in three days.</Alert>
      <Alert tone="danger">The payment did not go through.</Alert>
      <p className="preview__muted">Muted text, for details nobody needs first.</p>
    </section>
  );
}

function toCssVariables(colors: Theme["colors"]): CSSProperties {
  return Object.fromEntries(
    Object.entries(colors).map(([token, value]) => [`--zui-${token}`, value]),
  ) as CSSProperties;
}
