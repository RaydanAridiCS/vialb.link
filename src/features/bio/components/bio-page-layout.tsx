import type { CSSProperties } from "react";
import { reportPath } from "@/lib/abuse-reports";
import { SOCIAL_RULES } from "@/lib/bio";
import { resolveLook, type BioLook } from "@/lib/bio-style";
import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { BioPageDto } from "@/server/services/bio.service";
import { BioBlocksView, buttonStyle, type SignupForm } from "./bio-blocks-view";
import { ShareButton } from "./share-button";
import type { SignupCaptcha } from "./signup-preview";
import { SocialIcon } from "./social-icon";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--bio-ring)";
const FOOTER_LINK = cn("underline underline-offset-4 hover:opacity-80", FOCUS);

/**
 * How a link-in-bio page is drawn, without anything that needs Next.js or the server: the showcase kit and the videos
 * in `studio/` draw the same page. `BioPageView` adds the working sign-up form. The look is applied inline, so the
 * page keeps it whatever the app theme is.
 *
 * A phone is filled edge to edge. On a wide screen the page is a panel in the middle, about as wide as a large phone.
 */
export function BioPageLayout({
  page,
  preview = false,
  captcha = null,
  Signup,
}: {
  page: BioPageDto;
  /** Nothing can be followed, and headings do not count as the surrounding page's. */
  preview?: boolean;
  captcha?: SignupCaptcha | null;
  /** The form behind "sign-up" blocks; without it they are drawn but do nothing. */
  Signup?: SignupForm;
}) {
  const look = resolveLook(page.theme, page.style, page.backgroundUrl !== null);
  const name = page.displayName ?? `@${page.handle}`;
  const style = {
    background: look.bg,
    color: look.fg,
    fontFamily: look.fontFamily,
    "--bio-ring": look.fg,
  } as CSSProperties;
  // The preview sits inside another page, which has its own <main> and heading.
  const Main = preview ? "div" : "main";
  const Name = preview ? "p" : "h1";
  const hero = look.header === "hero" && page.avatarUrl !== null;
  const card = page.backgroundUrl !== null && look.veil === null;
  const socials = <Socials page={page} look={look} preview={preview} />;

  const body = (
    <div
      style={style}
      className={cn(
        "relative isolate flex flex-col items-center px-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))]",
        hero && !card ? "pt-0" : "pt-10",
        // `clip`, not `hidden`: the background picture is sticky, and `hidden` would stop it following the window.
        preview
          ? "min-h-full"
          : "min-h-svh sm:mx-auto sm:min-h-[calc(100svh-5rem)] sm:max-w-[30rem] sm:overflow-clip sm:rounded-[2rem]",
      )}
      data-testid="bio-page"
    >
      {page.backgroundUrl ? <Background url={page.backgroundUrl} look={look} preview={preview} /> : null}
      <ShareButton
        inert={preview}
        title={name}
        style={buttonStyle(look, { shadow: false })}
        className={cn("absolute end-4 top-4 z-10", FOCUS)}
      />
      <Main
        className={cn(
          "flex w-full max-w-md flex-1 flex-col items-center text-center",
          card && "overflow-hidden px-5 pb-8",
          card && !hero && "pt-8",
        )}
        style={card ? { background: look.bg, borderRadius: look.radius } : undefined}
      >
        {hero && page.avatarUrl ? (
          <Picture
            url={page.avatarUrl}
            className="mb-1 aspect-square w-[calc(100%+2.5rem)] max-w-none object-cover"
            background={look.muted}
          />
        ) : page.avatarUrl ? (
          <Picture
            url={page.avatarUrl}
            className="size-24 rounded-full object-cover"
            background={look.muted}
          />
        ) : (
          <div
            aria-hidden
            className={cn(
              "grid size-24 place-items-center rounded-full text-3xl",
              look.displayFont ? "font-display" : "font-semibold",
            )}
            style={{ background: look.button, color: look.buttonFg }}
          >
            {[...name.replace(/^@/, "")][0]?.toUpperCase()}
          </div>
        )}

        <Name
          className={cn(
            "mt-4 text-2xl break-words",
            look.displayFont ? "font-display" : "font-semibold tracking-tight",
          )}
          dir="auto"
        >
          {name}
        </Name>
        {page.displayName ? (
          <p className="mt-0.5 text-sm" style={{ color: look.muted }}>
            @{page.handle}
          </p>
        ) : null}
        {page.bio ? (
          <p dir="auto" className="mt-3 text-[0.95rem] leading-relaxed whitespace-pre-line">
            {page.bio}
          </p>
        ) : null}

        {look.socials === "top" ? socials : null}
        {page.blocks.length > 0 ? (
          <BioBlocksView blocks={page.blocks} look={look} inert={preview} captcha={captcha} Signup={Signup} />
        ) : preview ? (
          <p className="mt-7 text-sm" style={{ color: look.muted }}>
            Your links will appear here.
          </p>
        ) : null}
        {look.socials === "bottom" ? socials : null}
      </Main>

      {page.showBadge || !preview ? (
        <footer
          className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs"
          style={
            card
              ? {
                  background: look.bg,
                  color: look.muted,
                  borderRadius: look.radius,
                  padding: "0.35rem 0.75rem",
                }
              : { color: look.muted }
          }
        >
          {!page.showBadge ? null : preview ? (
            <span>Powered by {APP_NAME}</span>
          ) : (
            // A plain link: followers rarely press it, so the home page is not loaded ahead of time.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/" className={FOOTER_LINK}>
              Powered by {APP_NAME}
            </a>
          )}
          {/* Also without the badge: whoever runs a bad page would be the first to hide it. */}
          {preview ? null : (
            <a href={reportPath(`@${page.handle}`)} rel="nofollow" className={FOOTER_LINK}>
              Report this page
            </a>
          )}
        </footer>
      ) : null}
    </div>
  );
  // The preview is already inside something the size of a phone.
  if (preview) return body;
  return (
    <div className="min-h-svh sm:px-6 sm:py-10" style={{ background: look.surround }}>
      {body}
    </div>
  );
}

function Picture({ url, className, background }: { url: string; className: string; background: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already small, or a remote address next/image has no allow-list for
    <img
      src={url}
      alt=""
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      style={{ background }}
    />
  );
}

/** The picture stays put while the page scrolls over it; the veil makes any picture safe to write on. */
function Background({ url, look, preview }: { url: string; look: BioLook; preview: boolean }) {
  return (
    <div aria-hidden className="absolute inset-0 -z-10">
      <div className={cn("sticky top-0 w-full", preview ? "h-full max-h-[33.5rem]" : "h-svh")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already a small file, served by this site */}
        <img src={url} alt="" decoding="async" className="size-full object-cover" />
        {look.veil === null ? null : (
          <div className="absolute inset-0" style={{ background: look.bg, opacity: look.veil }} />
        )}
      </div>
    </div>
  );
}

function Socials({ page, look, preview }: { page: BioPageDto; look: BioLook; preview: boolean }) {
  if (page.socials.length === 0) return null;
  const style = buttonStyle(look, { shadow: false });
  return (
    <ul className={cn("flex flex-wrap justify-center gap-3", look.socials === "top" ? "mt-5" : "mt-8")}>
      {page.socials.map((social) => {
        const content = (
          <>
            <SocialIcon platform={social.platform} className="size-5" />
            <span className="sr-only">{SOCIAL_RULES[social.platform].label}</span>
          </>
        );
        return (
          <li key={`${social.platform}:${social.url}`}>
            {preview ? (
              <span className="grid size-11 place-items-center rounded-full" style={style}>
                {content}
              </span>
            ) : (
              <a
                href={social.url}
                // Mail and phone links open an app, and would leave an empty tab behind.
                target={social.url.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer nofollow ugc"
                className={cn(
                  "grid size-11 touch-manipulation place-items-center rounded-full transition-[opacity,transform] [-webkit-tap-highlight-color:transparent] hover:opacity-85 active:scale-95 motion-reduce:active:scale-100",
                  FOCUS,
                )}
                style={style}
              >
                {content}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
