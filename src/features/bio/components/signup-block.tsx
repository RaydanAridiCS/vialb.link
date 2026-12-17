"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { useId, useState } from "react";
import { Turnstile } from "@/components/turnstile";
import { actionMessage } from "@/lib/action-error";
import { contrastRatio } from "@/lib/qr-options";
import { cn } from "@/lib/utils";
import { bioSignUpAction } from "../actions";
import {
  SIGNUP_BUTTON,
  SIGNUP_INPUT,
  SignupHeading,
  signupInputStyle,
  type SignupBlockProps,
} from "./signup-preview";

/** An email form. The address goes to the page's owner; nothing is sent to it. */
export function SignupBlock({ block, look, captcha, boxStyle, buttonStyle, focusClass }: SignupBlockProps) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The captcha is loaded from another company, so only for someone who actually uses the form.
  const [used, setUsed] = useState(false);
  const [token, setToken] = useState<string | undefined>();
  const [captchaReset, setCaptchaReset] = useState(0);
  const signUp = useAction(bioSignUpAction, {
    onSuccess: () => setDone(true),
    onError: ({ error }) => {
      setProblem(actionMessage(error, "Enter a valid email address"));
      setCaptchaReset((n) => n + 1);
    },
  });

  const heading = <SignupHeading block={block} as="h2" />;
  const inputStyle = signupInputStyle(look);
  // The page has its own colours. Without this, a dark device draws an empty tick box as a dark, ticked-looking one.
  const scheme = contrastRatio(look.bg, "#000000") > contrastRatio(look.bg, "#ffffff") ? "light" : "dark";
  if (done) {
    return (
      <div className="p-4 text-start" style={boxStyle}>
        {heading}
        <p className="mt-3 font-medium" role="status">
          Thank you, you are on the list.
        </p>
      </div>
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return setProblem("Enter your email address");
    if (!consent) return setProblem("Tick the box to agree first");
    if (captcha && !token) return setProblem("Wait for the check below to finish, then try again");
    setProblem(null);
    signUp.execute({
      handle: block.handle,
      blockId: block.id,
      email,
      consent,
      website,
      captchaToken: token,
    });
  }

  return (
    <form
      onSubmit={submit}
      onFocus={() => setUsed(true)}
      noValidate
      className="p-4 text-start"
      style={{ ...boxStyle, colorScheme: scheme }}
      data-testid="bio-signup"
    >
      {heading}
      <label htmlFor={`${id}-email`} className="sr-only">
        Email address
      </label>
      <input
        id={`${id}-email`}
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        aria-invalid={problem !== null}
        aria-describedby={`${id}-problem`}
        className={cn("mt-3 placeholder:text-current placeholder:opacity-70", SIGNUP_INPUT, focusClass)}
        style={inputStyle}
      />
      <div aria-hidden className="sr-only">
        <label>
          Leave this empty
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </label>
      </div>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className={cn("mt-0.5 size-4 shrink-0", focusClass)}
          style={{ accentColor: look.button }}
        />
        <span>
          <bdi>{block.consent}</bdi>{" "}
          <Link href="/privacy" prefetch={false} className={cn("underline underline-offset-4", focusClass)}>
            Privacy
          </Link>
        </span>
      </label>
      {captcha && used ? (
        <div className="mt-3">
          <Turnstile
            siteKey={captcha.siteKey}
            nonce={captcha.nonce}
            onToken={setToken}
            resetSignal={captchaReset}
          />
        </div>
      ) : null}
      <button
        type="submit"
        disabled={signUp.isPending}
        className={cn(
          "mt-3 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-70",
          SIGNUP_BUTTON,
          focusClass,
        )}
        style={buttonStyle}
      >
        {signUp.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        <span dir="auto">{block.button}</span>
      </button>
      <p id={`${id}-problem`} role="alert" className="mt-2 text-sm font-medium empty:hidden">
        {problem}
      </p>
    </form>
  );
}
