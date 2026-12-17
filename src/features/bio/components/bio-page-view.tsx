import type { BioPageDto } from "@/server/services/bio.service";
import { BioPageLayout } from "./bio-page-layout";
import { SignupBlock } from "./signup-block";
import type { SignupCaptcha } from "./signup-preview";

/** A link-in-bio page. Rendered on the server for visitors and, with `preview`, inside the editor. */
export function BioPageView(props: { page: BioPageDto; preview?: boolean; captcha?: SignupCaptcha | null }) {
  return <BioPageLayout {...props} Signup={SignupBlock} />;
}
