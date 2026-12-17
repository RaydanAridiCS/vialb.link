import type { JsonLdNode } from "@/lib/structured-data";

/** Data for search engines. Browsers never run this type of script, so it needs no nonce. */
export function JsonLd({ data }: { data: JsonLdNode }) {
  return (
    <script
      type="application/ld+json"
      // People write some of this text (bio pages): "<" is escaped so it cannot close the element.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
