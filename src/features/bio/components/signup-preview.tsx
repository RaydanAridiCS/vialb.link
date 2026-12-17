import type { CSSProperties } from "react";
import type { BioPublicBlock } from "@/lib/bio-blocks";
import type { BioLook } from "@/lib/bio-style";
import { cn } from "@/lib/utils";

/** What the page needs to ask for a captcha; `null` when the instance has none. */
export interface SignupCaptcha {
  siteKey: string;
  nonce?: string;
}

interface SignupParts {
  block: Extract<BioPublicBlock, { kind: "signup" }>;
  look: BioLook;
  boxStyle: CSSProperties;
  buttonStyle: CSSProperties;
}

export interface SignupBlockProps extends SignupParts {
  captcha: SignupCaptcha | null;
  focusClass: string;
}

export const SIGNUP_INPUT = "block w-full px-4 py-3 text-start text-base";
export const SIGNUP_BUTTON = "flex w-full items-center justify-center gap-2 px-5 py-3 font-medium";

export function signupInputStyle(look: BioLook): CSSProperties {
  return {
    background: look.bg,
    color: look.fg,
    border: `1px solid ${look.muted}`,
    borderRadius: look.radius,
  };
}

export function SignupHeading({ block, as: Title }: { block: SignupParts["block"]; as: "p" | "h2" }) {
  return (
    <>
      <Title className="font-semibold" dir="auto">
        {block.label}
      </Title>
      {block.text ? (
        <p className="mt-1 text-[0.95rem] leading-relaxed whitespace-pre-line" dir="auto">
          {block.text}
        </p>
      ) : null}
    </>
  );
}

/** The sign-up form as a picture of itself, for previews. `SignupBlock` is the one that works. */
export function SignupPreview({ block, look, boxStyle, buttonStyle }: SignupParts) {
  return (
    <div className="p-4 text-start" style={boxStyle}>
      <SignupHeading block={block} as="p" />
      <span className={cn("mt-3", SIGNUP_INPUT)} style={signupInputStyle(look)}>
        <span style={{ color: look.muted }}>you@example.com</span>
      </span>
      <span className="mt-3 block text-xs">{block.consent}</span>
      <span className={cn("mt-3", SIGNUP_BUTTON)} style={buttonStyle}>
        {block.button}
      </span>
    </div>
  );
}
