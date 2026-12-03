/** Invented content in the shape of a public Linktree page, as seen on real ones in December 2026. */

export function linktreeLink(id: number, title: string, url: string | null, over: object = {}) {
  return { id: String(id), type: "CLASSIC", title, url, position: id, parent: null, children: [], ...over };
}

export function linktreeHtml(pageProps: object): string {
  const data = {
    props: {
      pageProps: {
        account: { id: 1 },
        pageTitle: null,
        description: null,
        links: [],
        socialLinks: [],
        ...pageProps,
      },
    },
  };
  return `<!DOCTYPE html><html><body><div>Page</div><script id="__NEXT_DATA__" type="application/json" crossorigin="anonymous">${JSON.stringify(data)}</script></body></html>`;
}
