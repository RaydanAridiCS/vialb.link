import {
  handleProblem,
  isOpenPlatform,
  isSocialPlatform,
  normalizeHandle,
  normalizeSocialUrl,
  type SocialLink,
} from "@/lib/bio";
import {
  contactVCard,
  parseBlock,
  toPublicBlock,
  type BioBlockContent,
  type BioBlockKind,
  type BioBlockValue,
  type BioLayout,
  type BioPublicBlock,
} from "@/lib/bio-blocks";
import { bioStyleSchema, readBioStyle, type BioStyle } from "@/lib/bio-style";
import { LIMITS, RATE_LIMITS } from "@/lib/constants";
import { mediaUrl, type MediaPurpose } from "@/lib/media";
import { isPaletteKey, type PaletteKey } from "@/lib/palettes";
import type { PreviewWarning } from "@/lib/preview-page";
import type { Actor, BioBlock, BioBlockPatch, BioProfile, Link } from "@/server/domain/types";
import { ConflictError, NotFoundError, UniqueViolationError, ValidationError } from "@/server/errors";
import type { Clock } from "@/server/ports/clock";
import type { IBioRepository } from "@/server/repositories/bio.repository";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import type { IMediaRepository } from "@/server/repositories/media.repository";
import type { IUserRepository } from "@/server/repositories/user.repository";
import type { AbuseService } from "./abuse.service";
import type { SettingsService } from "./settings.service";
import { isAdmin, requireUser } from "./authorization";
import { linkStatus, toLinkDto, type LinkDto, type LinkStatus } from "./dto";
import type { LinkService, UpdateLinkCommand } from "./link.service";

export interface SaveBioProfileCommand {
  handle: string;
  displayName?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  /** Uploaded pictures. `undefined` keeps what is there, like `style` and `isPublished`. */
  avatarId?: string | null;
  backgroundId?: string | null;
  theme: PaletteKey;
  style?: unknown;
  /** What the owner typed per platform; normalized and validated here. */
  socials: readonly { platform: string; value: string }[];
  showBadge: boolean;
  isPublished?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  noindex?: boolean;
  redirectBlockId?: string | null;
}

/** Settings any block can have, except the last two, which are for links. `undefined` keeps what is there. */
export interface BioBlockOptions {
  layout?: BioLayout;
  highlight?: boolean;
  thumbnailId?: string | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  password?: string | null;
  warning?: PreviewWarning;
}

export interface AddBioBlockCommand extends BioBlockOptions {
  kind: BioBlockKind;
  label: string;
  content?: unknown;
  /** Where a link block leads. */
  url?: string;
}

export interface UpdateBioBlockCommand extends BioBlockOptions {
  label?: string;
  content?: unknown;
  url?: string;
  isVisible?: boolean;
}

export interface BioProfileDto {
  handle: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  avatar: { id: string; url: string } | null;
  background: { id: string; url: string } | null;
  theme: PaletteKey;
  style: BioStyle;
  socials: SocialLink[];
  showBadge: boolean;
  isPublished: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  noindex: boolean;
  redirectBlockId: string | null;
  /** Absolute URL of the public page. */
  pageUrl: string;
}

/** Why a block is or is not on the page right now. `removed`: its short link was deleted elsewhere. */
export type BioBlockState =
  "live" | "hidden" | "scheduled" | "ended" | "removed" | Exclude<LinkStatus, "active">;

export interface BioBlockDto {
  id: string;
  kind: BioBlockKind;
  label: string;
  content: BioBlockContent;
  layout: BioLayout;
  highlight: boolean;
  thumbnail: { id: string; url: string } | null;
  startsAt: string | null;
  endsAt: string | null;
  isVisible: boolean;
  position: number;
  state: BioBlockState;
  /** Only for links, and `null` when the link was deleted elsewhere. */
  link:
    | (Pick<
        LinkDto,
        "id" | "code" | "shortUrl" | "destinationUrl" | "clickCount" | "status" | "hasPassword"
      > & {
        warning: PreviewWarning;
      })
    | null;
}

export interface BioEditorDto {
  profile: BioProfileDto | null;
  blocks: BioBlockDto[];
}

/** What a visitor of `/@handle` gets: no ids, no destinations, only where to click. */
export interface BioPageDto {
  handle: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  backgroundUrl: string | null;
  theme: PaletteKey;
  style: BioStyle;
  socials: SocialLink[];
  showBadge: boolean;
  blocks: BioPublicBlock[];
}

/** The page plus what only the response around it needs. */
export interface BioPublicDto extends BioPageDto {
  seo: { title: string; description: string | null; noindex: boolean };
  /** Where people are sent instead of seeing the page; bots and link previews still see it. */
  redirectTo: string | null;
}

export interface HandleCheck {
  available: boolean;
  /** Why not, in words for the owner. */
  reason?: string;
}

export interface BioServiceDeps {
  settings: SettingsService;
  bio: IBioRepository;
  media: IMediaRepository;
  links: LinkService;
  linkRepo: ILinkRepository;
  users: IUserRepository;
  abuse: AbuseService;
  clock: Clock;
  siteUrl: string;
  /** A person's personal workspace, where their page's hidden links and pictures live whatever workspace is showing. */
  personalWorkspaceId: (userId: string) => Promise<string>;
}

function cleanText(raw: string | null | undefined, max: number, field: string, what: string): string | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  if ([...value].length > max)
    throw new ValidationError(`${what} can be at most ${max} characters`, { field });
  return value;
}

export class BioService {
  constructor(private readonly deps: BioServiceDeps) {}

  private pageUrl(handle: string): string {
    return `${this.deps.siteUrl}/@${handle}`;
  }

  private profileDto(profile: BioProfile): BioProfileDto {
    return {
      handle: profile.handle,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      avatar: picture(profile.avatarMediaId),
      background: picture(profile.backgroundMediaId),
      theme: profile.theme,
      style: readBioStyle(profile.style),
      socials: profile.socials,
      showBadge: profile.showBadge,
      isPublished: profile.isPublished,
      seoTitle: profile.seoTitle,
      seoDescription: profile.seoDescription,
      noindex: profile.noindex,
      redirectBlockId: profile.redirectBlockId,
      pageUrl: this.pageUrl(profile.handle),
    };
  }

  /** The signed-in user's page and blocks, for the dashboard editor. */
  async getEditor(actor: Actor): Promise<BioEditorDto> {
    const user = requireUser(actor);
    const profile = await this.deps.bio.findProfileByUserId(user.userId);
    if (!profile) return { profile: null, blocks: [] };

    const blocks = await this.deps.bio.listBlocks(user.userId);
    const links = await this.linksOf(blocks);
    return {
      profile: this.profileDto(profile),
      blocks: blocks.map((block) => this.blockDto(block, links.get(block.linkId ?? ""))),
    };
  }

  /** The blocks' links that still exist, by id. */
  private async linksOf(blocks: readonly BioBlock[]): Promise<Map<string, Link>> {
    const links = await this.deps.linkRepo.findManyByIds(blocks.flatMap((b) => b.linkId ?? []));
    return new Map(links.map((link) => [link.id, link]));
  }

  /** Whether there is a page, and whether visitors can see it. */
  async status(actor: Actor): Promise<{ handle: string; isPublished: boolean } | null> {
    const profile = await this.deps.bio.findProfileByUserId(requireUser(actor).userId);
    return profile && { handle: profile.handle, isPublished: profile.isPublished };
  }

  async checkHandle(actor: Actor, raw: string): Promise<HandleCheck> {
    const user = requireUser(actor);
    const handle = normalizeHandle(raw);
    const problem = handleProblem(handle);
    if (problem) return { available: false, reason: problem };
    const holder = await this.deps.bio.findProfileByHandle(handle);
    if (holder) {
      return holder.userId === user.userId
        ? { available: true }
        : { available: false, reason: "This handle is taken" };
    }
    const reserved = await this.deps.settings.nameProblem(handle, "page");
    return reserved ? { available: false, reason: reserved } : { available: true };
  }

  async saveProfile(actor: Actor, cmd: SaveBioProfileCommand): Promise<BioProfileDto> {
    const user = requireUser(actor);
    const existing = await this.deps.bio.findProfileByUserId(user.userId);

    const handle = normalizeHandle(cmd.handle);
    const problem = handleProblem(handle);
    if (problem) throw new ValidationError(problem, { field: "handle" });
    const handleChanged = !existing || existing.handle !== handle;
    if (handleChanged) {
      const holder = await this.deps.bio.findProfileByHandle(handle);
      if (holder && holder.userId !== user.userId) {
        throw new ConflictError("This handle is taken", { field: "handle" });
      }
      // Only for new names, so a page never loses its address when a list grows.
      const reserved = await this.deps.settings.nameProblem(handle, "page");
      if (reserved) throw new ValidationError(reserved, { field: "handle" });
    }

    if (!isPaletteKey(cmd.theme)) throw new ValidationError("Unknown theme", { field: "theme" });
    const avatarUrl = this.cleanAvatar(cmd.avatarUrl);
    const style = cmd.style === undefined ? (existing?.style ?? null) : this.cleanStyle(cmd.style);
    const avatarMediaId =
      cmd.avatarId === undefined
        ? (existing?.avatarMediaId ?? null)
        : await this.ownPicture(
            user.userId,
            cmd.avatarId,
            "avatar",
            existing?.avatarMediaId ?? null,
            "avatar",
          );
    const backgroundMediaId =
      cmd.backgroundId === undefined
        ? (existing?.backgroundMediaId ?? null)
        : await this.ownPicture(
            user.userId,
            cmd.backgroundId,
            "background",
            existing?.backgroundMediaId ?? null,
            "background",
          );
    const socials = await this.cleanSocials(cmd.socials);
    const displayName = cleanText(cmd.displayName, LIMITS.bioDisplayNameMax, "displayName", "The name");
    const bio = cleanText(cmd.bio, LIMITS.bioTextMax, "bio", "The bio");
    const seoTitle =
      cmd.seoTitle === undefined
        ? (existing?.seoTitle ?? null)
        : cleanText(cmd.seoTitle, LIMITS.bioSeoTitleMax, "seoTitle", "The title");
    const seoDescription =
      cmd.seoDescription === undefined
        ? (existing?.seoDescription ?? null)
        : cleanText(cmd.seoDescription, LIMITS.bioSeoDescriptionMax, "seoDescription", "The description");
    const redirectBlockId =
      cmd.redirectBlockId === undefined
        ? (existing?.redirectBlockId ?? null)
        : await this.cleanRedirect(user.userId, cmd.redirectBlockId);

    // Only a save that is otherwise valid spends the handle budget, so typos elsewhere never lock anyone out.
    if (handleChanged && !isAdmin(actor)) {
      await this.deps.abuse.enforceRateLimit(`bio:handle:${user.userId}`, RATE_LIMITS.bioHandle);
    }

    try {
      const saved = await this.deps.bio.saveProfile({
        userId: user.userId,
        handle,
        displayName,
        bio,
        avatarUrl,
        avatarMediaId,
        backgroundMediaId,
        theme: cmd.theme,
        style,
        socials,
        showBadge: cmd.showBadge,
        isPublished: cmd.isPublished ?? existing?.isPublished ?? false,
        seoTitle,
        seoDescription,
        noindex: cmd.noindex ?? existing?.noindex ?? false,
        redirectBlockId,
      });
      return this.profileDto(saved);
    } catch (error) {
      if (error instanceof UniqueViolationError) {
        throw new ConflictError("This handle is taken", { field: "handle" });
      }
      throw error;
    }
  }

  /** On its own, so a page can always be taken offline, whatever else is half-finished in the editor. */
  async setPublished(actor: Actor, isPublished: boolean): Promise<BioProfileDto> {
    const user = requireUser(actor);
    const saved = await this.deps.bio.setPublished(user.userId, isPublished);
    if (!saved) throw new NotFoundError("Create your page first");
    return this.profileDto(saved);
  }

  private async cleanRedirect(userId: string, blockId: string | null): Promise<string | null> {
    if (blockId === null) return null;
    const block = await this.deps.bio.findBlock(blockId);
    if (block?.userId !== userId || block.kind !== "link") {
      throw new ValidationError("Choose one of the links on your page", { field: "redirectBlockId" });
    }
    return blockId;
  }

  private cleanStyle(raw: unknown): BioStyle | null {
    if (raw === null) return null;
    const result = bioStyleSchema.safeParse(raw);
    if (result.success) return result.data;
    const issue = result.error.issues[0];
    throw new ValidationError(issue?.message ?? "Check the design", {
      field: ["style", ...(issue?.path ?? [])].join("."),
    });
  }

  private cleanAvatar(raw: string | null | undefined): string | null {
    const value = raw?.trim();
    if (!value) return null;
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new ValidationError("The picture must be a valid https:// link", { field: "avatarUrl" });
    }
    if (url.protocol !== "https:" || value.length > LIMITS.urlMaxLength || url.username || url.password) {
      throw new ValidationError("The picture must be a plain https:// link", { field: "avatarUrl" });
    }
    return url.toString();
  }

  private async cleanSocials(raw: SaveBioProfileCommand["socials"]): Promise<SocialLink[]> {
    if (raw.length > LIMITS.bioSocialsMax) {
      throw new ValidationError(`A page can have at most ${LIMITS.bioSocialsMax} social links`, {
        field: "socials",
      });
    }
    const socials: SocialLink[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
      if (!isSocialPlatform(item.platform)) {
        throw new ValidationError("Unknown social platform", { field: "socials" });
      }
      const result = normalizeSocialUrl(item.platform, item.value);
      if (!result.ok) throw new ValidationError(result.error, { field: "socials" });
      const key = `${item.platform}:${result.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // A network that lives on any site is a free-form link, so it gets the same checks as any destination.
      if (isOpenPlatform(item.platform)) await this.deps.abuse.assertDestinationAllowed(result.url);
      socials.push({ platform: item.platform, url: result.url });
    }
    return socials;
  }

  async addBlock(actor: Actor, cmd: AddBioBlockCommand): Promise<BioBlockDto> {
    const user = requireUser(actor);
    if (!(await this.deps.bio.findProfileByUserId(user.userId))) {
      throw new ValidationError("Create your page first, then add to it");
    }
    const value = await this.cleanBlock(cmd.kind, cmd.label, cmd.content);
    const options = await this.cleanOptions(user.userId, cmd, null);
    const existing = await this.deps.bio.listBlocks(user.userId);
    if (existing.length >= LIMITS.bioBlocksMax) {
      throw new ValidationError(`A page can have at most ${LIMITS.bioBlocksMax} blocks`);
    }
    if (!isAdmin(actor)) {
      await this.deps.abuse.enforceRateLimit(`bio:buttons:${user.userId}`, RATE_LIMITS.bioButtons);
    }

    const block = { userId: user.userId, kind: value.kind, label: value.label, content: value.content };
    if (value.kind !== "link") {
      return this.blockDto(await this.deps.bio.addBlock({ ...block, ...options, linkId: null }), undefined);
    }
    const link = await this.createLink(actor, user.userId, value.label, cmd);
    try {
      return this.blockDto(await this.deps.bio.addBlock({ ...block, ...options, linkId: link.id }), link);
    } catch (error) {
      await this.deps.links.delete(actor, [link.id]);
      throw error;
    }
  }

  async updateBlock(actor: Actor, id: string, cmd: UpdateBioBlockCommand): Promise<BioBlockDto> {
    const block = await this.ownedBlock(actor, id);
    const patch: BioBlockPatch = await this.cleanOptions(block.userId, cmd, block);
    if (cmd.label !== undefined || cmd.content !== undefined) {
      const value = await this.cleanBlock(
        block.kind,
        cmd.label ?? block.label,
        cmd.content ?? block.content,
        block.content,
      );
      patch.label = value.label;
      patch.content = value.content;
    }
    if (cmd.isVisible !== undefined) patch.isVisible = cmd.isVisible;

    let link: Link | undefined;
    if (block.linkId !== null) {
      link = (await this.deps.linkRepo.findManyByIds([block.linkId]))[0];
      if (link) {
        // `LinkService.update` re-checks the destination only when it actually changed.
        const changes = this.linkChanges(link, cmd, patch.label);
        if (Object.keys(changes).length > 0) {
          await this.deps.links.update(actor, link.id, changes);
          link = (await this.deps.linkRepo.findManyByIds([link.id]))[0];
        }
      } else if (cmd.url !== undefined) {
        // The old link was deleted elsewhere; a new address gives the button a new one.
        link = await this.createLink(actor, block.userId, patch.label ?? block.label, cmd);
        patch.linkId = link.id;
      }
    }
    const updated = await this.deps.bio.updateBlock(block.id, patch);
    if (!updated) throw new NotFoundError("Block not found");
    return this.blockDto(updated, link);
  }

  async removeBlock(actor: Actor, id: string): Promise<void> {
    const block = await this.ownedBlock(actor, id);
    await this.deleteLinks(actor, [block]);
    await this.deps.bio.deleteBlock(block.id);
  }

  /** `orderedIds` must be exactly the user's blocks, in the new order. */
  async reorderBlocks(actor: Actor, orderedIds: readonly string[]): Promise<void> {
    const user = requireUser(actor);
    const mine = await this.deps.bio.listBlocks(user.userId);
    const wanted = new Set(orderedIds);
    if (
      wanted.size !== orderedIds.length ||
      orderedIds.length !== mine.length ||
      mine.some((block) => !wanted.has(block.id))
    ) {
      throw new ValidationError("The order does not match your page. Reload it and try again.");
    }
    await this.deps.bio.reorderBlocks(user.userId, orderedIds);
  }

  /** Deletes the page and every hidden link behind it. The handle becomes available again. */
  async deletePage(actor: Actor): Promise<void> {
    const user = requireUser(actor);
    await this.deleteLinks(actor, await this.deps.bio.deleteProfile(user.userId));
  }

  /** Links that were already deleted elsewhere are simply skipped. */
  private async deleteLinks(actor: Actor, blocks: readonly BioBlock[]): Promise<void> {
    const ids = [...(await this.linksOf(blocks)).keys()];
    if (ids.length > 0) await this.deps.links.delete(actor, ids);
  }

  private async createLink(
    actor: Actor,
    userId: string,
    label: string,
    cmd: Pick<UpdateBioBlockCommand, "url" | "password" | "warning">,
  ): Promise<Link> {
    if (!cmd.url?.trim()) throw new ValidationError("Enter where the button leads", { field: "url" });
    const created = await this.deps.links.createManaged(
      actor,
      { destinationUrl: cmd.url, title: label },
      await this.deps.personalWorkspaceId(userId),
    );
    const load = async () => {
      const link = await this.deps.linkRepo.findById(created.id);
      if (!link) throw new NotFoundError("Link not found");
      return link;
    };
    const link = await load();
    const extra = this.linkChanges(link, { password: cmd.password, warning: cmd.warning }, undefined);
    if (Object.keys(extra).length === 0) return link;
    try {
      await this.deps.links.update(actor, link.id, extra);
      return await load();
    } catch (error) {
      await this.deps.links.delete(actor, [link.id]);
      throw error;
    }
  }

  /** What a block's command changes on the link behind it. */
  private linkChanges(
    link: Link,
    cmd: Pick<UpdateBioBlockCommand, "url" | "password" | "warning">,
    label: string | undefined,
  ): UpdateLinkCommand {
    const changes: UpdateLinkCommand = {};
    if (cmd.url !== undefined) changes.destinationUrl = cmd.url;
    if (label !== undefined) changes.title = label;
    if (cmd.password !== undefined) changes.password = cmd.password;
    if (cmd.warning !== undefined && cmd.warning !== warningOf(link)) {
      changes.previewInterstitial = cmd.warning !== "none";
      // Whatever else the owner wrote on that page stays.
      changes.previewPage = { ...link.previewPage, imageId: link.previewMediaId, warning: cmd.warning };
    }
    return changes;
  }

  private async cleanBlock(
    kind: BioBlockKind,
    label: string,
    content: unknown,
    current: BioBlockContent = null,
  ): Promise<BioBlockValue> {
    const result = parseBlock({ kind, label, content: content ?? null });
    if (!result.ok) throw new ValidationError(result.error, { field: result.field });
    // A contact's website opens directly, so it gets the same checks as any destination.
    if (result.value.kind === "contact") {
      const { website } = result.value.content;
      const before = current && "website" in current ? current.website : "";
      if (website && website !== before) await this.deps.abuse.assertDestinationAllowed(website);
    }
    return result.value;
  }

  private async cleanOptions(
    userId: string,
    cmd: BioBlockOptions,
    current: BioBlock | null,
  ): Promise<Pick<BioBlockPatch, "layout" | "highlight" | "thumbnailMediaId" | "startsAt" | "endsAt">> {
    const out: BioBlockPatch = {};
    if (cmd.layout !== undefined) out.layout = cmd.layout;
    if (cmd.highlight !== undefined) out.highlight = cmd.highlight;
    if (cmd.startsAt !== undefined) out.startsAt = cmd.startsAt;
    if (cmd.endsAt !== undefined) out.endsAt = cmd.endsAt;
    const startsAt = out.startsAt === undefined ? (current?.startsAt ?? null) : out.startsAt;
    const endsAt = out.endsAt === undefined ? (current?.endsAt ?? null) : out.endsAt;
    if (startsAt && endsAt && endsAt <= startsAt) {
      throw new ValidationError("The end has to be after the start", { field: "endsAt" });
    }
    if (cmd.thumbnailId !== undefined) {
      out.thumbnailMediaId = await this.ownPicture(
        userId,
        cmd.thumbnailId,
        "thumbnail",
        current?.thumbnailMediaId ?? null,
        "thumbnailId",
      );
    }
    return out;
  }

  /** A picture can only be used where it was uploaded for, by the person who uploaded it. */
  private async ownPicture(
    userId: string,
    id: string | null,
    purpose: MediaPurpose,
    currentId: string | null,
    field: string,
  ): Promise<string | null> {
    if (!id || id === currentId) return id || null;
    const picture = await this.deps.media.findById(id);
    if (
      !picture ||
      picture.purpose !== purpose ||
      picture.workspaceId !== (await this.deps.personalWorkspaceId(userId))
    ) {
      throw new ValidationError("This picture is no longer available. Upload it again.", { field });
    }
    return id;
  }

  /**
   * The public page for `/@handle`, or `null` when there is nothing to show: unknown, unpublished or
   * belonging to a banned account. Buttons whose link is disabled, expired or out of visits are left out.
   */
  async getPublic(rawHandle: string): Promise<BioPublicDto | null> {
    const handle = normalizeHandle(rawHandle);
    if (handleProblem(handle)) return null;
    const profile = await this.deps.bio.findProfileByHandle(handle);
    if (!profile?.isPublished) return null;
    const owner = await this.deps.users.findById(profile.userId);
    if (!owner || owner.banned) return null;

    const now = this.deps.clock.now();
    const blocks = (await this.deps.bio.listBlocks(profile.userId)).filter((b) => isOnPage(b, now));
    const links = await this.linksOf(blocks);
    const shown = blocks.flatMap(
      (block) => publicBlock(block, profile, links.get(block.linkId ?? ""), now) ?? [],
    );
    const target = shown.find((block) => block.id === profile.redirectBlockId);
    const name = profile.displayName ?? `@${profile.handle}`;
    return {
      seo: {
        title: profile.seoTitle ?? `${name} (@${profile.handle})`,
        description: profile.seoDescription ?? profile.bio,
        noindex: profile.noindex,
      },
      redirectTo: target?.kind === "link" ? target.href : null,
      handle: profile.handle,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: picture(profile.avatarMediaId)?.url ?? profile.avatarUrl,
      backgroundUrl: picture(profile.backgroundMediaId)?.url ?? null,
      theme: profile.theme,
      style: readBioStyle(profile.style),
      socials: profile.socials,
      showBadge: profile.showBadge,
      blocks: shown,
    };
  }

  /** The pages the sitemap lists. */
  listForSearch(): Promise<{ handle: string; updatedAt: Date }[]> {
    return this.deps.bio.listIndexable(LIMITS.sitemapBioPagesMax);
  }

  /** The contact card of a published page as a file for address books; `null` when there is none. */
  async contactFile(rawHandle: string, blockId: string): Promise<{ filename: string; body: string } | null> {
    const page = await this.getPublic(rawHandle);
    const block = page?.blocks.find((b) => b.id === blockId);
    if (!page || block?.kind !== "contact") return null;
    return { filename: `${page.handle}.vcf`, body: contactVCard(block.contact, this.pageUrl(page.handle)) };
  }

  /** Blocks are private to their owner; another user's id looks like a missing one. */
  private async ownedBlock(actor: Actor, id: string): Promise<BioBlock> {
    const user = requireUser(actor);
    const block = await this.deps.bio.findBlock(id);
    if (!block || block.userId !== user.userId) throw new NotFoundError("Block not found");
    return block;
  }

  private blockDto(block: BioBlock, link: Link | undefined): BioBlockDto {
    const now = this.deps.clock.now();
    const dto = link ? toLinkDto(link, this.deps.siteUrl, now) : null;
    return {
      id: block.id,
      kind: block.kind,
      label: block.label,
      content: block.content,
      layout: block.layout,
      highlight: block.highlight,
      thumbnail: picture(block.thumbnailMediaId),
      startsAt: block.startsAt?.toISOString() ?? null,
      endsAt: block.endsAt?.toISOString() ?? null,
      isVisible: block.isVisible,
      position: block.position,
      state: blockState(block, link, now),
      link:
        dto && link
          ? {
              id: dto.id,
              code: dto.code,
              shortUrl: dto.shortUrl,
              destinationUrl: dto.destinationUrl,
              clickCount: dto.clickCount,
              status: dto.status,
              hasPassword: dto.hasPassword,
              warning: warningOf(link),
            }
          : null,
    };
  }
}

/** The warning visitors meet before this link opens. */
function warningOf(link: Link): PreviewWarning {
  return link.previewInterstitial ? (link.previewPage?.warning ?? "none") : "none";
}

function picture(id: string | null): { id: string; url: string } | null {
  return id ? { id, url: mediaUrl(id) } : null;
}

function isOnPage(block: BioBlock, now: Date): boolean {
  return (
    block.isVisible && !(block.startsAt && block.startsAt > now) && !(block.endsAt && block.endsAt <= now)
  );
}

function blockState(block: BioBlock, link: Link | undefined, now: Date): BioBlockState {
  if (block.kind === "link") {
    if (!link) return "removed";
    const status = linkStatus(link, now);
    if (status !== "active") return status;
  }
  if (!block.isVisible) return "hidden";
  if (block.endsAt && block.endsAt <= now) return "ended";
  if (block.startsAt && block.startsAt > now) return "scheduled";
  return "live";
}

function publicBlock(
  block: BioBlock,
  page: BioProfile,
  link: Link | undefined,
  now: Date,
): BioPublicBlock | null {
  if (block.kind === "link" && (!link || linkStatus(link, now) !== "active")) return null;
  const imageUrl = picture(block.thumbnailMediaId)?.url ?? null;
  return toPublicBlock({ ...block, imageUrl }, link ? `/${encodeURIComponent(link.code)}` : "", page);
}
