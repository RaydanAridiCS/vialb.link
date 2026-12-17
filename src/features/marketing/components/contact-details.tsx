import { APP_NAME } from "@/lib/constants";
import { env } from "@/lib/env";

/** Who to write to, in the middle of a sentence. Set CONTACT_EMAIL to show an address. */
export function ContactDetails() {
  if (!env.CONTACT_EMAIL) return <>the person or organization that runs this {APP_NAME} instance</>;
  return (
    <a href={`mailto:${env.CONTACT_EMAIL}`} className="underline underline-offset-4">
      {env.CONTACT_EMAIL}
    </a>
  );
}
