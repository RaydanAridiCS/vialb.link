import type { MetadataRoute } from "next";
import { BRAND_COLORS } from "@/lib/brand";
import { APP_NAME } from "@/lib/constants";
import { publicPage } from "@/lib/public-pages";

/** Name, colours and icons for people who add the site to their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: publicPage("/").description,
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: BRAND_COLORS.paper,
    theme_color: BRAND_COLORS.paper,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
