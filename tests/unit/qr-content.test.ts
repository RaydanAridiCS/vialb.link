import { describe, expect, it } from "vitest";
import { emptyUtm, tidyUtm } from "@/features/links/utm";
import { EMPTY_QR_FIELDS, QR_MAX_BYTES, qrContent, type QrFields } from "@/lib/qr-content";
import { composeQrSvg } from "@/lib/qr-svg";

const fields = (over: Partial<QrFields>): QrFields => ({ ...EMPTY_QR_FIELDS, ...over });

describe("what a code holds", () => {
  it("is nothing until something is filled in", () => {
    for (const kind of ["link", "wifi", "text"] as const) expect(qrContent(kind, EMPTY_QR_FIELDS)).toBeNull();
    expect(qrContent("link", fields({ link: "   " }))).toBeNull();
  });

  it("completes an address, and leaves the rest of it alone", () => {
    expect(qrContent("link", fields({ link: " example.com/Menu " }))).toEqual({
      value: "https://example.com/Menu",
    });
    expect(qrContent("link", fields({ link: "http://example.com" }))).toEqual({
      value: "http://example.com",
    });
    for (const link of ["hello", "javascript:alert(1)", "ftp://example.com"]) {
      expect(qrContent("link", fields({ link }))?.problem, link).toMatch(/web address/);
    }
  });

  it("writes Wi-Fi the way phones read it, with the separators marked", () => {
    expect(qrContent("wifi", fields({ wifiName: "Cafe", wifiPassword: "espresso1" }))?.value).toBe(
      "WIFI:T:WPA;S:Cafe;P:espresso1;;",
    );
    expect(
      qrContent("wifi", fields({ wifiName: 'a;b:"c"', wifiPassword: "p\\,12345", wifiHidden: true }))?.value,
    ).toBe('WIFI:T:WPA;S:a\\;b\\:\\"c\\";P:p\\\\\\,12345;H:true;;');
    expect(qrContent("wifi", fields({ wifiName: "Open" }))?.value).toBe("WIFI:T:nopass;S:Open;;");
    expect(qrContent("wifi", fields({ wifiName: "Cafe", wifiPassword: "short" }))?.problem).toMatch(/8 char/);
  });

  it("refuses what would not fit, at exactly the size that still fits with a logo", () => {
    const longest = "a".repeat(QR_MAX_BYTES);
    expect(qrContent("text", fields({ text: longest }))?.value).toBe(longest);
    const design = { fg: "#000000", bg: "#FFFFFF", ecc: "H", frame: "none", frameText: null } as const;
    expect(() => composeQrSvg(longest, { ...design, logo: "data:," })).not.toThrow();
    expect(qrContent("text", fields({ text: `${longest}a` }))?.problem).toMatch(/too long/);
    expect(() => composeQrSvg(`${longest}a`, design)).toThrow();
    // Counted in bytes: an Arabic letter takes two.
    expect(qrContent("text", fields({ text: "م".repeat(640) }))?.problem).toMatch(/too long/);
    expect(qrContent("link", fields({ link: `example.com/${longest}` }))?.problem).toMatch(/short link/);
  });
});

describe("tidyUtm", () => {
  it("makes values lower case without spaces, and nothing else", () => {
    const values = { ...emptyUtm(), utm_source: " Instagram ", utm_campaign: "Spring  Sale_2026" };
    expect(tidyUtm(values)).toEqual({
      ...emptyUtm(),
      utm_source: "instagram",
      utm_campaign: "spring-sale_2026",
    });
  });
});
