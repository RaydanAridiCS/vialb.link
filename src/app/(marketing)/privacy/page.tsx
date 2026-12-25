import type { Metadata } from "next";
import Link from "next/link";
import { ContactDetails } from "@/features/marketing/components/contact-details";
import { LegalPage, type LegalSection } from "@/features/marketing/components/legal-page";
import { formatLifetime, getLegalFacts, LEGAL_UPDATED_AT } from "@/features/marketing/legal";
import { APP_NAME } from "@/lib/constants";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata("/privacy");

export default async function PrivacyPage() {
  const facts = await getLegalFacts();
  const thirdParties = [
    facts.captcha
      ? {
          name: "Cloudflare Turnstile",
          use: "checks that a person, not a bot, is creating a link without an account, leaving an email address on a bio page or reporting something.",
        }
      : null,
    facts.safeBrowsing
      ? {
          name: "Google Safe Browsing",
          use: "receives the destination URL of a new or edited link to check it for malware and phishing. It is never called when someone clicks a link.",
        }
      : null,
    facts.github
      ? { name: "GitHub", use: "lets you sign in with your GitHub account if you choose to." }
      : null,
    facts.google
      ? { name: "Google", use: "lets you sign in with your Google account if you choose to." }
      : null,
    facts.email
      ? {
          name: "Resend",
          use: "delivers our emails, such as password reset links, so it receives your email address and the message.",
        }
      : null,
    facts.pixels
      ? {
          name: "Meta and Google advertising tags",
          use: "run only on links whose owner added them, and only after the visitor accepts on the page shown first (see “Links with advertising pixels”).",
        }
      : null,
    {
      name: "YouTube, Vimeo, Spotify, SoundCloud and Apple Music",
      use: "show a video or song on a bio page, and are contacted only after the visitor presses play (see “When someone opens a bio page”).",
    },
    {
      name: "Linktree",
      use: "is asked for a public Linktree page when a signed-in person enters its name to bring their links over. The request comes from our server and says nothing about who asked.",
    },
  ].filter((item) => item !== null);

  const sections: LegalSection[] = [
    {
      id: "visitors",
      title: "When someone clicks a short link",
      body: (
        <>
          <p>To show link owners useful statistics, each click records:</p>
          <ul>
            <li>the time of the click;</li>
            <li>
              an approximate location (country, region and city)
              {facts.cdnGeo || facts.localGeo
                ? ", worked out from the IP address at the moment of the click"
                : " when it is available"}
              ;
            </li>
            <li>the browser, operating system and device type, read from the browser&apos;s user agent;</li>
            <li>the website the visitor came from, without its query string;</li>
            <li>UTM campaign tags present on the link;</li>
            <li>the browser&apos;s preferred language, and whether the visitor looks like a bot;</li>
            <li>
              an anonymous visitor ID, made by hashing the IP address and user agent together with a value
              that changes every day.
            </li>
          </ul>
          <p>
            <strong>The visitor&apos;s IP address and full user agent are not stored.</strong> Because the
            hashing value changes daily, the visitor ID cannot be used to follow the same person from one day
            to the next. Visiting a short link does not set any cookies
            {facts.pixels ? ", except on links with advertising pixels (see below)" : ""}.
          </p>
          {facts.retentionDays > 0 ? (
            <p>Click records are deleted after {formatLifetime(facts.retentionDays * 24)}.</p>
          ) : null}
        </>
      ),
    },
    {
      id: "bio-pages",
      title: "When someone opens a bio page",
      body: (
        <>
          <p>
            A bio page is a public page at an address like <code>/@name</code>. So that its owner can see how
            many people visit, each visit records the time, the country when it is available, the type of
            device, the website the visitor came from, and the same daily-changing visitor ID as for clicks.
            The IP address is not stored and no cookies are set.
            {facts.retentionDays > 0
              ? ` These records are deleted after ${formatLifetime(facts.retentionDays * 24)}.`
              : ""}
          </p>
          <ul>
            <li>
              <strong>Videos and music.</strong> Nothing is loaded from the video or music service until the
              visitor presses play. From then on that service receives the visitor&apos;s IP address and
              browser, and may set its own cookies.
            </li>
            <li>
              <strong>Pictures from elsewhere.</strong> An owner can use a profile picture that is stored on
              another website. The visitor&apos;s browser then loads it from there, and that website can see
              the IP address and browser.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "sign-ups",
      title: "When you leave your email address on a bio page",
      body: (
        <>
          <p>
            The owner of a bio page can put a form on it for your email address. We store the address, the
            sentence you agreed to and the time, for that owner only. Your IP address is not stored with it.
          </p>
          <p>
            The owner can see the address, download it and write to you with their own tools, and is
            responsible for what they do with it. {APP_NAME} does not write to it. To be removed, ask the
            owner, or the person or organization that runs this instance. The address is also deleted when the
            owner removes it, or deletes the page or their account.
          </p>
        </>
      ),
    },
    {
      id: "reports",
      title: "When you report a link or a page",
      body: (
        <>
          <p>
            We store which link or page you reported, the reason you picked, what you wrote and the time. We
            do not ask who you are, and we do not store your IP address or account with the report. The
            address is only used for up to a day, to stop the same person from sending many reports.
          </p>
          <p>
            Only the administrators of this instance can read reports. When someone deletes their account, the
            reports about their links and their bio page are deleted too.
          </p>
        </>
      ),
    },
    ...(facts.pixels
      ? [
          {
            id: "pixels",
            title: "Links with advertising pixels",
            body: (
              <>
                <p>
                  A link owner can add a Meta Pixel or a Google tag to a link. Visitors to such a link first
                  see a page that asks whether to allow them.
                </p>
                <ul>
                  <li>
                    <strong>If you accept,</strong> the tag loads from Meta or Google and may read or set its
                    own cookies and send information about your visit, including your IP address and browser,
                    to that company. The link owner then receives audience data from them, not from us. Your
                    choice is remembered for 6 months in a cookie on this site.
                  </li>
                  <li>
                    <strong>If you decline,</strong> or your browser sends a Global Privacy Control or Do Not
                    Track signal, nothing is loaded and you are taken straight to the destination.
                  </li>
                  <li>Link previews shown by messaging apps never run these tags.</li>
                </ul>
              </>
            ),
          },
        ]
      : []),
    {
      id: "account",
      title: "When you create an account",
      body: (
        <>
          <p>To run your account we store:</p>
          <ul>
            <li>your name and email address;</li>
            <li>your password, stored only as a hash;</li>
            <li>
              your sign-in sessions, including the IP address and user agent of the device that signed in;
            </li>
            <li>your two-factor authentication settings, if you turn that on;</li>
            <li>the links you create, their settings and their click statistics;</li>
            <li>
              your bio page, if you make one: what you put on it, its visit statistics, and the email
              addresses people leave there;
            </li>
            <li>
              the pictures you upload for links and bio pages. They are made smaller and saved without hidden
              details such as the place where a photo was taken. Anyone who has a picture&apos;s address can
              open it. Pictures that are not used anywhere are deleted automatically;
            </li>
            <li>
              the teams you belong to and your role in them. Other members of a team can see your name, your
              email address and the team&apos;s links with their statistics, including links you made.
            </li>
          </ul>
          <p>
            The operator can see accounts, links and their statistics, to run the service and stop abuse. They
            cannot see your password, and the admin pages do not show where or when you sign in. They also see
            what visitors reported about your links and your bio page.
          </p>
        </>
      ),
    },
    ...(facts.anonymousLinks
      ? [
          {
            id: "anonymous",
            title: "Links created without an account",
            body: (
              <p>
                You can shorten a link without signing up. These links stop working after{" "}
                {formatLifetime(facts.anonLinkTtlHours)}. To limit abuse we keep a hashed form of the IP
                address that created the link, never the address itself. Your browser keeps a private token so
                you can add the link to an account later.
              </p>
            ),
          },
        ]
      : []),
    {
      id: "storage",
      title: "Cookies and browser storage",
      body: (
        <ul>
          <li>
            <strong>Session cookie.</strong> Set when you sign in, so you stay signed in. It is removed when
            you sign out.
          </li>
          <li>
            <strong>Theme.</strong> Your light or dark mode choice is saved in your browser.
          </li>
          {facts.pixels ? (
            <li>
              <strong>Advertising choice.</strong> Remembers whether you accepted or declined advertising
              pixels on links that use them. Kept for 6 months; only set after you choose.
            </li>
          ) : null}
          {facts.anonymousLinks ? (
            <li>
              <strong>Link tokens.</strong> Tokens for links you created without an account are saved in your
              browser until they are added to an account.
            </li>
          ) : null}
        </ul>
      ),
    },
    {
      id: "third-parties",
      title: "Other services",
      body: (
        <>
          <p>This instance uses these services, and only for the purpose described:</p>
          <ul>
            {thirdParties.map((service) => (
              <li key={service.name}>
                <strong>{service.name}</strong> {service.use}
              </li>
            ))}
          </ul>
          <p>Each of them handles data under its own privacy policy.</p>
        </>
      ),
    },
    {
      id: "choices",
      title: "Your choices",
      body: (
        <ul>
          <li>
            Download a copy of your account data, links and bio page at any time from{" "}
            <Link href="/dashboard/settings" className="underline underline-offset-4">
              Settings
            </Link>
            .
          </li>
          <li>
            Delete your account from Settings. This removes your account, your links and their click records,
            and your bio page with its statistics and the addresses people left on it.
          </li>
          <li>Disable or delete any link you own from your dashboard.</li>
        </ul>
      ),
    },
    {
      id: "changes",
      title: "Changes and contact",
      body: (
        <p>
          If this policy changes, the date at the top of this page changes with it. For questions about your
          data, contact <ContactDetails />.
        </p>
      ),
    },
  ];

  return (
    <LegalPage
      title="Privacy policy"
      updatedAt={LEGAL_UPDATED_AT}
      intro={
        <p>
          {APP_NAME} is built to collect as little as possible. This page explains what is recorded when you
          use this instance, and what you can do about it.
        </p>
      }
      sections={sections}
      related={{ href: "/terms", label: "Terms of use" }}
    />
  );
}
