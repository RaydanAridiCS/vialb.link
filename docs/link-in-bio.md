# Link-in-bio pages

Every account can have one public page at **`/@handle`**: a name, a picture, a short bio, social
icons, and below them links and other content in the order you choose. It is meant for the single link you can put in an Instagram, TikTok or X
profile. Edit it under **Bio page** in the dashboard; the preview next to the form shows the page as
you type.

```
https://vialb.link/@alice
```

## What is on a page

| Part         | Rules                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| Handle       | 3-30 characters: lowercase letters, digits and `_`. `@Alice` and `alice` are the same page. See [Handles](#handles). |
| Name         | Up to 60 characters. Without one, the page shows `@handle`.                                                          |
| Bio          | Up to 160 characters, line breaks kept. Shown as plain text, never as markup.                                        |
| Picture      | Upload one, or give an `https://` link to one. An upload wins. Without either, a circle with your initial is shown.  |
| Look         | One of 12 ready-made looks, one of six palettes, or your own colours. See [Look](#look).                             |
| Social links | Up to 20 round icons. See [Social links](#social-links).                                                             |
| Content      | Up to 100 blocks, in the order you set. See [Content](#content) and [Links](#links).                                 |
| Badge        | A small "Powered by Vialb" credit at the bottom. On by default, off with one switch.                                 |
| Published    | One button, separate from saving. A draft is only visible to you. Unpublished and unknown handles both answer `404`. |

## Handles

- Stored lowercase and unique across the instance. Visiting `/@Alice` redirects to `/@alice`.
- The reserved short-code names (`admin`, `api`, `dashboard`, ...) and a few names that could pass for
  staff (`support`, `help`, `team`, `vialb`, ...) cannot be taken.
- The form checks availability when you leave the field. The server checks again when you save, so two
  people racing for a handle cannot both get it.
- Banks, known brands, adult words, insults and words like `support` next to a brand are refused, for handles and for
  custom short codes. The lists are in `src/server/lib/protected-words.ts`. An admin adds names, or releases one to its
  real owner, under **Names people can take** on `/admin`. This applies to admins too. Names already in use stay.
- Changing the handle is limited to 5 times per day. The old handle is free for anyone as soon as you move.
- A short code that merely starts with `u` (for example `/uxyz123`) is unaffected; only `/@name` is a bio page.

## Look

The first step and the **Design** tab offer 12 **ready-made looks** (`src/lib/bio-looks.ts`). Picking one fills in the
choices below, so it is a starting point and not a mode. Under **Design**, next to a live preview:

- **Colours.** A ready-made palette, or five colours of your own: background, text, buttons, text on buttons, and links
  that stand out. Text that has less than 4.5 : 1 contrast is refused, in the editor and again on the server. Quieter text
  and the text on links that stand out are worked out from your colours, with the same limit.
- **Background picture.** It stays in place while the page scrolls. Text on it stays readable either way: a **veil** of your
  background colour, exactly as strong as the worst possible pixel needs, or a solid **card** under the text.
- **Buttons** filled, outlined or with a hard shadow; **corners** square, rounded or round.
- **Font**: the site's own, or a serif, typewriter or device font. None of them makes visitors download anything extra.
- **Your picture** round above the name or large across the top, and **social icons** under the bio or at the end.

Pages made before there was a choice keep the look they had. The rules are in `src/lib/bio-style.ts`.

## Social links

Up to 20 round icons, in the order you add them: the usual networks plus WhatsApp, Telegram, Threads, Snapchat, Discord,
Pinterest, Reddit, Bluesky, Mastodon, SoundCloud, Apple Music, Patreon, Ko-fi, Substack, Medium, Behance, Dribbble, a
website, an email address and a phone number. The list is in `src/lib/bio.ts`.

- Paste a profile link, or just the handle where the network has a predictable address.
- A link has to be on that network's own site, so a "Spotify" icon cannot lead somewhere else.
- A website and a Mastodon server can be anywhere, so those go through the same checks as any destination.
- Phone and WhatsApp numbers need their country code.
- Brand icons come from [simple-icons](https://simpleicons.org) (CC0). It has no LinkedIn mark, so that network shows a
  plain link icon.

## Settings

- **Send everyone to one link.** Visitors go straight to that link (and the click is counted) until you turn it off. It
  stops by itself while the link is hidden, scheduled, expired or disabled, and for good when it is removed. Search engines
  and link previews still see the page.
- **Title and description** for search results and shared links. Empty uses the name and the bio.
- **Hide from search engines** adds `noindex, nofollow`.
- The picture in shared links shows your uploaded picture, name and bio in the page's own colours and corners:
  `/api/bio/<handle>/card.png` (`src/lib/bio-card.ts`). Its address changes when the page does, so apps fetch a new one.
  A picture that lives on another website is not fetched; the card shows your initial instead.
- **QR code** for the page, as PNG or SVG, next to the copy button. Visitors have a **share** button.

## On your profiles

Publishing opens **Add to profiles**: the address to copy, and where Instagram, TikTok, X, YouTube and LinkedIn keep the
link on a profile. The steps come from each app's help pages and live in `src/lib/profile-steps.ts` with their source.
TikTok only offers a link from 1,000 followers or with a verified business account.

Pages are made for the browsers inside those apps: the phone's bars take the colour of the page, buttons answer a press,
and the share button still copies the address where the clipboard is blocked. On a wide screen the page is a panel in the
middle, about as wide as a large phone, on a slightly different tone of its own background colour.

## Content

A page is a list of blocks. Drag them by their handle, or use the arrow buttons or the keyboard.

| Kind                  | What visitors see                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| Link                  | A button. The only kind with a short link behind it, so the only kind with a click count. See [Links](#links).  |
| Heading, Text         | A line that starts a section, or up to 600 characters with line breaks kept.                                    |
| Video or music        | A player for YouTube, Vimeo, Spotify, SoundCloud or Apple Music.                                                |
| Email sign-up         | A form for an email address. See [Email sign-up](#email-sign-up).                                               |
| Questions and answers | Up to 12 questions that open one by one.                                                                        |
| Contact card          | Name, job, phone, email and website, with a button that saves them to the visitor's address book (`.vcf` file). |

Every block can be hidden, or shown only **from** and **until** a moment you pick (in your own time zone).

**Players load only when a visitor presses the block.** Until then nothing is asked from YouTube or the others, not
even a thumbnail. The address of the player is built from the id in your link, never taken over as you typed it, and
it runs in a sandboxed frame that cannot send the page somewhere else. The security policy allows those five hosts on
`/@handle` and nowhere else (`src/proxy.ts`).

## Links

A link block is a **short link in disguise**. Adding one creates a hidden link behind it, and the page
points at `/{code}`, so the normal redirect runs and every click is recorded by the usual analytics
(country, device, referrer, ...). Under **More options** a link can have:

- a **picture**, small beside the label or large above it,
- the **accent colour**, to make it stand out,
- a **warning** before it opens (sensitive content, 18+), shown on the page before the destination,
- a **password**.

How the hidden links are treated:

- They are **kept out of** the Links list, the tag filter, the REST API list and the "total links" number,
  so a page with ten links does not bury your real ones.
- They are **kept in** your data export, and in the admin "all links" view for abuse review.
- They do not use your 60-links-per-hour creation budget. Blocks have their own limit of 150 per hour.
- Each one goes through the same destination checks as any link: only `http(s)`, no credentials,
  no links back to this instance, the admin domain blocklist, and Safe Browsing when configured.
- Removing a link block, or the whole page, deletes its link (the short code stays reserved).
- If the hidden link is deleted elsewhere (an admin can do that), the editor says "Link deleted". Edit the block and
  give it an address to get a new one.
- Click counts are shown next to each link in the editor.

Visitors only see link blocks whose link is **working**: a button whose link was disabled, has expired or has
used up its visit limit disappears from the public page (the editor marks it). A password-protected
link stays; the visitor meets the password page.

## Moving from Linktree

The front page has a **Pick your address** box. It takes the name to `/dashboard/bio?handle=<name>`, through sign-up and
email verification when needed, where the create step starts with it and says whether it is free. The box itself does not say
so, because the answer would also reveal unpublished pages.

**Content > Import from Linktree** brings links over in two ways. Nothing is added before the owner has seen the list and
chosen.

- **Your Linktree**: enter the name or the address. The server reads `https://linktr.ee/<name>` once, as any visitor would.
  It offers the links, the titles of groups as headings, videos and music as players, and fills in the name, the text and
  the social profiles where the page here has none. Pictures, colours, schedules, locks and sign-up forms are not copied.
- **Or paste a list**: one link per line, such as `My shop, https://example.com/shop`. A title may also be on the line above
  its address. This needs no request to Linktree and works for any other service.

Adding goes through the same checks and limits as by hand, ten items per request. What is refused is listed with the reason,
and an address that is already on the page is not chosen again.

Linktree has no public interface for this, so the server reads the data the page carries for its own script
(`src/lib/page-import.ts`). When Linktree changes it, reading stops with a message and pasting still works. The host is fixed,
private addresses are refused, redirects are not followed, the answer may take 8 seconds and 3 MB, and each person can read
20 pages an hour. An instance without outbound access can only use pasting.

## Email sign-up

Visitors type an address and tick a box: "I agree that Alice keeps my address and may email me." The sentence is fixed, so
it always names who gets the address. The **Audience** tab lists the addresses, finds one, removes one and exports all of
them as CSV with the date and the sentence that was agreed to.

- Vialb **sends nothing** to these addresses, not even a confirmation. They are unconfirmed: anyone can type any address.
  Move them to a newsletter tool and ask for confirmation there.
- A new and a known address get the same answer, so nobody can test who is on a list.
- Limits: 10 sign-ups an hour per visitor address, 300 an hour and 5,000 in total per page. A hidden field stops simple
  bots, and the form asks for a captcha where the instance has one (loaded only when someone uses the form).
- Only the address, the sentence and the time are stored. The IP address is not.
- The list is deleted with the page, and the delete dialog says so.

## Insights

The **Insights** tab shows views, visitors, clicks and the click rate next to the period before, views and clicks over
time, clicks per link, and where visitors come from (site, country, device).

- A view is one person opening the published page. Bots, link previews, browser prefetches, drafts, unknown names and the
  preview in the editor are not counted. Your own visits are.
- While everyone is sent to one link, nobody sees the page, so only the click is counted.
- Visitors are counted once per UTC day, with the same daily-salted hash as clicks. The IP address is not stored.
- Click rate is clicks per 100 views. It can pass 100% when people open several links.
- Clicks cover the links that are on the page now, the way they are counted everywhere else (without bots).
- Views are kept as long as clicks are ([retention](retention.md)) and are deleted with the page.

## Privacy and security

- A contact card is public: anyone who opens the page can read what is on it.
- All text is rendered as text. A bio or label like `<script>` is shown literally (tested).
- Outbound social links open in a new tab with `rel="noopener noreferrer nofollow ugc"`.
- Uploaded pictures are served by this site. A picture **link** is loaded **from the address you give**. Whoever runs that server can see the IP address
  and browser of visitors who load your page, the same as any hot-linked image. Vialb sends no referrer
  with it. Prefer an image host you trust.
- The account export (**Settings > Export my data**) contains the page, its blocks and the collected addresses. Visit
  statistics are not in it.
- The [privacy page](../src/app/%28marketing%29/privacy/page.tsx) describes visits, sign-ups, players, uploads and the Linktree
  import. **Read it before you go live**: it describes what the software does, it is not legal advice.
- A banned account's page answers `404`.
- Published pages can be found in search engines: `robots.txt` allows `/@...`, the sitemap lists them, and they carry
  `ProfilePage` data. With **Hide from search engines** a page says `noindex` and is not in the
  sitemap. Pages without a visible block, and pages that send visitors straight to a link, are not listed. Drafts and unknown names are `404`.
- The page is rendered per request, like the rest of the app, so it works with the nonce-based CSP.

## URLs, internally

A folder named `@x` is a parallel-route slot in the Next.js App Router, so `/@handle` cannot be a route
folder. Instead `next.config.ts` rewrites `/@:handle` to the real page at `src/app/u/[handle]`, and
`src/proxy.ts` sends the internal `/u/handle` and the percent-encoded `/%40handle` back to `/@handle`
with a `308`, so each page has one address. `u` and `verify-email` are in the reserved short-code list.

## Not included (yet)

- A REST API for bio pages (the dashboard is the only editor for now).
- Custom domains for bio pages, and taking a page offline without banning its owner (see [reports](admin.md#reports)).

## Implementation map

| Part                       | Where                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Handle, social-link rules  | `src/lib/bio.ts`, blocks in `src/lib/bio-blocks.ts`, players in `src/lib/embeds.ts`, palettes in `src/lib/palettes.ts`         |
| Tables and migration       | `src/server/db/schema/bio.ts`, `links.kind`, `0003`, `0017` to `0021`                                                          |
| Repository (+ in-memory)   | `src/server/repositories/{bio.repository.ts,drizzle/…,in-memory/…}`                                                            |
| Service                    | `src/server/services/bio.service.ts`, `LinkService.createManaged`                                                              |
| Server actions and schemas | `src/features/bio/{actions,schemas}.ts`                                                                                        |
| Page, editor, icons        | `src/features/bio/components/*`, `src/app/u/[handle]/page.tsx`, `/dashboard/bio`                                               |
| URL rewrite                | `next.config.ts` (`rewrites`), `src/proxy.ts`                                                                                  |
| Tests                      | `tests/unit/bio*.test.ts`, `tests/component/bio.test.tsx`, `tests/integration/bio.repository.test.ts`, `tests/e2e/bio.spec.ts` |
