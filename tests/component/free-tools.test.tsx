import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { QrGenerator } from "@/features/links/components/qr-generator";
import { UtmTool } from "@/features/links/components/utm-tool";
import { pendingUrl } from "@/lib/typed-url";

beforeEach(() => localStorage.clear());

describe("QrGenerator", () => {
  const preview = () => screen.getByTestId("qr-preview").getAttribute("alt");
  const open = () => {
    render(<QrGenerator siteUrl="https://sho.rt" signedIn={false} />);
    return userEvent.setup();
  };

  it("shows an example first, and offers downloads once there is something to download", async () => {
    const user = open();
    expect(preview()).toBe("QR code for https://sho.rt/qr-code-generator");
    expect(screen.getByRole("button", { name: "SVG" })).toBeDisabled();

    await user.type(screen.getByLabelText("Web address"), "example.com/menu");
    expect(preview()).toBe("QR code for https://example.com/menu");
    for (const name of ["SVG", "PNG", /Large PNG/])
      expect(screen.getByRole("button", { name })).toBeEnabled();
  });

  it("offers a short link instead, and takes the address along", async () => {
    const user = open();
    await user.type(screen.getByLabelText("Web address"), "example.com/menu");
    const link = screen.getByRole("link", { name: /short link first/ });
    expect(link).toHaveAttribute("href", "/sign-up");
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);
    expect(pendingUrl()).toBe("https://example.com/menu");
  });

  it("does not offer that for an address that is short already", async () => {
    const user = open();
    await user.type(screen.getByLabelText("Web address"), "sho.rt/menu");
    expect(screen.queryByRole("link", { name: /short link first/ })).toBeNull();
  });

  it("makes Wi-Fi codes, and refuses colours phones cannot read", async () => {
    const user = open();
    await user.click(screen.getByRole("radio", { name: "Wi-Fi" }));
    await user.type(screen.getByLabelText("Network name"), "Cafe");
    await user.type(screen.getByLabelText("Network password"), "espresso1");
    expect(preview()).toBe("QR code for WIFI:T:WPA;S:Cafe;P:espresso1;;");

    const colour = screen.getByLabelText("Foreground");
    await user.clear(colour);
    await user.type(colour, "#EEEEEE");
    expect(screen.getByRole("button", { name: "SVG" })).toBeDisabled();
    expect(screen.getByText(/Phones could not read these colours/)).toBeInTheDocument();
  });
});

describe("UtmTool", () => {
  it("builds the link while you type, tidies it up and hands it over for shortening", async () => {
    render(<UtmTool signedIn />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Where the link goes"), "shop.example/spring?size=42#top");
    await user.type(screen.getByLabelText("Source"), "Instagram");
    await user.type(screen.getByLabelText("Campaign"), "Spring Sale");
    const result = screen.getByTestId("utm-result");
    expect(result).toHaveTextContent(
      "https://shop.example/spring?size=42&utm_source=Instagram&utm_campaign=Spring+Sale#top",
    );

    await user.click(screen.getByRole("button", { name: "Use lower case and hyphens" }));
    const tidy = "https://shop.example/spring?size=42&utm_source=instagram&utm_campaign=spring-sale#top";
    expect(result).toHaveTextContent(tidy);
    expect(screen.queryByRole("status")).toBeNull();

    const link = screen.getByRole("link", { name: "Make it short" });
    expect(link).toHaveAttribute("href", "/dashboard");
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);
    expect(pendingUrl()).toBe(tidy);
  });

  it("reads the values an address already has", async () => {
    render(<UtmTool signedIn={false} />);
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Where the link goes"));
    await user.paste("https://shop.example/?utm_source=poster&utm_medium=qr_code");
    expect(screen.getByLabelText("Source")).toHaveValue("poster");
    expect(screen.getByLabelText("Medium")).toHaveValue("qr_code");
  });
});
