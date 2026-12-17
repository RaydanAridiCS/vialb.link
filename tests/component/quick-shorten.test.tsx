import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuickShorten } from "@/features/links/components/quick-shorten";
import { HeroShorten, LiveLink, LivePreviewCard, LiveQrCard } from "@/features/marketing/components/hero";
import { pendingUrl } from "@/lib/typed-url";
import { router } from "../support/navigation-mock";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/features/links/actions", () => ({ quickCreateLinkAction: create }));

const link = {
  id: "1",
  code: "abc1234",
  shortUrl: "https://sho.rt/abc1234",
  destinationUrl: "https://example.com/menu",
};
const box = () => screen.getByLabelText("Paste a long URL");

beforeEach(() => {
  localStorage.clear();
  create.mockReset();
});

describe("the shorten box", () => {
  it("completes what people type and shows the result", async () => {
    create.mockResolvedValue({ data: { link: { ...link, qrEcc: "M", expiresAt: null }, signedIn: true } });
    const user = userEvent.setup();
    render(<QuickShorten signedIn anonymousAllowed turnstileSiteKey={null} />);
    await user.type(box(), "example.com/menu{Enter}");
    expect(create).toHaveBeenCalledWith({
      destinationUrl: "https://example.com/menu",
      captchaToken: undefined,
    });
    expect(await screen.findByTestId("quick-short-url")).toHaveTextContent("https://sho.rt/abc1234");
    expect(box()).toHaveValue("");
  });

  it("takes the address along when an account is needed, and offers it on the dashboard", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <QuickShorten signedIn={false} anonymousAllowed={false} turnstileSiteKey={null} />,
    );
    await user.type(box(), "not an address{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid");
    expect(router.push).not.toHaveBeenCalled();
    await user.clear(box());
    await user.type(box(), "example.com/menu{Enter}");
    expect(router.push).toHaveBeenCalledWith("/sign-up");
    expect(create).not.toHaveBeenCalled();
    unmount();

    render(<QuickShorten signedIn anonymousAllowed turnstileSiteKey={null} />);
    expect(box()).toHaveValue("https://example.com/menu");
    create.mockResolvedValue({ data: { link: { ...link, qrEcc: "M", expiresAt: null }, signedIn: true } });
    await user.click(screen.getByRole("button", { name: "Shorten" }));
    expect(await screen.findByTestId("quick-result")).toBeInTheDocument();
    expect(pendingUrl()).toBeNull();
    expect(box()).toHaveValue("");
  });

  it("redraws the code and the preview while typing, without sending anything", async () => {
    const user = userEvent.setup();
    render(
      <LiveLink>
        <HeroShorten signedIn={false} anonymousAllowed turnstileSiteKey={null} />
        <LiveQrCard siteUrl="https://sho.rt" />
        <LivePreviewCard host="sho.rt" />
      </LiveLink>,
    );
    expect(screen.getByRole("img", { name: "QR code for https://sho.rt/@username" })).toBeInTheDocument();
    await user.type(box(), "www.example.com/menu");
    expect(screen.getByRole("img", { name: "QR code for https://www.example.com/menu" })).toBeInTheDocument();
    expect(screen.getAllByText("example.com").length).toBeGreaterThan(0);
    expect(create).not.toHaveBeenCalled();
  });
});
