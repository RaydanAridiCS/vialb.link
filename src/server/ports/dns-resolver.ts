/** Looks names up in public DNS. Used to check that a custom domain is really controlled by the workspace. */
export interface DnsResolver {
  /** The TXT records of `name`, each with its pieces joined. An empty list when there are none. */
  txt(name: string): Promise<string[]>;
  /** Where `name` points: its CNAME targets, then its IPv4 and IPv6 addresses. Empty lists when it has none. */
  target(name: string): Promise<{ cnames: string[]; addresses: string[] }>;
}
