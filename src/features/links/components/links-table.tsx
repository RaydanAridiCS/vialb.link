"use client";

import { createColumnHelper, rowSelectionFeature, tableFeatures, useTable } from "@tanstack/react-table";
import {
  BarChart3,
  Copy,
  Download,
  ExternalLink,
  Folder,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type Dispatch,
  type SetStateAction,
} from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CopyButton } from "@/components/copy-button";
import { EmptyState } from "@/components/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { actionMessage } from "@/lib/action-error";
import { csvField } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import { RelativeTime } from "@/components/relative-time";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { describeHealthReason } from "@/lib/link-health";
import { cn } from "@/lib/utils";
import type { LinkDto, LinkStatus } from "@/server/services/dto";
import {
  deleteLinksAction,
  dismissLinkHealthAction,
  moveToFolderAction,
  moveToWorkspaceAction,
  recheckLinkHealthAction,
  setLinksEnabledAction,
} from "../actions";
import { FoldersDialog, type FolderOption } from "./folders-dialog";
import { QrDialog } from "./qr-dialog";
import { TagBadge } from "./tag-badge";

const features = tableFeatures({ rowSelectionFeature });
const helper = createColumnHelper<typeof features, LinkDto>();

const STATUS_STYLES: Record<
  LinkStatus,
  { label: string; variant: "success" | "warning" | "secondary"; dot: string }
> = {
  active: { label: "Active", variant: "success", dot: "bg-success" },
  expired: { label: "Expired", variant: "warning", dot: "bg-warning" },
  limit_reached: { label: "Limit reached", variant: "warning", dot: "bg-warning" },
  disabled: { label: "Disabled", variant: "secondary", dot: "bg-muted-foreground" },
};

/** Below `md` each row is laid out as a card: link and menu on top, status and numbers in one line under them. */
const CARD_CELLS: Record<string, string> = {
  select: "max-md:col-start-1 max-md:row-start-1 max-md:self-start max-md:pt-0.5",
  link: "max-md:col-span-3 max-md:col-start-2 max-md:row-start-1",
  actions: "max-md:col-start-5 max-md:row-start-1 max-md:-mt-1.5 max-md:-mr-2 max-md:self-start",
  status: "max-md:col-start-2 max-md:row-start-2",
  clicks: "max-md:col-start-3 max-md:row-start-2",
  created: "max-md:col-span-2 max-md:col-start-4 max-md:row-start-2 max-md:text-right",
};

const COLUMN_WIDTHS: Record<string, string> = {
  select: "w-11 pl-4",
  status: "w-32 xl:w-36",
  clicks: "w-28 text-right xl:w-32",
  created: "w-32 pl-6 xl:w-40 xl:pl-8",
  actions: "w-14 pr-3",
};

const plural = (n: number) => `${n} link${n === 1 ? "" : "s"}`;

function toCsv(rows: LinkDto[]): string {
  const header = [
    "code",
    "short_url",
    "destination_url",
    "title",
    "tags",
    "status",
    "clicks",
    "max_clicks",
    "expires_at",
    "has_password",
    "created_at",
  ];
  const lines = rows.map((r) =>
    [
      r.code,
      r.shortUrl,
      r.destinationUrl,
      r.title,
      r.tags.join(" "),
      r.status,
      r.clickCount,
      r.maxClicks,
      r.expiresAt,
      r.hasPassword,
      r.createdAt,
    ]
      .map(csvField)
      .join(","),
  );
  return [header.join(","), ...lines].join("\r\n");
}

export interface LinksTableProps {
  links: LinkDto[];
  total: number;
  page: number;
  pageSize: number;
  /** Every tag in use in the current scope, for the filter dropdown. */
  tags?: string[];
  admin?: boolean;
  /** Viewers: no editing, enabling, disabling or deleting. */
  readOnly?: boolean;
  /** The instance runs the health monitor: show the health filter and re-check / dismiss actions. */
  healthEnabled?: boolean;
  /** The workspace's folders, for the filter, the bulk "Move to folder" and the manage dialog. */
  folders?: FolderOption[];
  /** Other workspaces where the person is an owner or admin: where links can be moved to. */
  moveTargets?: { id: string; name: string }[];
}

export function LinksTable(props: LinksTableProps) {
  const filters = useLinkFilters();
  return (
    <FiltersContext value={filters}>
      <LinksList {...props} />
    </FiltersContext>
  );
}

function LinksList({
  links,
  total,
  page,
  pageSize,
  tags = [],
  admin = false,
  readOnly = false,
  healthEnabled = false,
  folders = [],
  moveTargets = [],
}: LinksTableProps) {
  const router = useRouter();
  const { pending } = useFilters();
  const [qrLink, setQrLink] = useState<LinkDto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);

  const remove = useAction(deleteLinksAction, {
    onSuccess: ({ data }) => {
      toast.success(`Deleted ${data?.deleted ?? 0} link${data?.deleted === 1 ? "" : "s"}`);
      table.resetRowSelection();
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not delete")),
  });
  const toggle = useAction(setLinksEnabledAction, {
    onSuccess: ({ input }) => {
      toast.success(`${input.enabled ? "Enabled" : "Disabled"} ${plural(input.ids.length)}`);
      table.resetRowSelection();
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not update")),
  });

  const move = useAction(moveToFolderAction, {
    onSuccess: ({ data }) => {
      toast.success(`Moved ${data?.moved ?? 0} link${data?.moved === 1 ? "" : "s"}`);
      table.resetRowSelection();
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not move the links")),
  });
  const moveWorkspace = useAction(moveToWorkspaceAction, {
    onSuccess: ({ data }) => {
      toast.success(`Moved ${data?.moved ?? 0} link${data?.moved === 1 ? "" : "s"} to the other workspace`);
      table.resetRowSelection();
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not move the links")),
  });
  const recheck = useAction(recheckLinkHealthAction, {
    onSuccess: ({ data }) => {
      if (data?.health.needsAttention) toast.warning(describeHealthReason(data.health.reason));
      else if (data?.health.state === "failing")
        toast.warning("The last check failed; it will be retried soon");
      else toast.success("The destination is reachable");
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not check this link")),
  });
  const dismiss = useAction(dismissLinkHealthAction, {
    onSuccess: () => {
      toast.success("Warning dismissed");
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not dismiss")),
  });

  const columns = useMemo(
    () =>
      helper.columns([
        helper.display({
          id: "select",
          header: ({ table: t }) => (
            <Checkbox
              aria-label="Select all links on this page"
              checked={
                t.getIsAllPageRowsSelected() ? true : t.getIsSomePageRowsSelected() ? "indeterminate" : false
              }
              onCheckedChange={(v) => t.toggleAllPageRowsSelected(v === true)}
            />
          ),
          cell: ({ row }) => (
            <Checkbox
              aria-label={`Select /${row.original.code}`}
              checked={row.getIsSelected()}
              onCheckedChange={(v) => row.toggleSelected(v === true)}
            />
          ),
        }),
        helper.display({
          id: "link",
          header: "Link",
          cell: ({ row }) => {
            const link = row.original;
            const health = link.health;
            return (
              <div className="min-w-0 space-y-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Link
                    href={`/dashboard/links/${link.id}`}
                    className="min-w-0 truncate rounded-sm text-[1.05rem] leading-tight underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="text-muted-foreground max-xl:sr-only">
                      {new URL(link.shortUrl).host}
                    </span>
                    <span className="font-semibold">/{link.code}</span>
                  </Link>
                  <CopyButton
                    value={link.shortUrl}
                    variant="ghost"
                    size="icon"
                    className="-my-1 size-8 text-muted-foreground"
                  />
                  {link.hasPassword ? (
                    <Lock
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-label="Password protected"
                    />
                  ) : null}
                  {admin && link.ownerId === null ? <Badge variant="outline">anonymous</Badge> : null}
                </div>
                <p
                  className="flex min-w-0 items-baseline gap-x-2 text-sm text-muted-foreground max-xl:flex-col"
                  title={link.destinationUrl}
                >
                  {link.title ? (
                    <span className="max-w-full truncate text-foreground xl:max-w-[60%] xl:shrink-0">
                      {link.title}
                    </span>
                  ) : null}
                  <span className="max-w-full min-w-0 truncate">
                    {link.destinationUrl.replace(/^https?:\/\/(www\.)?/, "")}
                  </span>
                </p>
                {link.folder || link.tags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                    {link.folder ? (
                      <p
                        className="flex items-center gap-1.5 text-xs text-muted-foreground"
                        data-testid="link-folder"
                      >
                        <Folder className="size-3.5" aria-hidden /> {link.folder.name}
                      </p>
                    ) : null}
                    {link.tags.length > 0 ? <TagList tags={link.tags} /> : null}
                  </div>
                ) : null}
                {healthEnabled && health?.needsAttention ? (
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs whitespace-normal text-muted-foreground">
                    <Badge
                      variant="destructive"
                      data-testid="needs-attention"
                      title={`${describeHealthReason(health.reason)}${
                        health.failingTarget && health.failingTarget !== link.destinationUrl
                          ? ` (${health.failingTarget})`
                          : ""
                      }${health.lastCheckedAt ? `. Last checked ${formatDateTime(health.lastCheckedAt)} UTC.` : ""}`}
                    >
                      <TriangleAlert aria-hidden /> Needs attention
                    </Badge>
                    <span>
                      {describeHealthReason(health.reason)}
                      {health.lastCheckedAt ? (
                        <>
                          , checked <RelativeTime value={health.lastCheckedAt} />
                        </>
                      ) : null}
                    </span>
                  </p>
                ) : null}
              </div>
            );
          },
        }),
        helper.display({
          id: "status",
          header: "Status",
          cell: ({ row }) => {
            const s = STATUS_STYLES[row.original.status];
            return (
              <Badge variant={s.variant}>
                <span aria-hidden className={`size-1.5 rounded-full ${s.dot}`} />
                {s.label}
              </Badge>
            );
          },
        }),
        helper.display({
          id: "clicks",
          header: "Clicks",
          cell: ({ row }) => (
            <span className="text-sm tabular-nums md:text-base">
              <span className="font-semibold">{formatNumber(row.original.clickCount)}</span>
              {row.original.maxClicks !== null ? (
                <span className="text-muted-foreground"> / {formatNumber(row.original.maxClicks)}</span>
              ) : null}
              <span className="text-muted-foreground md:hidden"> clicks</span>
            </span>
          ),
        }),
        helper.display({
          id: "created",
          header: "Created",
          cell: ({ row }) => (
            <span className="text-sm whitespace-nowrap text-muted-foreground">
              {formatDate(row.original.createdAt)}
            </span>
          ),
        }),
        helper.display({
          id: "actions",
          header: () => <span className="sr-only">Actions</span>,
          cell: ({ row }) => {
            const link = row.original;
            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Actions for /${link.code}`}>
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={() =>
                      navigator.clipboard.writeText(link.shortUrl).then(
                        () => toast.success("Copied to clipboard"),
                        () => toast.error("Could not access the clipboard"),
                      )
                    }
                  >
                    <Copy className="size-4" /> Copy short link
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={link.shortUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-4" /> Open short link
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setQrLink(link)}>
                    <QrCode className="size-4" /> QR code
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/dashboard/links/${link.id}`}>
                      <BarChart3 className="size-4" /> Analytics
                    </Link>
                  </DropdownMenuItem>
                  {readOnly ? null : (
                    <>
                      {healthEnabled && link.status === "active" && !link.hasPassword ? (
                        <DropdownMenuItem onSelect={() => recheck.execute({ id: link.id })}>
                          <RefreshCw className="size-4" /> Re-check destination
                        </DropdownMenuItem>
                      ) : null}
                      {healthEnabled && link.health?.needsAttention ? (
                        <DropdownMenuItem onSelect={() => dismiss.execute({ id: link.id })}>
                          <ShieldCheck className="size-4" /> Dismiss warning
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem asChild>
                        <Link href={`/dashboard/links/${link.id}/edit`}>
                          <Pencil className="size-4" /> Edit
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => toggle.execute({ ids: [link.id], enabled: !link.isEnabled })}
                      >
                        <Power className="size-4" /> {link.isEnabled ? "Disable" : "Enable"}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete([link.id])}>
                        <Trash2 className="size-4" /> Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          },
        }),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- action executors are stable
    [admin, readOnly, healthEnabled],
  );

  const table = useTable({ features, columns, data: links, getRowId: (row) => row.id });
  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const busy = remove.isPending || toggle.isPending || move.isPending || moveWorkspace.isPending;

  return (
    <div className="space-y-4">
      <Toolbar tags={tags} healthEnabled={healthEnabled} folders={folders} readOnly={readOnly} />

      {selected.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted px-3 py-2 text-sm"
          role="region"
          aria-label="Bulk actions"
          aria-busy={busy}
        >
          <span className="font-medium">{selected.length} selected</span>
          {readOnly || folders.length === 0 ? null : (
            <Select
              value=""
              disabled={busy}
              onValueChange={(value) =>
                move.execute({ ids: selected.map((l) => l.id), folderId: value === "none" ? null : value })
              }
            >
              <SelectTrigger size="sm" className="w-44 bg-background" aria-label="Move to folder">
                <SelectValue placeholder="Move to folder…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No folder</SelectItem>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {readOnly || moveTargets.length === 0 ? null : (
            <Select
              value=""
              disabled={busy}
              onValueChange={(workspaceId) =>
                moveWorkspace.execute({ ids: selected.map((l) => l.id), workspaceId })
              }
            >
              <SelectTrigger size="sm" className="w-52 bg-background" aria-label="Move to workspace">
                <SelectValue placeholder="Move to workspace…" />
              </SelectTrigger>
              <SelectContent>
                {moveTargets.map((target) => (
                  <SelectItem key={target.id} value={target.id}>
                    {target.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {readOnly ? null : (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => toggle.execute({ ids: selected.map((l) => l.id), enabled: false })}
              >
                <Power className="size-4" /> Disable
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => toggle.execute({ ids: selected.map((l) => l.id), enabled: true })}
              >
                Enable
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadText(toCsv(selected), `links-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv")
            }
          >
            <Download className="size-4" /> Export CSV
          </Button>
          {readOnly ? null : (
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => setConfirmDelete(selected.map((l) => l.id))}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          )}
        </div>
      ) : null}

      {links.length === 0 ? (
        <NothingHere readOnly={readOnly} admin={admin} />
      ) : (
        <div
          aria-busy={pending}
          className={cn(
            "relative overflow-x-auto rounded-xl border bg-card shadow-paper transition-opacity",
            pending && "opacity-60",
          )}
        >
          {/* The roles keep it a table for screen readers while CSS lays the rows out as cards. */}
          <Table role="table" className="max-md:block md:table-fixed">
            <TableHeader className="max-md:hidden">
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => (
                    <TableHead key={header.id} className={COLUMN_WIDTHS[header.column.id]}>
                      {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody role="rowgroup" className="max-md:block">
              {table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  role="row"
                  data-state={row.getIsSelected() ? "selected" : undefined}
                  data-testid="link-row"
                  className="max-md:grid max-md:grid-cols-[auto_auto_auto_minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-3 max-md:gap-y-2.5 max-md:p-4"
                >
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      role="cell"
                      className={cn(
                        "py-3.5 max-md:block max-md:p-0",
                        cell.column.id === "select" && "md:pl-4",
                        cell.column.id === "clicks" && "md:text-right",
                        cell.column.id === "created" && "md:pl-6 xl:pl-8",
                        cell.column.id === "actions" && "md:pr-3 md:text-right",
                        CARD_CELLS[cell.column.id],
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination total={total} page={page} pageSize={pageSize} />

      <QrDialog link={qrLink} open={qrLink !== null} onOpenChange={(open) => !open && setQrLink(null)} />

      <AlertDialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {confirmDelete?.length === 1 ? "this link" : `${confirmDelete?.length ?? 0} links`}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Deleted links stop working immediately. Their short codes stay reserved and can&apos;t be
              reused.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (confirmDelete) remove.execute({ ids: confirmDelete });
                setConfirmDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const FILTERS = ["q", "status", "tag", "folder", "health"] as const;

interface LinkFilters {
  searchParams: ReturnType<typeof useSearchParams>;
  set: (patch: Record<string, string | null>) => void;
  /** The list for the new filters is on its way. */
  pending: boolean;
  /** What is typed in the search box; it reaches the URL a moment later. */
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  filtered: boolean;
  clear: () => void;
}

const FiltersContext = createContext<LinkFilters | null>(null);

function useFilters(): LinkFilters {
  const value = use(FiltersContext);
  if (!value) throw new Error("LinksTable parts must be inside LinksTable");
  return value;
}

function useLinkFilters(): LinkFilters {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!("page" in patch)) next.delete("page");
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const cleared = useRef(false);
  useEffect(() => {
    // "Clear filters" already put the empty search in the URL.
    if (cleared.current) {
      cleared.current = false;
      return;
    }
    const handle = setTimeout(() => {
      if ((searchParams.get("q") ?? "") !== query) set({ q: query });
    }, 300);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const clear = () => {
    cleared.current = query !== "";
    setQuery("");
    set(Object.fromEntries(FILTERS.map((name) => [name, null])));
  };
  return {
    searchParams,
    set,
    pending,
    query,
    setQuery,
    filtered: FILTERS.some((name) => searchParams.has(name)),
    clear,
  };
}

/** As wide as what is chosen. */
const FILTER = "w-auto max-w-56 shrink-0";

function Toolbar({
  tags,
  healthEnabled,
  folders,
  readOnly,
}: {
  tags: string[];
  healthEnabled: boolean;
  folders: FolderOption[];
  readOnly: boolean;
}) {
  const { searchParams, set, pending, query, setQuery, filtered, clear } = useFilters();

  // Keep the active filter selectable even if no remaining link carries it.
  const activeTag = searchParams.get("tag");
  const tagOptions = activeTag && !tags.includes(activeTag) ? [...tags, activeTag] : tags;

  return (
    <div className="space-y-1.5" aria-busy={pending}>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Search links"
            placeholder="Search by code, title or destination…"
            className="h-10 pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {readOnly ? null : <FoldersDialog folders={folders} />}
      </div>
      {/* One line that scrolls sideways on phones. */}
      <div className="-mx-4 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Select
          value={searchParams.get("status") ?? "all"}
          onValueChange={(v) => set({ status: v === "all" ? null : v })}
        >
          <SelectTrigger className={FILTER} aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="expired">Expired or at limit</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
            <SelectItem value="protected">Password protected</SelectItem>
          </SelectContent>
        </Select>
        {folders.length > 0 || searchParams.has("folder") ? (
          <Select
            value={searchParams.get("folder") ?? "all"}
            onValueChange={(v) => set({ folder: v === "all" ? null : v })}
          >
            <SelectTrigger className={FILTER} aria-label="Filter by folder">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All folders</SelectItem>
              <SelectItem value="none">No folder</SelectItem>
              {folders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {healthEnabled || searchParams.has("health") ? (
          <Select
            value={searchParams.get("health") ?? "all"}
            onValueChange={(v) => set({ health: v === "all" ? null : v })}
          >
            <SelectTrigger className={FILTER} aria-label="Filter by destination health">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any destination health</SelectItem>
              <SelectItem value="attention">Needs attention</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
        {tags.length > 0 || searchParams.has("tag") ? (
          <Select
            value={searchParams.get("tag") ?? "all"}
            onValueChange={(v) => set({ tag: v === "all" ? null : v })}
          >
            <SelectTrigger className={FILTER} aria-label="Filter by tag">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tags</SelectItem>
              {tagOptions.map((tag) => (
                <SelectItem key={tag} value={tag}>
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {filtered ? (
          <Button type="button" variant="ghost" className="shrink-0" onClick={clear}>
            Clear filters
          </Button>
        ) : null}
        <Select
          value={searchParams.get("sort") ?? "created_desc"}
          onValueChange={(v) => set({ sort: v === "created_desc" ? null : v })}
        >
          <SelectTrigger className={cn(FILTER, "sm:ml-auto")} aria-label="Sort links">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="created_desc">Newest first</SelectItem>
            <SelectItem value="created_asc">Oldest first</SelectItem>
            <SelectItem value="clicks_desc">Most clicks</SelectItem>
            <SelectItem value="clicks_asc">Fewest clicks</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/** Tag pills in a table row; clicking one filters the list by that tag. */
function TagList({ tags }: { tags: string[] }) {
  const { searchParams, set } = useFilters();
  const active = searchParams.get("tag");
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5" aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag}>
          <button
            type="button"
            aria-label={`Filter by tag ${tag}`}
            aria-pressed={active === tag}
            className="rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => set({ tag: active === tag ? null : tag })}
          >
            <TagBadge
              tag={tag}
              className={
                active === tag
                  ? "text-foreground underline decoration-primary decoration-2 underline-offset-4"
                  : "hover:text-foreground hover:underline hover:underline-offset-4"
              }
            />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Pagination({ total, page, pageSize }: { total: number; page: number; pageSize: number }) {
  const { set } = useFilters();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      <span>
        {from}–{to} of {formatNumber(total)}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => set({ page: String(page - 1) })}
        >
          Previous
        </Button>
        <span aria-current="page">
          Page {page} of {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => set({ page: String(page + 1) })}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

function NothingHere({ readOnly, admin }: { readOnly: boolean; admin: boolean }) {
  const { filtered, clear } = useFilters();
  if (filtered) {
    return (
      <EmptyState
        className="py-16"
        title="Nothing found"
        description="No links match these filters."
        action={
          <Button variant="outline" onClick={clear}>
            Show all links
          </Button>
        }
      />
    );
  }
  if (admin) {
    return (
      <EmptyState
        className="py-16"
        title="No links yet"
        description="Links people make on this instance show up here."
      />
    );
  }
  if (readOnly) {
    return (
      <EmptyState
        className="py-16"
        title="No links yet"
        description="Nobody has added a link to this workspace. Your role is read-only: ask an owner or admin to let you add some."
      />
    );
  }
  return (
    <EmptyState
      className="py-16"
      title="No links yet"
      description="Make one here, or bring the ones you already have with Import."
      action={
        <Button asChild>
          <Link href="/dashboard/links/new">
            <Plus className="size-4" /> Create your first link
          </Link>
        </Button>
      }
    />
  );
}
