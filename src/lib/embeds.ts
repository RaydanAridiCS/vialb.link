/**
 * Turns the address of a video or song into the address of the provider's own player. Only these providers, only
 * their exact hosts, and only ids that look right: the player address is always built here, never taken from the
 * person who pasted it.
 */
export type EmbedProvider = "youtube" | "vimeo" | "spotify" | "soundcloud" | "applemusic";

export const EMBED_PROVIDER_LABELS: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  spotify: "Spotify",
  soundcloud: "SoundCloud",
  applemusic: "Apple Music",
};

/** The only frames a bio page may load. The proxy puts these in `frame-src` for `/@handle` and nowhere else. */
export const EMBED_FRAME_HOSTS: Record<EmbedProvider, string> = {
  youtube: "https://www.youtube-nocookie.com",
  vimeo: "https://player.vimeo.com",
  spotify: "https://open.spotify.com",
  soundcloud: "https://w.soundcloud.com",
  applemusic: "https://embed.music.apple.com",
};

export interface Embed {
  provider: EmbedProvider;
  /** Address of the player. */
  src: string;
  /** Width divided by height, for videos. */
  ratio: number | null;
  /** Fixed height in pixels, for music players. */
  height: number | null;
}

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const LIST_ID = /^[A-Za-z0-9_-]{10,64}$/;
const SPOTIFY_PATH =
  /^\/(?:intl-[a-z]{2,5}\/)?(track|album|playlist|artist|show|episode)\/([A-Za-z0-9]{10,40})\/?$/;
const SOUNDCLOUD_PATH = /^\/([a-z0-9_-]{1,100})\/(sets\/)?([a-z0-9_-]{1,200})\/?$/;
const APPLE_PATH =
  /^\/([a-z]{2})\/(album|playlist|song|music-video)\/([^/?#]{1,200}\/)?([A-Za-z0-9.-]{1,80})\/?$/;

function youtube(url: URL): Embed | null {
  let id: string | null = null;
  let ratio = 16 / 9;
  if (url.hostname === "youtu.be") id = url.pathname.slice(1).replace(/\/$/, "");
  else if (YOUTUBE_HOSTS.has(url.hostname)) {
    const path = /^\/(shorts|live|embed|v)\/([^/]+)\/?$/.exec(url.pathname);
    if (path) {
      id = path[2] ?? null;
      if (path[1] === "shorts") ratio = 9 / 16;
    } else if (url.pathname === "/watch") id = url.searchParams.get("v");
    else if (url.pathname === "/playlist") {
      const list = url.searchParams.get("list") ?? "";
      if (!LIST_ID.test(list)) return null;
      return {
        provider: "youtube",
        src: `${EMBED_FRAME_HOSTS.youtube}/embed/videoseries?list=${list}`,
        ratio,
        height: null,
      };
    }
  } else return null;
  if (!id || !YOUTUBE_ID.test(id)) return null;
  return { provider: "youtube", src: `${EMBED_FRAME_HOSTS.youtube}/embed/${id}`, ratio, height: null };
}

function vimeo(url: URL): Embed | null {
  if (!["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)) return null;
  const match = /^\/(?:video\/)?(\d{6,12})(?:\/([a-f0-9]{6,20}))?\/?$/.exec(url.pathname);
  if (!match) return null;
  // Unlisted videos carry a second part, which the player needs as `h`.
  const hash = match[2] ?? /^[a-f0-9]{6,20}$/.exec(url.searchParams.get("h") ?? "")?.[0];
  return {
    provider: "vimeo",
    src: `${EMBED_FRAME_HOSTS.vimeo}/video/${match[1]}?dnt=1${hash ? `&h=${hash}` : ""}`,
    ratio: 16 / 9,
    height: null,
  };
}

function spotify(url: URL): Embed | null {
  if (url.hostname !== "open.spotify.com") return null;
  const match = SPOTIFY_PATH.exec(url.pathname);
  if (!match) return null;
  return {
    provider: "spotify",
    src: `${EMBED_FRAME_HOSTS.spotify}/embed/${match[1]}/${match[2]}`,
    ratio: null,
    height: match[1] === "track" || match[1] === "episode" ? 152 : 352,
  };
}

function soundcloud(url: URL): Embed | null {
  if (!["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com"].includes(url.hostname)) return null;
  const match = SOUNDCLOUD_PATH.exec(url.pathname);
  if (!match) return null;
  const page = `https://soundcloud.com/${match[1]}/${match[2] ?? ""}${match[3]}`;
  return {
    provider: "soundcloud",
    src: `${EMBED_FRAME_HOSTS.soundcloud}/player/?url=${encodeURIComponent(page)}`,
    ratio: null,
    height: match[2] ? 450 : 166,
  };
}

function appleMusic(url: URL): Embed | null {
  if (url.hostname !== "music.apple.com") return null;
  const match = APPLE_PATH.exec(url.pathname);
  if (!match) return null;
  const song = /^\d{1,20}$/.exec(url.searchParams.get("i") ?? "")?.[0];
  const [, country, kind, name = "", id] = match;
  return {
    provider: "applemusic",
    src: `${EMBED_FRAME_HOSTS.applemusic}/${country}/${kind}/${name}${id}${song ? `?i=${song}` : ""}`,
    ratio: kind === "music-video" ? 16 / 9 : null,
    height: kind === "music-video" ? null : song || kind === "song" ? 175 : 450,
  };
}

/** The player for a pasted address, or `null` when it is not one we can show. */
export function parseEmbed(raw: string): Embed | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  return youtube(url) ?? vimeo(url) ?? spotify(url) ?? soundcloud(url) ?? appleMusic(url);
}
