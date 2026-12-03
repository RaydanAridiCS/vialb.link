"use client";

import { Import, Loader2 } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { actionMessage } from "@/lib/action-error";
import { LIMITS } from "@/lib/constants";
import { parsePastedLinks, type ImportedPage, type ImportItem } from "@/lib/page-import";
import type { BioBlockDto } from "@/server/services/bio.service";
import { addImportedBlocksAction, readLinktreeAction } from "../actions";
import { IMPORT_BATCH } from "../schemas";

const KIND_LABELS: Record<ImportItem["kind"], string> = {
  link: "Link",
  heading: "Heading",
  embed: "Video or music",
};

interface Row {
  item: ImportItem;
  chosen: boolean;
  /** Its address is on the page already. */
  known: boolean;
}

interface Refused {
  label: string;
  message: string;
}

const addressOf = (item: ImportItem) => (item.kind === "heading" ? null : item.url);

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

/** What else came along, in words: "your name, your text and 3 profiles". */
function extras(page: ImportedPage): string {
  const parts = [
    page.displayName ? "your name" : null,
    page.bio ? "your text" : null,
    page.socials.length > 0 ? plural(page.socials.length, "profile") : null,
  ].filter((part) => part !== null);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "");
}

/** Brings links over from Linktree or a pasted list. Nothing is added before the owner has looked at what was found. */
export function ImportDialog({
  blocks,
  onAdded,
  onFill,
}: {
  blocks: readonly BioBlockDto[];
  onAdded: (blocks: BioBlockDto[]) => void;
  /** Puts the name, text and profiles into whatever is still empty in the form. */
  onFill: (page: ImportedPage) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [pasted, setPasted] = useState("");
  const [problem, setProblem] = useState<{ field: "address" | "pasted" | "add"; message: string } | null>(
    null,
  );
  const [page, setPage] = useState<ImportedPage | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [fill, setFill] = useState(true);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [refused, setRefused] = useState<Refused[] | null>(null);

  const chosen = rows.filter((row) => row.chosen);
  const room = LIMITS.bioBlocksMax - blocks.length;
  const busy = progress !== null;

  const read = useAction(readLinktreeAction, {
    onSuccess: ({ data }) => data && review(data.page),
    onError: ({ error }) =>
      setProblem({ field: "address", message: actionMessage(error, "Could not read this page") }),
  });

  function review(found: ImportedPage) {
    const onPage = new Set(
      blocks.flatMap((block) => {
        const content = block.content && "url" in block.content ? block.content.url : null;
        return [block.link?.destinationUrl, content].filter((url) => typeof url === "string");
      }),
    );
    let left = room;
    setRows(
      found.items.map((item) => {
        const url = addressOf(item);
        const known = url !== null && onPage.has(url);
        const take = !known && left > 0;
        if (take) left--;
        return { item, known, chosen: take };
      }),
    );
    setProblem(null);
    setPage(found);
  }

  function restart() {
    setPage(null);
    setRows([]);
    setProblem(null);
    setRefused(null);
  }

  function change(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) {
      restart();
      setAddress("");
      setPasted("");
      setFill(true);
    }
  }

  function readPasted(event: React.FormEvent) {
    event.preventDefault();
    const found = parsePastedLinks(pasted);
    if (found.items.length === 0) {
      setProblem({ field: "pasted", message: "No web address found. Write one link per line." });
      return;
    }
    review({ ...found, displayName: null, bio: null, socials: [] });
  }

  async function add() {
    if (!page) return;
    const items = chosen.map((row) => row.item);
    const failures: Refused[] = [];
    let count = 0;
    setProblem(null);
    setProgress({ done: 0, total: items.length });
    try {
      for (let start = 0; start < items.length; start += IMPORT_BATCH) {
        const batch = items.slice(start, start + IMPORT_BATCH);
        const result = await addImportedBlocksAction({ items: batch });
        if (!result?.data) throw new Error(actionMessage(result ?? {}, "Could not add your links"));
        onAdded(result.data.added);
        count += result.data.added.length;
        for (const { index, message } of result.data.refused) {
          failures.push({ label: batch[index]?.label ?? "", message });
        }
        // What was handled is no longer chosen, so trying again after an error adds nothing twice.
        const handled = new Set(batch);
        setRows((current) => current.map((row) => (handled.has(row.item) ? { ...row, chosen: false } : row)));
        setProgress({ done: start + batch.length, total: items.length });
      }
    } catch (error) {
      const reason = error instanceof Error && error.message ? error.message : "The connection was lost";
      setProblem({
        field: "add",
        message: count > 0 ? `${plural(count, "item")} added, then it stopped: ${reason}` : reason,
      });
      return;
    } finally {
      setProgress(null);
    }
    const filled = fill && extras(page) !== "";
    if (filled) onFill(page);
    if (count > 0) {
      toast.success(
        `${plural(count, "item")} added to your page${filled ? ". Save to keep the profile details too." : ""}`,
      );
    } else if (filled) {
      toast.success("Profile details filled in. Save to keep them.");
    }
    if (failures.length > 0) setRefused(failures);
    else {
      setOpen(false);
      restart();
      setAddress("");
      setPasted("");
    }
  }

  const problemText = (field: "address" | "pasted" | "add") => (
    <p id={`${id}-${field}-problem`} role="alert" className="text-sm text-destructive empty:hidden">
      {problem?.field === field ? problem.message : null}
    </p>
  );

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Import className="size-4" aria-hidden /> Import from Linktree
        </Button>
      </DialogTrigger>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-xl" data-testid="bio-import">
        {refused ? (
          <>
            <DialogHeader>
              <DialogTitle>{plural(refused.length, "item was", "items were")} not added</DialogTitle>
              <DialogDescription>Everything else is on your page.</DialogDescription>
            </DialogHeader>
            <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border">
              {refused.map(({ label, message }, index) => (
                <li key={index} className="px-3 py-2 text-sm">
                  <p className="font-medium break-words" dir="auto">
                    {label}
                  </p>
                  <p className="text-muted-foreground">{message}</p>
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button type="button" onClick={() => change(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : page ? (
          <>
            <DialogHeader>
              <DialogTitle>Choose what to bring over</DialogTitle>
              <DialogDescription>
                Found {plural(page.items.length, "item")}.
                {page.skipped > 0
                  ? ` ${plural(page.skipped, "entry", "entries")} without a usable address left out.`
                  : ""}{" "}
                Pictures are not copied.
              </DialogDescription>
            </DialogHeader>
            {rows.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground" aria-live="polite">
                    {chosen.length} of {rows.length} chosen
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    className="cursor-pointer underline underline-offset-4 disabled:opacity-50"
                    onClick={() =>
                      setRows((current) => {
                        const all = current.every((row) => row.chosen);
                        return current.map((row) => ({ ...row, chosen: !all }));
                      })
                    }
                  >
                    {chosen.length === rows.length ? "Choose none" : "Choose all"}
                  </button>
                </div>
                <ul className="max-h-[45svh] divide-y overflow-y-auto rounded-lg border">
                  {rows.map((row, index) => (
                    <li key={index}>
                      <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5">
                        <Checkbox
                          className="mt-0.5"
                          checked={row.chosen}
                          disabled={busy}
                          onCheckedChange={(value) =>
                            setRows((current) =>
                              current.map((r, i) => (i === index ? { ...r, chosen: value === true } : r)),
                            )
                          }
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium break-words" dir="auto">
                            {row.item.label}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {row.known ? "Already on your page · " : ""}
                            {addressOf(row.item) ?? KIND_LABELS[row.item.kind]}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {extras(page) ? (
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <Checkbox
                  className="mt-0.5"
                  checked={fill}
                  disabled={busy}
                  onCheckedChange={(value) => setFill(value === true)}
                />
                <span>
                  Also fill in {extras(page)}, where your page has none yet. You check and save those
                  yourself.
                </span>
              </label>
            ) : null}
            {chosen.length > room ? (
              <p className="text-sm text-destructive">
                Your page has room for {room} more. Choose fewer, or remove something first.
              </p>
            ) : null}
            {problemText("add")}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={restart}>
                Back
              </Button>
              <Button
                type="button"
                disabled={
                  busy || chosen.length > room || (chosen.length === 0 && !(fill && extras(page) !== ""))
                }
                onClick={() => void add()}
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {progress
                  ? `Added ${progress.done} of ${progress.total}`
                  : chosen.length > 0
                    ? `Add ${plural(chosen.length, "item")}`
                    : "Fill in"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Bring your links over</DialogTitle>
              <DialogDescription>
                From your own Linktree page, or any list. You choose what to add before anything changes.
              </DialogDescription>
            </DialogHeader>
            <form
              noValidate
              className="space-y-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                setProblem(null);
                read.execute({ address });
              }}
            >
              <Label htmlFor={`${id}-address`}>Your Linktree</Label>
              <div className="flex gap-2">
                <Input
                  id={`${id}-address`}
                  placeholder="linktr.ee/yourname"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  aria-invalid={problem?.field === "address"}
                  aria-describedby={`${id}-address-problem`}
                />
                <Button type="submit" disabled={read.isPending || !address.trim()}>
                  {read.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                  Find links
                </Button>
              </div>
              {problemText("address")}
            </form>
            <form noValidate className="space-y-1.5 border-t pt-4" onSubmit={readPasted}>
              <Label htmlFor={`${id}-pasted`}>Or paste a list</Label>
              <Textarea
                id={`${id}-pasted`}
                rows={5}
                className="max-h-60"
                placeholder={"My shop, https://example.com/shop\nBook a class, https://example.com/classes"}
                value={pasted}
                maxLength={100_000}
                onChange={(event) => setPasted(event.target.value)}
                aria-invalid={problem?.field === "pasted"}
                aria-describedby={`${id}-pasted-problem`}
              />
              {problemText("pasted")}
              <div className="flex justify-end pt-1">
                <Button type="submit" variant="outline" disabled={!pasted.trim()}>
                  Use this list
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
