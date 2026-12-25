import type { ActionError } from "@/lib/action-error";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { banUserAction } from "@/features/admin/actions";
import {
  deleteReportedLinkAction,
  dismissReportsAction,
  submitReportAction,
} from "@/features/moderation/actions";
import { ReportCases } from "@/features/moderation/components/report-cases";
import { ReportForm } from "@/features/moderation/components/report-form";
import type { ReportCaseDto } from "@/server/services/abuse-report.service";

vi.mock("@/features/moderation/actions", () => ({
  submitReportAction: vi.fn(),
  dismissReportsAction: vi.fn(),
  deleteReportedLinkAction: vi.fn(),
}));
vi.mock("@/features/admin/actions", () => ({ banUserAction: vi.fn() }));
vi.mock("next-safe-action/hooks", () => ({
  useAction: (
    fn: (input: unknown) => Promise<{ data?: unknown; serverError?: ActionError }>,
    options?: {
      onSuccess?: (arg: { data: unknown; input: unknown }) => void;
      onError?: (arg: { error: { serverError?: ActionError }; input: unknown }) => void;
      onSettled?: () => void;
    },
  ) => ({
    execute: (input: unknown) => {
      void Promise.resolve(fn(input)).then((result) => {
        if (result?.serverError) options?.onError?.({ error: { serverError: result.serverError }, input });
        else options?.onSuccess?.({ data: result?.data, input });
        options?.onSettled?.();
      });
    },
    isPending: false,
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mocked = (fn: unknown) => fn as ReturnType<typeof vi.fn>;
const submit = mocked(submitReportAction);
const dismiss = mocked(dismissReportsAction);
const remove = mocked(deleteReportedLinkAction);
const ban = mocked(banUserAction);

beforeEach(() => {
  for (const fn of [submit, dismiss, remove, ban]) fn.mockReset().mockResolvedValue({ data: { done: true } });
});

describe("ReportForm", () => {
  it("asks for an address and a reason, sends them, and says thank you", async () => {
    const user = userEvent.setup();
    render(<ReportForm about="" host="sho.rt" captcha={null} />);
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the address of the link or page");
    await user.type(screen.getByLabelText("Link or page"), "sho.rt/bad");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Pick what is wrong with it");
    expect(submit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("radio", { name: "Scam or phishing" }));
    await user.type(screen.getByLabelText(/What did you see/), "Asks for my password");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Thank you");
    expect(submit).toHaveBeenCalledWith({
      address: "sho.rt/bad",
      reason: "scam",
      details: "Asks for my password",
      website: "",
      captchaToken: undefined,
    });

    await user.click(screen.getByRole("button", { name: "Report something else" }));
    expect(screen.getByLabelText("Link or page")).toHaveValue("");
    expect(screen.getByRole("radio", { name: "Scam or phishing" })).not.toBeChecked();
  });

  it("starts with the page someone came from, and keeps everything when it can't be found", async () => {
    submit.mockResolvedValue({ serverError: { message: "We can't find a link or a page at this address." } });
    const user = userEvent.setup();
    render(<ReportForm about="sho.rt/@yourname" host="sho.rt" captcha={null} />);
    expect(screen.getByLabelText("Link or page")).toHaveValue("sho.rt/@yourname");
    await user.click(screen.getByRole("radio", { name: "Spam" }));
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText(/We can't find a link/)).toBeInTheDocument();
    expect(screen.getByLabelText("Link or page")).toHaveValue("sho.rt/@yourname");
    expect(screen.getByRole("radio", { name: "Spam" })).toBeChecked();
  });
});

const owner = { id: "u1", name: "Your Name", email: "you@example.com", role: "user", banned: false };
const base: ReportCaseDto = {
  target: { type: "link", id: "0197a000-0000-7000-8000-000000000001" },
  label: "bad",
  open: 3,
  closed: 1,
  latestAt: "2026-12-20T10:00:00.000Z",
  reasons: [
    { reason: "scam", count: 2 },
    { reason: "spam", count: 1 },
  ],
  notes: [
    {
      id: "n1",
      reason: "scam",
      details: "<b>Asks</b> for my password",
      createdAt: "2026-12-20T10:00:00.000Z",
    },
  ],
  state: "online",
  owner,
  destinations: ["https://bad.example/login"],
  page: null,
};
const bioCase: ReportCaseDto = {
  ...base,
  target: { type: "bio_page", id: "u1" },
  label: "yourname",
  destinations: [],
  page: { displayName: "Your Name", bio: "Hello" },
};

describe("ReportCases", () => {
  it("shows where a reported link goes without letting anyone open it", () => {
    render(<ReportCases cases={[base]} currentUserId="root" />);
    expect(screen.getByText("https://bad.example/login")).toBeInTheDocument();
    expect(screen.getByText("<b>Asks</b> for my password")).toBeInTheDocument(); // text, never markup
    expect(screen.getByText("Scam or phishing × 2")).toBeInTheDocument();
    expect(screen.getByText("1 report about this link was closed before.")).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/admin/users/u1"]);
  });

  it("deletes a link only after asking, and closes reports in one press", async () => {
    const user = userEvent.setup();
    render(<ReportCases cases={[base]} currentUserId="root" />);
    await user.click(screen.getByRole("button", { name: "Delete link" }));
    expect(remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("Delete /bad?");
    await user.click(screen.getByRole("button", { name: "Delete link" }));
    expect(remove).toHaveBeenCalledWith({ linkId: base.target.id });
    await user.click(await screen.findByRole("button", { name: "Nothing wrong" }));
    expect(dismiss).toHaveBeenCalledWith(base.target);
  });

  it("bans the owner of a page with a reason", async () => {
    const user = userEvent.setup();
    render(<ReportCases cases={[bioCase]} currentUserId="root" />);
    expect(screen.getByRole("link", { name: "/@yourname" })).toHaveAttribute("href", "/@yourname");
    expect(screen.queryByRole("button", { name: "Delete link" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ban owner" }));
    await user.type(screen.getByLabelText(/Reason \(optional/), "Phishing");
    await user.click(screen.getByRole("button", { name: "Ban user" }));
    expect(ban).toHaveBeenCalledWith({ userId: "u1", reason: "Phishing" });
  });

  it("offers only what still makes sense", () => {
    const { rerender } = render(
      <ReportCases
        cases={[{ ...base, state: "deleted", owner: null, destinations: [] }]}
        currentUserId="root"
      />,
    );
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Close"]);
    // Their own page, and an owner who is banned already.
    rerender(<ReportCases cases={[bioCase]} currentUserId="u1" />);
    expect(screen.queryByRole("button", { name: "Ban owner" })).not.toBeInTheDocument();
    rerender(
      <ReportCases
        cases={[{ ...bioCase, state: "offline", owner: { ...owner, banned: true } }]}
        currentUserId="root"
      />,
    );
    expect(screen.queryByRole("button", { name: "Ban owner" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "/@yourname" })).not.toBeInTheDocument();
  });
});
