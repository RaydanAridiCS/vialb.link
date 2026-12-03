"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { actionMessage } from "@/lib/action-error";
import {
  BIO_BLOCK_KINDS,
  BIO_BLOCK_LABELS,
  blockName,
  parseBlock,
  type BioBlockKind,
} from "@/lib/bio-blocks";
import { LIMITS } from "@/lib/constants";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { destinationUrlSchema } from "@/features/links/schemas";
import type { BioBlockDto, BioBlockState } from "@/server/services/bio.service";
import {
  addBioBlockAction,
  removeBioBlockAction,
  reorderBioBlocksAction,
  updateBioBlockAction,
} from "../actions";
import { BlockForm } from "./block-form";

const STATE_LABELS: Record<Exclude<BioBlockState, "live">, string> = {
  hidden: "Hidden",
  scheduled: "Scheduled",
  ended: "Ended",
  removed: "Link deleted",
  disabled: "Disabled",
  expired: "Expired",
  limit_reached: "Visit limit reached",
};

/** States the owner chose or planned; the others mean a visitor is missing something. */
const CALM_STATES: readonly BioBlockState[] = ["hidden", "scheduled"];

function summary(block: BioBlockDto): string {
  if (block.state === "removed") return "Its short link was deleted. Edit it to add a new address.";
  if (block.state === "scheduled" && block.startsAt)
    return `Shows from ${formatDateTime(block.startsAt)} UTC`;
  if (block.link) return block.link.destinationUrl;
  const { content } = block;
  if (content && "text" in content && content.text) return content.text;
  if (content && "url" in content) return content.url;
  if (content && "items" in content) {
    return `${content.items.length} ${content.items.length === 1 ? "question" : "questions"}`;
  }
  if (content && "name" in content) return content.name;
  return BIO_BLOCK_LABELS[block.kind];
}

/** Everything on the page below the bio: links and the other kinds of content, in order. */
export function BlocksCard({
  blocks,
  onChange,
  children,
}: {
  blocks: BioBlockDto[];
  onChange: Dispatch<SetStateAction<BioBlockDto[]>>;
  /** Shown beside "Add something else". */
  children?: ReactNode;
}) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  /** The kind being written in the full form, or the id of the block being edited. Never both. */
  const [newKind, setNewKind] = useState<BioBlockKind | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const previous = useRef(blocks);
  const full = blocks.length >= LIMITS.bioBlocksMax;

  const add = useAction(addBioBlockAction, {
    onSuccess: ({ data, input }) => {
      if (!data) return;
      onChange((current) => [...current, data.block]);
      if (input.block.kind === "link") {
        setLabel("");
        setUrl("");
      }
      setAddError(null);
      closeForm();
      toast.success(`${BIO_BLOCK_LABELS[data.block.kind]} added`);
    },
    onError: ({ error }) => {
      const message = actionMessage(error, "Could not add this to your page");
      if (newKind) setFormError(message);
      else setAddError(message);
    },
  });
  const update = useAction(updateBioBlockAction, {
    onSuccess: ({ data, input }) => {
      if (!data) return;
      onChange((current) => current.map((b) => (b.id === data.block.id ? data.block : b)));
      if (input.block) closeForm();
    },
    onError: ({ error, input }) => {
      const message = actionMessage(error, "Could not save the change");
      if (input?.block) setFormError(message);
      else toast.error(message);
    },
  });
  const remove = useAction(removeBioBlockAction, {
    onSuccess: ({ input }) => {
      onChange((current) => current.filter((b) => b.id !== input.id));
      toast.success("Removed from your page");
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not remove it")),
  });
  const reorder = useAction(reorderBioBlocksAction, {
    onError: ({ error }) => {
      onChange(previous.current);
      toast.error(actionMessage(error, "Could not change the order"));
    },
  });

  function closeForm() {
    setNewKind(null);
    setEditingId(null);
    setFormError(null);
  }

  function submitLink(event: React.FormEvent) {
    event.preventDefault();
    const block = parseBlock({ kind: "link", label, content: null });
    if (!block.ok) return setAddError(block.error);
    const address = destinationUrlSchema.safeParse(url);
    if (!address.success) return setAddError(address.error.issues[0]?.message ?? "Enter a valid link");
    setAddError(null);
    add.execute({ block: block.value, url: address.data });
  }

  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= blocks.length) return;
    previous.current = blocks;
    const next = arrayMove(blocks, from, to).map((block, position) => ({ ...block, position }));
    onChange(next);
    reorder.execute({ ids: next.map((block) => block.id) });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    move(
      blocks.findIndex((block) => block.id === active.id),
      blocks.findIndex((block) => block.id === over.id),
    );
  }

  const sensors = useSensors(
    // A few pixels of movement first, so pressing the handle is not already a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // What screen readers hear while something is being moved.
  const nameOf = (id: string | number) => {
    const block = blocks.find((b) => b.id === id);
    return block ? blockName(block) : "It";
  };
  const place = (id: string | number) =>
    `position ${blocks.findIndex((b) => b.id === id) + 1} of ${blocks.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}, ${place(active.id)}.`,
    onDragOver: ({ active, over }) => {
      if (!over) return `${nameOf(active.id)} is outside the list.`;
      // Also what is heard right after picking it up.
      if (over.id === active.id) return `Moving ${nameOf(active.id)}, at its own place, ${place(over.id)}.`;
      return `Moving ${nameOf(active.id)}, now at ${place(over.id)}.`;
    },
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} was dropped at ${place(over.id)}.` : `${nameOf(active.id)} was dropped.`,
    onDragCancel: ({ active }) => `${nameOf(active.id)} went back to where it was.`,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">Links and content</CardTitle>
        <CardDescription>
          Each link is a short link of its own, so you see how often it is clicked. Changes here go live right
          away.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          onSubmit={submitLink}
          noValidate
          className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto]"
          aria-label="Add a link"
        >
          <Input
            aria-label="Button label"
            placeholder="Label, e.g. My shop"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            autoComplete="off"
          />
          <Input
            aria-label="Button link"
            type="url"
            placeholder="https://…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoComplete="off"
          />
          <Button type="submit" disabled={add.isPending || full} data-testid="bio-add-button">
            {add.isPending && !newKind ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            Add
          </Button>
          {addError ? (
            <p role="alert" className="text-sm text-destructive sm:col-span-3">
              {addError}
            </p>
          ) : null}
        </form>

        {newKind ? (
          <div className="rounded-lg border p-4">
            <h3 className="mb-4 font-medium">{BIO_BLOCK_LABELS[newKind]}</h3>
            <BlockForm
              key={newKind}
              kind={newKind}
              block={null}
              pending={add.isPending}
              serverError={formError}
              onSave={(output) => add.execute(output)}
              onCancel={closeForm}
            />
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" disabled={full}>
                  Add something else <ChevronDown className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                // The form that opens takes the focus, not the button that is gone by then.
                onCloseAutoFocus={(event) => event.preventDefault()}
              >
                {BIO_BLOCK_KINDS.filter((kind) => kind !== "link").map((kind) => (
                  <DropdownMenuItem
                    key={kind}
                    onSelect={() => {
                      closeForm();
                      setNewKind(kind);
                    }}
                  >
                    {BIO_BLOCK_LABELS[kind]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {full ? null : children}
          </div>
        )}
        {full ? (
          <p className="text-sm text-muted-foreground">
            Your page is full ({LIMITS.bioBlocksMax}). Remove something to add more.
          </p>
        ) : null}

        {blocks.length > 0 ? (
          <DndContext
            // A fixed id keeps the server's HTML and the browser's the same.
            id="bio-blocks"
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            accessibility={{
              announcements,
              screenReaderInstructions: {
                draggable:
                  "Press space to pick it up, the arrow keys to move it, space to drop it, or escape to cancel.",
              },
            }}
          >
            <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
              <ul className="divide-y rounded-lg border" data-testid="bio-buttons">
                {blocks.map((block, index) => (
                  <Row key={block.id} block={block} editing={editingId === block.id}>
                    {editingId === block.id ? (
                      <BlockForm
                        kind={block.kind}
                        block={block}
                        pending={update.isPending}
                        serverError={formError}
                        onSave={(output) => update.execute({ id: block.id, ...output })}
                        onCancel={closeForm}
                      />
                    ) : (
                      <RowActions
                        block={block}
                        first={index === 0}
                        last={index === blocks.length - 1}
                        onMove={(delta) => move(index, index + delta)}
                        onToggle={() => update.execute({ id: block.id, isVisible: !block.isVisible })}
                        onEdit={() => {
                          closeForm();
                          setEditingId(block.id);
                        }}
                        onRemove={() =>
                          setConfirmation({
                            title: `Remove “${blockName(block)}”?`,
                            description:
                              block.kind === "link"
                                ? "It disappears from your page and its short link stops working. Its click history is kept."
                                : "It disappears from your page. This can't be undone.",
                            action: "Remove",
                            destructive: true,
                            onConfirm: () => remove.execute({ id: block.id }),
                          })
                        }
                      />
                    )}
                  </Row>
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing here yet. Add your first link above.</p>
        )}
      </CardContent>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </Card>
  );
}

function Row({ block, editing, children }: { block: BioBlockDto; editing: boolean; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: block.id, disabled: editing });
  const name = blockName(block);
  const clicks = block.link?.clickCount;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "bg-card p-3 first:rounded-t-lg last:rounded-b-lg",
        isDragging && "relative z-10 shadow-md",
      )}
    >
      {editing ? (
        children
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Drag ${name}`}
            className="-ml-1 cursor-grab touch-none rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
          {block.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element -- already a small file, served by this site
            <img src={block.thumbnail.url} alt="" className="size-9 shrink-0 rounded-md object-cover" />
          ) : null}
          {/* <bdi> keeps a right-to-left label readable without moving it to the other side of the row. */}
          <div className="min-w-0 flex-1">
            <p className={cn("truncate font-medium", block.state !== "live" && "text-muted-foreground")}>
              <bdi>{name}</bdi>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              <bdi>{summary(block)}</bdi>
            </p>
          </div>
          <div className="shrink-0 text-right text-xs text-muted-foreground">
            {clicks === undefined ? null : (
              <p>
                <span className="font-medium text-foreground">{formatNumber(clicks)}</span>{" "}
                {clicks === 1 ? "click" : "clicks"}
              </p>
            )}
            {block.state === "live" ? null : (
              <p className={CALM_STATES.includes(block.state) ? undefined : "text-warning"}>
                {STATE_LABELS[block.state]}
              </p>
            )}
          </div>
          {children}
        </div>
      )}
    </li>
  );
}

function RowActions({
  block,
  first,
  last,
  onMove,
  onToggle,
  onEdit,
  onRemove,
}: {
  block: BioBlockDto;
  first: boolean;
  last: boolean;
  onMove: (delta: -1 | 1) => void;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const name = blockName(block);
  return (
    <div className="flex w-full shrink-0 items-center justify-end sm:w-auto">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Move ${name} up`}
        disabled={first}
        onClick={() => onMove(-1)}
      >
        <ArrowUp className="size-4" aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Move ${name} down`}
        disabled={last}
        onClick={() => onMove(1)}
      >
        <ArrowDown className="size-4" aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${block.isVisible ? "Hide" : "Show"} ${name}`}
        onClick={onToggle}
      >
        {block.isVisible ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Edit ${name}`} onClick={onEdit}>
        <Pencil className="size-4" aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Remove ${name}`}
        className="text-destructive hover:text-destructive"
        onClick={onRemove}
      >
        <Trash2 className="size-4" aria-hidden />
      </Button>
    </div>
  );
}
