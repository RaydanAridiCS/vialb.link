import { ApiReference } from "@scalar/nextjs-api-reference";
import { APP_NAME } from "@/lib/constants";
import { env } from "@/lib/env";
import { publicPage, shareImagePath } from "@/lib/public-pages";
import { escapeXml } from "@/lib/social-card";

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
  "font-src 'self' data: https://cdn.jsdelivr.net https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const reference = ApiReference({
  url: "/api/v1/openapi.json",
  pageTitle: `${APP_NAME} API reference`,
  theme: "default",
  hideClientButton: false,
});

/** What search engines and link previews read. Scalar writes a title and nothing else. */
function head(): string {
  const { path, title, description, updated } = publicPage("/docs/api");
  const url = env.SITE_URL + path;
  const tags: [string, string, string][] = [
    ["name", "description", description],
    ["property", "og:type", "website"],
    ["property", "og:site_name", APP_NAME],
    ["property", "og:url", url],
    ["property", "og:title", `${title} · ${APP_NAME}`],
    ["property", "og:description", description],
    ["property", "og:image", `${env.SITE_URL}${shareImagePath(path)}?v=${updated}`],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["name", "twitter:card", "summary_large_image"],
  ];
  const meta = tags.map(([kind, name, value]) => `<meta ${kind}="${name}" content="${escapeXml(value)}" />`);
  return [
    `<link rel="canonical" href="${escapeXml(url)}" />`,
    `<link rel="icon" href="/icon.svg" />`,
    ...meta,
  ].join("\n    ");
}

/**
 * Interactive API reference (Scalar) rendered from /api/v1/openapi.json. Scalar is loaded from jsDelivr, so this route
 * carries its own CSP (it is excluded from the proxy's nonce-based policy).
 */
export async function GET(): Promise<Response> {
  const html = await reference().text();
  const page = html
    .replace("<html>", '<html lang="en">')
    .replace("</head>", `  ${head()}\n  </head>`)
    .replace(
      "</body>",
      `  <noscript>The reference needs JavaScript. The same information is in <a href="/api/v1/openapi.json">the OpenAPI file</a>.</noscript>\n  </body>`,
    );
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300",
    },
  });
}
