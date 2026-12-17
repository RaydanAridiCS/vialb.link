import { pageImageResponse } from "@/features/marketing/page-image-response";
import { HOME_TITLE, publicPage } from "@/lib/public-pages";

/** For pages that do not name a picture of their own. */
export const alt = HOME_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
/** The address on the picture is the running site's, not the one the app was built with. */
export const dynamic = "force-dynamic";

export default function OpengraphImage() {
  return pageImageResponse(publicPage("/"));
}
