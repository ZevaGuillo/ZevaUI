import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  Input,
  Link,
  Menu,
  Select,
} from "@zevaui/components";
import type { ProposableThemeId, Theme } from "@zevaui/constraints";
import { type CSSProperties, useRef, useState } from "react";
import { UNSAFE_PortalProvider as PortalProvider } from "react-aria/PortalProvider";

type PreviewProps = { readonly theme: Theme; readonly themeId: ProposableThemeId };

const PLANS = [
  { value: "personal", label: "Personal" },
  { value: "team", label: "Team", description: "Up to ten people" },
  { value: "enterprise", label: "Enterprise", isDisabled: true },
];

const ACTIONS = [
  { id: "duplicate", label: "Duplicate" },
  { id: "archive", label: "Archive", description: "Hide it from the list" },
  { id: "transfer", label: "Transfer", isDisabled: true },
];

/**
 * The class brings the base theme's shadows; the inline variables override its
 * colors. Overlays mount on <body> by default, where they would show the editor's
 * colors, so the portal provider brings them inside this element.
 */
export function Preview({ theme, themeId }: PreviewProps) {
  const themed = useRef<HTMLElement>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <section
      ref={themed}
      className={`preview theme-${themeId}`}
      style={toCssVariables(theme.colors)}
      aria-label="Preview"
    >
      <PortalProvider getContainer={() => themed.current}>
        <Card shadow="card">
          <Card.Header>Create your account</Card.Header>
          <Card.Body>
            <div className="preview__stack">
              <Input label="Email" type="email" placeholder="you@example.com" />
              <Input label="Password" type="password" isInvalid errorMessage="Too short." />
              <Select label="Plan" defaultValue="team" options={PLANS} />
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
              <Button visual="danger" onPress={() => setIsDialogOpen(true)}>
                Delete
              </Button>
              <Menu label="More actions" items={ACTIONS} />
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
        <Dialog
          title="Delete this account?"
          description="This is a preview. Nothing is deleted."
          size="sm"
          isDismissable
          isOpen={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          footer={
            <>
              <Button visual="subtle" onPress={() => setIsDialogOpen(false)}>
                Keep it
              </Button>
              <Button visual="danger" onPress={() => setIsDialogOpen(false)}>
                Delete account
              </Button>
            </>
          }
        >
          You will lose your projects and their history.
        </Dialog>
      </PortalProvider>
    </section>
  );
}

function toCssVariables(colors: Theme["colors"]): CSSProperties {
  return Object.fromEntries(
    Object.entries(colors).map(([token, value]) => [`--zui-${token}`, value]),
  ) as CSSProperties;
}
