import { RATE_LIMITS } from "@/lib/constants";
import { linktreeName, parseLinktree, type ImportedPage, type ImportItem } from "@/lib/page-import";
import type { Actor } from "@/server/domain/types";
import { isDomainError, NotFoundError, ValidationError } from "@/server/errors";
import type { LinktreeReader } from "@/server/ports/linktree-reader";
import type { AbuseService } from "./abuse.service";
import { requireUser } from "./authorization";
import type { BioBlockDto, BioService } from "./bio.service";

export interface ImportResult {
  added: BioBlockDto[];
  /** `index` is the place in the list that was sent. */
  refused: { index: number; message: string }[];
}

export interface BioImportServiceDeps {
  reader: LinktreeReader;
  pages: Pick<BioService, "addBlock">;
  abuse: AbuseService;
}

const PASTE_INSTEAD = "You can paste your links instead.";

/** Helps someone move to a bio page here. Reading changes nothing; adding goes through the same checks as by hand. */
export class BioImportService {
  constructor(private readonly deps: BioImportServiceDeps) {}

  async readLinktree(actor: Actor, address: string): Promise<ImportedPage> {
    const { userId } = requireUser(actor);
    const name = linktreeName(address);
    if (!name) throw new ValidationError("Enter your Linktree name or address, e.g. linktr.ee/yourname");
    await this.deps.abuse.enforceRateLimit(`bio:import:${userId}`, RATE_LIMITS.bioImport);

    const answer = await this.deps.reader.read(name);
    if (answer.status === "not_found") throw new NotFoundError(`There is no Linktree page called “${name}”.`);
    const page = answer.status === "ok" ? parseLinktree(answer.html) : null;
    if (!page) throw new ValidationError(`Linktree did not give us this page. ${PASTE_INSTEAD}`);
    if (page.items.length === 0 && page.socials.length === 0) {
      throw new ValidationError(`There is nothing to bring over on this Linktree page. ${PASTE_INSTEAD}`);
    }
    return page;
  }

  /** Adds each one it can. A refused one, such as a blocked address, does not stop the others. */
  async addItems(actor: Actor, items: readonly ImportItem[]): Promise<ImportResult> {
    const result: ImportResult = { added: [], refused: [] };
    for (const [index, item] of items.entries()) {
      try {
        result.added.push(
          await this.deps.pages.addBlock(actor, {
            kind: item.kind,
            label: item.label,
            content: item.kind === "embed" ? { url: item.url } : null,
            ...(item.kind === "link" ? { url: item.url } : {}),
          }),
        );
      } catch (error) {
        if (!isDomainError(error)) throw error;
        result.refused.push({ index, message: error.message });
      }
    }
    return result;
  }
}
