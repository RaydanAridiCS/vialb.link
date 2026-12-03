import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FirstSteps, showFirstSteps } from "@/features/links/components/first-steps";
import { ClaimHandle } from "@/features/marketing/components/claim-handle";
import { router } from "../support/navigation-mock";

describe("ClaimHandle", () => {
  it("takes the name through sign-up to the create step", async () => {
    const user = userEvent.setup();
    render(<ClaimHandle host="sho.rt" signedIn={false} />);
    await user.type(screen.getByLabelText("Pick your address"), "@Alice_M{Enter}");
    expect(router.push).toHaveBeenCalledWith("/sign-up?next=%2Fdashboard%2Fbio%3Fhandle%3Dalice_m");
  });

  it("goes straight there for someone signed in", async () => {
    const user = userEvent.setup();
    render(<ClaimHandle host="sho.rt" signedIn />);
    await user.type(screen.getByLabelText("Pick your address"), "alice{Enter}");
    expect(router.push).toHaveBeenCalledWith("/dashboard/bio?handle=alice");
  });

  it("explains a name that cannot work and stays", async () => {
    const user = userEvent.setup();
    render(<ClaimHandle host="sho.rt" signedIn={false} />);
    await user.click(screen.getByRole("button", { name: "Create my page" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the name you want");
    await user.type(screen.getByLabelText("Pick your address"), "admin{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("This handle is reserved");
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("FirstSteps", () => {
  const none = { hasLinks: false, bio: null, hasClicks: false };
  const all = { hasLinks: true, bio: { handle: "alice", isPublished: true }, hasClicks: true };
  const now = new Date("2026-03-15T00:00:00Z");
  const age = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  it("is there for a new account until everything is done", () => {
    expect(showFirstSteps(none, age(0), now)).toBe(true);
    expect(showFirstSteps({ ...all, hasClicks: false }, age(13), now)).toBe(true);
    expect(showFirstSteps({ ...all, bio: { handle: "alice", isPublished: false } }, age(1), now)).toBe(true);
    expect(showFirstSteps(all, age(1), now)).toBe(false);
    expect(showFirstSteps(none, age(15), now)).toBe(false);
  });

  it("says what is done and what comes next", () => {
    const { rerender } = render(<FirstSteps state={none} />);
    expect(screen.getByRole("link", { name: "Create your page" })).toHaveAttribute("href", "/dashboard/bio");
    rerender(
      <FirstSteps state={{ ...all, bio: { handle: "alice", isPublished: false }, hasClicks: false }} />,
    );
    expect(screen.getByRole("heading", { name: "Shorten a link (done)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Finish and publish it" })).toBeInTheDocument();
  });
});
