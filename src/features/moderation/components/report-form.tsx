"use client";

import { Loader2 } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { ChoiceGroup } from "@/components/choice-group";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  REPORT_ADDRESS_MAX,
  REPORT_DETAILS_MAX,
  REPORT_REASON_KEYS,
  REPORT_REASONS,
  type ReportReason,
} from "@/lib/abuse-reports";
import { actionMessage } from "@/lib/action-error";
import { useEarlyInput } from "@/lib/use-early-input";
import { submitReportAction } from "../actions";

const REASONS = REPORT_REASON_KEYS.map((value) => ({ value, label: REPORT_REASONS[value] }));

/** Lets anyone report a short link or a bio page. It asks for nothing about the person who reports it. */
export function ReportForm({
  about,
  host,
  captcha,
}: {
  /** The address to start with; empty when the person comes without one. */
  about: string;
  /** This site's name, for the example. */
  host: string;
  /** `null` when this site has no captcha, or the person is signed in. */
  captcha: { siteKey: string; nonce?: string } | null;
}) {
  const [address, setAddress] = useState(about);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [website, setWebsite] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // The captcha is loaded from another company, so only for someone who actually uses the form.
  const [used, setUsed] = useState(false);
  const [token, setToken] = useState<string | undefined>();
  const [captchaReset, setCaptchaReset] = useState(0);
  const field = useEarlyInput(setAddress);
  const report = useAction(submitReportAction, {
    onSuccess: () => setDone(true),
    onError: ({ error }) => {
      setProblem(actionMessage(error, "Check the address and pick a reason"));
      setCaptchaReset((n) => n + 1);
    },
  });

  if (done) {
    return (
      <div className="space-y-4 rounded-xl border bg-card p-6" data-testid="report-done">
        <p role="status" className="text-lg font-medium">
          Thank you. An administrator will look at it.
        </p>
        <Button
          variant="outline"
          onClick={() => {
            setAddress("");
            setReason(null);
            setDetails("");
            setToken(undefined);
            setDone(false);
          }}
        >
          Report something else
        </Button>
      </div>
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!address.trim()) return setProblem("Enter the address of the link or page");
    if (!reason) return setProblem("Pick what is wrong with it");
    if (captcha && !token) return setProblem("Wait for the check below to finish, then try again");
    setProblem(null);
    report.execute({ address, reason, details, website, captchaToken: token });
  }

  return (
    <form
      onSubmit={submit}
      onFocus={() => setUsed(true)}
      noValidate
      className="space-y-6 rounded-xl border bg-card p-5 sm:p-6"
      data-testid="report-form"
    >
      <div className="space-y-2">
        <Label htmlFor="report-address">Link or page</Label>
        <Input
          id="report-address"
          ref={field}
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={REPORT_ADDRESS_MAX}
          placeholder={`${host}/@name or ${host}/abc`}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
      </div>
      <ChoiceGroup legend="What is wrong with it?" options={REASONS} value={reason} onChange={setReason} />
      <div className="space-y-2">
        <Label htmlFor="report-details">What did you see? (optional)</Label>
        <Textarea
          id="report-details"
          rows={4}
          maxLength={REPORT_DETAILS_MAX}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          aria-describedby="report-details-hint"
        />
        <p id="report-details-hint" className="text-xs text-muted-foreground">
          Leave out passwords and personal details.
        </p>
      </div>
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
      {captcha && used ? (
        <Turnstile
          siteKey={captcha.siteKey}
          nonce={captcha.nonce}
          onToken={setToken}
          resetSignal={captchaReset}
        />
      ) : null}
      <div className="space-y-3">
        <p role="alert" className="text-sm font-medium text-destructive empty:hidden">
          {problem}
        </p>
        <Button type="submit" disabled={report.isPending}>
          {report.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Send report
        </Button>
      </div>
    </form>
  );
}
