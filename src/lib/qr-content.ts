import { completeUrl, readTypedUrl } from "./typed-url";

/** What a code can hold when it is made without a short link. All of it is written into the code itself. */
export const QR_CONTENTS = ["link", "wifi", "text"] as const;
export type QrContentKind = (typeof QR_CONTENTS)[number];

export interface QrFields {
  link: string;
  wifiName: string;
  wifiPassword: string;
  wifiHidden: boolean;
  text: string;
}

export const EMPTY_QR_FIELDS: QrFields = {
  link: "",
  wifiName: "",
  wifiPassword: "",
  wifiHidden: false,
  text: "",
};

/** Bytes that still fit at the strongest error correction, which a logo needs (version 40-H). */
export const QR_MAX_BYTES = 1273;

/** The characters that separate the parts of a Wi-Fi code have to be marked when a name or password contains them. */
const wifi = (value: string) => value.replace(/[\\;,:"]/g, "\\$&");

/** The text to put in the code, or what is wrong with the fields. `null` while nothing has been filled in. */
export function qrContent(
  kind: QrContentKind,
  fields: QrFields,
): { value: string; problem?: undefined } | { value: null; problem: string } | null {
  let value: string;
  switch (kind) {
    case "link": {
      if (fields.link.trim() === "") return null;
      const address = readTypedUrl(fields.link);
      if (!address) return { value: null, problem: "Enter a web address, such as example.com/menu" };
      // As typed: the browser's own spelling would only make the code denser.
      value = completeUrl(fields.link);
      break;
    }
    case "wifi": {
      if (fields.wifiName === "") return null;
      const { wifiName, wifiPassword, wifiHidden } = fields;
      if (wifiPassword !== "" && wifiPassword.length < 8) {
        return { value: null, problem: "Wi-Fi passwords have at least 8 characters" };
      }
      value =
        `WIFI:T:${wifiPassword ? "WPA" : "nopass"};S:${wifi(wifiName)};` +
        (wifiPassword ? `P:${wifi(wifiPassword)};` : "") +
        `${wifiHidden ? "H:true;" : ""};`;
      break;
    }
    case "text": {
      if (fields.text.trim() === "") return null;
      value = fields.text;
      break;
    }
  }
  if (new TextEncoder().encode(value).length > QR_MAX_BYTES) {
    const problem =
      kind === "link"
        ? "This address is too long for a code. Make a short link and use that one's code."
        : "This is too long for a code";
    return { value: null, problem };
  }
  return { value };
}
