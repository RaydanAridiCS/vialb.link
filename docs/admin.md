# The admin area

`/admin` is for the people who run an instance. The first account becomes an administrator, and so does the
address in `ADMIN_EMAIL`; administrators can make other people administrators from the Users page.

| Page          | What it is for                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Instance      | Totals, [instance settings](configuration.md#instance-settings-in-the-admin-ui) and background jobs    |
| Users         | Find an account by email, change roles, ban and unban                                                  |
| A user's page | One account: its details, the links that person made, their bio page, and admin actions on the account |
| All links     | Every link on the instance, anonymous ones included; disable or delete abusive links                   |
| Reports       | Links and bio pages that visitors reported, waiting for a decision                                     |
| Admin log     | What administrators did                                                                                |

## What administrators can see

- **Accounts**: name, email address and whether it is verified, role, whether two-factor authentication is on, how
  the person signs in (email and password, Google, GitHub), the day they joined, and whether they are banned and why.
- **Links and their statistics**: every link, its settings and its report, like the owner sees them.
- **Totals per person**: how many links they made, the clicks on those links, and the name of their bio page.
- **Totals for the instance**: accounts, links and clicks.
- **Reports**: what visitors reported, why, and what they wrote. Never who reported it.

## What they cannot see

- **Passwords**: only a hash is stored. Two-factor secrets and API keys are never shown either.
- **Where and when people sign in**: sessions keep the IP address and browser of each sign-in, for the person's own
  security, but the admin area does not show them. There is no "last active" and no timeline of what someone did.
- **Sign-up addresses from bio pages**: the email addresses visitors leave on someone's bio page are shown to the
  page's owner only.
- **Visitors' IP addresses**: they are never stored (see the [security model](architecture.md#security-model)).
- **Someone else's account from the inside**: there is no "sign in as this person".

Better Auth's admin plugin comes with HTTP endpoints for some of these, such as signing in as another user and
listing someone's sessions. Vialb closes all of them (`CLOSED_ADMIN_PATHS` in `src/server/auth/auth.ts`, answered
with `404`). The app uses the few it needs from the server only, so every ban and role change also reaches the admin
log.

## Reports

Anyone can report a short link or a bio page at `/report`, without an account. "Report this page" is at the bottom
of every bio page, also when its owner hides the badge. "Report this link" is on the password page and on the preview
page before a redirect. Links that redirect at once have no page to put it on, so the form is also in the footer of
the site.

**Nothing goes offline by itself**, however many reports there are; otherwise a few people could take down anyone's
page. The Reports page shows one entry per link or page, the most reported first, with the reasons, what people wrote,
the owner, and every address a link can lead to, [smart routing](smart-routing.md) included. Those addresses are text, not
links. The number next to "Reports" in the menu is how many entries wait.

| Decision                | What it does                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| Delete link             | The link stops working for good. Its owner can switch a disabled link back on, but not a deleted one |
| Ban owner               | For a bio page: bans the account, which takes the page offline                                       |
| Nothing wrong, or Close | Closes the reports and changes nothing else                                                          |

Banning someone from any admin page closes the reports about their bio page. Reports about their links stay, because
the links keep working. A link or page that is reported again comes back with a note of how many reports were closed
before. A report about a button on a bio page counts as a report about that page and names the button.

**Limits.** 10 reports an hour per visitor address. The same address counts once a day for the same link or page, and
50 reports a day are kept for one link or page. Past those two the visitor still gets a thank-you and nothing is
stored. With Turnstile set up, visitors who are not signed in pass a check first.

**Privacy.** The table `abuse_reports` holds what was reported, the reason, the note and the time. It has no field for
who reported it. Reports are deleted with the account they are about.

Email about new reports is not included: look at the number in the menu.

## The admin log

The log records what administrators do, not what users do. One row per action, newest first:

| Action                                              | Recorded with                                        |
| --------------------------------------------------- | ---------------------------------------------------- |
| Ban, unban                                          | the account, and the reason for a ban                |
| Make admin, make regular user                       | the account and the new role                         |
| Change instance settings                            | which settings changed (not their values)            |
| Run a background job by hand                        | the job                                              |
| Edit, disable, enable or delete someone else's link | the short code, and for an edit which fields changed |
| Dismiss reports                                     | the short code or the account                        |

Changes administrators make to their own links are not logged. Neither are smaller link changes made from other
screens (folders, QR options, the stats page, the preview page).

A user is stored as an id only. When an account is deleted, its log rows stay, but show "a deleted account" instead
of a name. An administrator who deletes their own account shows up as "a deleted administrator".

The table is `admin_actions`; it is never cleaned up automatically.

## Keeping bots out

- **Turnstile on sign-up.** With `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` set, the sign-up form with an email
  and password shows a Cloudflare Turnstile check, and Better Auth refuses `/sign-up/email` without a valid token.
  Google and GitHub sign-ups do not need it. The same keys protect anonymous links, bio page sign-up forms and the report form.
- **Verified email addresses.** `REQUIRE_EMAIL_VERIFICATION=true` makes people confirm their address before they can
  sign in. It needs working email (`RESEND_API_KEY` and `EMAIL_FROM`); without it the server logs a warning at
  startup, because nobody could finish signing up.

The Users page marks addresses that are not verified, and a user's page says whether theirs is.
