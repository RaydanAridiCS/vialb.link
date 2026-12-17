# Studio

Reels and pictures for social media, made with [Remotion](https://www.remotion.dev) from the same components the site
uses (`src/features/showcase`). Change the site's phone, QR card or colours, and the next render shows it.

The app does not need this folder. It has its own lockfile, and the app's install, checks, build and Docker image leave
it out.

## Set up

```sh
pnpm install            # in the main folder, once: the components use the app's packages
cd studio
pnpm install
```

## Use

| Command           | What it does                                                   |
| ----------------- | -------------------------------------------------------------- |
| `pnpm run studio` | Opens the editor on http://localhost:3480, with a live preview |
| `pnpm run reel`   | Renders the reel, light and dark, into `out/`                  |
| `pnpm run stills` | Renders all pictures, light and dark, into `out/`              |

Add part of a name to render only that: `pnpm run stills looks-post`, `pnpm run reel dark`.

Remotion downloads its own browser the first time it renders. To use one you already have, set `STUDIO_BROWSER` to the
path of a Chrome or chrome-headless-shell program.

## What is in it

| Name                       | Size                                                       |
| -------------------------- | ---------------------------------------------------------- |
| `Reel`                     | 1080 x 1920, 15 seconds, 30 frames a second, no sound      |
| `Looks`, `Print`, `Report` | `Post` 1080 x 1350, `Story` 1080 x 1920, `Wide` 1200 x 630 |

- `src/content.ts`: the words and numbers. The numbers are invented, so every picture with a report says "Sample data".
- `src/reel.tsx`: the scenes and when each starts. Text stays clear of the buttons Instagram and TikTok put on top.
- `src/post.tsx`: the pictures. Pass another `headline` to say something else with the same art.
- `src/motion.tsx`: the slash that changes scenes, and the type that comes up word by word.

A component of the site takes `progress` (0 to 1) where it can draw itself, so a video decides the moment:

```tsx
const progress = useProgress(12, 62); // between these two frames
return <ReportCard style={{ "--p": progress }} {...report} />;
```

## Licence

This folder is under the same licence as Vialb. Remotion has a licence of its own: free for individuals,
non-profits and companies of up to 3 people, paid above that. See [remotion.dev/license](https://www.remotion.dev/license).
