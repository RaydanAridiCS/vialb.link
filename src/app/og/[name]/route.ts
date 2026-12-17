import { pageImageResponse } from "@/features/marketing/page-image-response";
import { PUBLIC_PAGES, shareImagePath } from "@/lib/public-pages";

/** GET /og/:page.png: the picture other apps show when a public page is shared. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const page = PUBLIC_PAGES.find(({ path }) => shareImagePath(path) === `/og/${name}`);
  return page ? pageImageResponse(page) : new Response("Not found", { status: 404 });
}
