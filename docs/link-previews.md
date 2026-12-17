# Link previews

When someone shares a short link in WhatsApp, iMessage, Slack, X or LinkedIn, the app asks Vialb what the link is
about. The answer always has a title and a picture.

## Where the picture comes from

The first one that exists:

1. The owner's own picture ("Image link" in the form, `ogImageUrl` in the API).
2. The card the owner designed ([Social card studio](social-cards.md)).
3. **The share picture of the page the link leads to** (its `og:image`).
4. A card with the link's title and address, drawn by Vialb at `/{code}/card`.

The title and text follow the same idea: the owner's preview title, then the link's title, then the page's own title,
then the page's host name; the owner's description, then the page's.

**Nothing about the page is ever shown** for a link with a password or a content warning. The page is not even read,
and what was read before the password was set stays hidden. Those links get a card with the owner's title.

## When a page is read

- Right after a link is made or its address changes, once the answer has been sent.
- When an app asks about a link nobody has read yet (older links, imports). The app waits up to 2.5 seconds; a slower
  page is still kept for the next one who asks.
- Again every week, by the `link-previews` [job](jobs.md). A page that does not answer is tried again after 1, 6 and
  24 hours, then weekly, and what it said before is kept meanwhile.
- While someone types an address in the link form, and with its **Refresh from website** button
  (60 reads per person and 10 minutes).

Apps keep previews on their side too. After a change, an app that already showed the link may show the old picture for
a while.

## Safety

- Same protection as [Link health](link-health.md): public addresses only, checked when the socket connects and again
  on every redirect (at most 5). `HEALTH_ALLOW_PRIVATE_TARGETS=true` turns that off for both.
- 6 seconds for everything, and at most 1.5 MB after unpacking. Reading stops at the end of the page's head.
- Only web pages that answer `200` count, so "Just a moment…" and error pages never become a title.
- Only `https://` pictures are used. The picture is never copied: apps load it from the website it belongs to.
- The page's HTML is read in one pass by a small scanner (`page-meta.ts`) and never stored.
- `User-Agent: VialbBot/1.0 (link previews; +SITE_URL)`.

`DESTINATION_PREVIEWS=false` turns all of this off. Links then use only their own title, and card 4 as their picture.

## Implementation map

| Part                  | Where                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| What an app is told   | `shareMetaOf` in `src/server/lib/share-text.ts`, `RedirectService.resolve`, `renderPreviewHtml`      |
| Reading pages         | `src/server/adapters/page-reader.ts`, `src/server/lib/page-meta.ts`                                  |
| When to read          | `src/server/services/link-preview.service.ts`                                                        |
| Storage and migration | `link_previews`, `0022_link_previews.sql`                                                            |
| The automatic card    | `src/lib/share-card.ts`, letters as shapes in `src/lib/outlined-text.ts`, `CardService`              |
| In the form           | `use-destination-preview.ts`, `share-picture.ts`, `components/website-preview.tsx`                   |
| Tests                 | `tests/unit/{page-meta,page-reader,link-preview.service}.test.ts`, `tests/e2e/link-previews.spec.ts` |
