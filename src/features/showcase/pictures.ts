/**
 * Flat pictures for the example pages: drawn here, so nobody's photos are used and nothing is downloaded. Each is a
 * square of 120 units; the subject stays in the middle, so a round or wide crop keeps it.
 */
const picture = (background: string, body: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="480" height="480"><rect width="120" height="120" fill="${background}"/>${body}</svg>`,
  )}`;

/** The shape chat apps use for a shared link, 1200 by 630. */
const widePicture = (background: string, body: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 126" width="1200" height="630"><rect width="240" height="126" fill="${background}"/>${body}</svg>`,
  )}`;

/** Stands in for the picture of a site that has not been asked yet: its name, on the green of the app. */
export function hostPicture(host: string): string {
  const name = host.length > 22 ? `${host.slice(0, 21)}…` : host;
  const size = Math.min(26, 300 / Math.max(8, name.length));
  const safe = name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return widePicture(
    "#15533F",
    `<path fill="#0E3B2E" d="M150 0h60l-50.4 126h-60z"/><text x="120" y="${63 + size * 0.35}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="${size}" fill="#F2EDE6">${safe}</text>`,
  );
}

export const PICTURES = {
  /** A row of pots, wide, as the picture of a shared link. */
  shelf: widePicture(
    "#DCCFB8",
    `<path fill="#B9A788" d="M0 96h240v30H0z"/><path fill="#2E5A4B" d="M28 48c-5 9-8 17-8 26 0 14 8 22 20 22s20-8 20-22c0-9-3-17-8-26v-9H28z"/><path fill="#234A3D" d="M28 39h24v7H28z"/><path fill="#F4EEE2" d="M74 60h52c0 22-10 36-26 36S74 82 74 60z"/><path fill="#D7CBB4" d="M74 60h52v6H74z"/><path fill="#8A4B3C" d="M138 26h30l-4 20c9 10 13 18 13 28 0 14-8 22-24 22s-24-8-24-22c0-10 4-18 13-28z"/><path fill="#743D30" d="M129 68c9 6 40 6 48 0v6c-8 6-39 6-48 0z"/><path fill="#2E5A4B" d="M190 66h30c0 20-5 30-15 30s-15-10-15-30z"/><path fill="#234A3D" d="M190 66h30v6h-30z"/>`,
  ),
  /** Three glazed pots on a shelf. */
  stoneware: picture(
    "#DCCFB8",
    `<path fill="#B9A788" d="M0 88h120v32H0z"/><path fill="#2E5A4B" d="M22 48c-4 8-6 14-6 22 0 11 6 18 16 18s16-7 16-18c0-8-2-14-6-22v-8H22z"/><path fill="#234A3D" d="M22 40h20v6H22z"/><path fill="#F4EEE2" d="M48 30h26l-3 14c8 8 11 16 11 25 0 12-7 19-21 19s-21-7-21-19c0-9 3-17 11-25z"/><path fill="#D7CBB4" d="M40 66c7 5 35 5 42 0v5c-7 5-35 5-42 0z"/><path fill="#8A4B3C" d="M80 60h26c0 18-4 28-13 28S80 78 80 60z"/><path fill="#743D30" d="M80 60h26v5H80z"/>`,
  ),
  bowl: picture(
    "#24483C",
    `<path fill="#F4EEE2" d="M22 52h76c0 24-14 40-38 40S22 76 22 52z"/><path fill="#D7CBB4" d="M22 52h76v7c-20 6-56 6-76 0z"/><path fill="#F4EEE2" d="M46 90h28v7H46z"/>`,
  ),
  wheel: picture(
    "#EDE4D3",
    `<path fill="#3B3630" d="M18 84h84v9H18z"/><path fill="#57504A" d="M52 93h16v27H52z"/><path fill="#8E5F4E" d="M42 84c-8-12-8-28 2-40h32c10 12 10 28 2 40z"/><path fill="#A87966" d="M44 44c6 5 26 5 32 0-4-5-28-5-32 0z"/><path fill="none" stroke="#704638" stroke-width="2" d="M38 58c10 5 34 5 44 0M37 70c10 5 36 5 46 0"/>`,
  ),
  coffee: picture(
    "#1C2B45",
    `<path fill="#F3EEE3" d="M28 46h54v24c0 16-10 26-27 26S28 86 28 70z"/><path fill="none" stroke="#F3EEE3" stroke-width="7" d="M82 54c15-2 17 24-3 24"/><path fill="#6B4433" d="M28 46h54v6H28z"/><path fill="#D8CDB6" d="M20 98h70v6H20z"/><path fill="none" stroke="#F3EEE3" stroke-width="4" stroke-linecap="round" d="M44 36c-5-6 5-9 0-16M60 36c-5-6 5-9 0-16"/>`,
  ),
  record: picture(
    "#D6FF3D",
    `<circle cx="60" cy="60" r="44" fill="#0B0B0D"/><g fill="none" stroke="#2C2C31" stroke-width="1.5"><circle cx="60" cy="60" r="37"/><circle cx="60" cy="60" r="31"/><circle cx="60" cy="60" r="25"/></g><circle cx="60" cy="60" r="16" fill="#F5F5F2"/><circle cx="60" cy="60" r="3.4" fill="#0B0B0D"/>`,
  ),
  runner: picture(
    "#16210A",
    `<path fill="none" stroke="#DDF45B" stroke-width="9" d="M-8 100c20-46 46-70 136-74"/><path fill="none" stroke="#DDF45B" stroke-width="9" opacity=".6" d="M14 128c16-44 44-66 114-72"/><path fill="none" stroke="#DDF45B" stroke-width="9" opacity=".3" d="M42 134c12-32 38-46 86-50"/><circle cx="43" cy="51" r="11" fill="#DDF45B"/>`,
  ),
  books: picture(
    "#F1F1EE",
    `<path fill="#111111" d="M18 28h15v68H18z"/><path fill="#8E1F2B" d="M35 38h12v58H35z"/><path fill="#D9D5C8" d="M49 24h18v72H49z"/><path fill="#111111" d="M53 32h10v4H53zM53 40h10v2H53z"/><path fill="#2C5A78" d="m71 34 14-4 17 63-14 4z"/><path fill="#111111" d="M10 96h100v5H10z"/>`,
  ),
  mountain: picture(
    "#9FB9C4",
    `<circle cx="84" cy="34" r="11" fill="#F6F1E4"/><path fill="#516B74" d="M-6 96 38 36l24 30 14-16 52 60z"/><path fill="#2C4047" d="m-6 112 44-44 22 24 18-18 52 46H-6z"/><path fill="#F6F1E4" d="m38 36 12 15-8 4-6-5-8 4z"/>`,
  ),
  flowers: picture(
    "#4A1F33",
    `<path fill="none" stroke="#7FA98B" stroke-width="4" d="M60 112V58M60 92 40 66M60 88l21-27"/><g fill="#F59EC1"><circle cx="60" cy="38" r="9"/><circle cx="50" cy="48" r="9"/><circle cx="70" cy="48" r="9"/><circle cx="55" cy="58" r="9"/><circle cx="66" cy="58" r="9"/></g><circle cx="60" cy="49" r="6" fill="#FCEEF4"/><circle cx="36" cy="60" r="10" fill="#FCEEF4"/><circle cx="36" cy="60" r="4" fill="#F59EC1"/><circle cx="86" cy="55" r="10" fill="#E8718F"/><circle cx="86" cy="55" r="4" fill="#4A1F33"/>`,
  ),
  pool: picture(
    "#0052CC",
    `<path fill="#003E9C" d="M0 70h120v50H0z"/><g fill="none" stroke="#CFE6FF" stroke-width="5" stroke-linecap="round"><path d="M-4 76c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 38 0"/><path d="M-14 94c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 48 0" opacity=".6"/></g><path fill="#FFFFFF" d="M44 60a17 17 0 1 1 34 0z"/><path fill="#CFE6FF" d="M44 56h34v5H44z"/>`,
  ),
} as const;

export type PictureName = keyof typeof PICTURES;
