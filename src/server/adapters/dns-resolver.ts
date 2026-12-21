import { Resolver } from "node:dns/promises";
import type { DnsResolver } from "@/server/ports/dns-resolver";

/** Codes that mean "the name has no such record", as opposed to "DNS did not answer". */
const NO_RECORDS = new Set(["ENODATA", "ENOTFOUND", "ENONAME", "NXDOMAIN"]);

function isNoRecords(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && NO_RECORDS.has(String((error as { code?: unknown }).code))
  );
}

async function orEmpty<T>(lookup: Promise<T[]>): Promise<T[]> {
  try {
    return await lookup;
  } catch (error) {
    if (isNoRecords(error)) return [];
    throw error;
  }
}

/** The server's own DNS resolver, with a short timeout so a slow name server cannot hold a request up. */
export class SystemDnsResolver implements DnsResolver {
  private readonly resolver = new Resolver({ timeout: 4000, tries: 2 });

  async txt(name: string): Promise<string[]> {
    const records = await orEmpty(this.resolver.resolveTxt(name));
    return records.map((pieces) => pieces.join(""));
  }

  async target(name: string): Promise<{ cnames: string[]; addresses: string[] }> {
    const [cnames, v4, v6] = await Promise.all([
      orEmpty(this.resolver.resolveCname(name)),
      orEmpty(this.resolver.resolve4(name)),
      orEmpty(this.resolver.resolve6(name)),
    ]);
    return {
      cnames: cnames.map((c) => c.toLowerCase().replace(/\.$/, "")),
      addresses: [...v4, ...v6],
    };
  }
}
