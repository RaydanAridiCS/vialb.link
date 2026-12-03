import type { ActionError } from "@/lib/action-error";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addBioBlockAction,
  checkBioHandleAction,
  deleteBioPageAction,
  removeBioBlockAction,
  reorderBioBlocksAction,
  saveBioProfileAction,
  updateBioBlockAction,
} from "@/features/bio/actions";
import { BioEditor } from "@/features/bio/components/bio-editor";
import { BioPageView } from "@/features/bio/components/bio-page-view";
import { parseEmbed } from "@/lib/embeds";
import { PALETTES } from "@/lib/palettes";
import type { BioBlockDto, BioEditorDto, BioPageDto, BioProfileDto } from "@/server/services/bio.service";
import { router } from "../support/navigation-mock";

vi.mock("@/features/bio/actions", () => ({
  addBioBlockAction: vi.fn(),
  checkBioHandleAction: vi.fn(),
  deleteBioPageAction: vi.fn(),
  removeBioBlockAction: vi.fn(),
  reorderBioBlocksAction: vi.fn(),
  saveBioProfileAction: vi.fn(),
  updateBioBlockAction: vi.fn(),
}));
// Runs the "action" and then the success or error callback, like the real hook does after the server replies.
vi.mock("next-safe-action/hooks", () => ({
  useAction: (
    fn: (input: unknown) => Promise<{ data?: unknown; serverError?: ActionError }>,
    options?: {
      onSuccess?: (arg: { data: unknown; input: unknown }) => void;
      onError?: (arg: { error: { serverError?: ActionError }; input: unknown }) => void;
    },
  ) => ({
    execute: (input: unknown) => {
      void Promise.resolve(fn(input)).then((result) => {
        if (result?.serverError) options?.onError?.({ error: { serverError: result.serverError }, input });
        else options?.onSuccess?.({ data: result?.data, input });
      });
    },
    isPending: false,
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mocked = (fn: unknown) => fn as ReturnType<typeof vi.fn>;
const save = mocked(saveBioProfileAction);
const check = mocked(checkBioHandleAction);
const add = mocked(addBioBlockAction);
const update = mocked(updateBioBlockAction);
const remove = mocked(removeBioBlockAction);
const reorder = mocked(reorderBioBlocksAction);
const deletePage = mocked(deleteBioPageAction);

const profile: BioProfileDto = {
  handle: "alice",
  displayName: "Alice",
  bio: "Maker",
  avatarUrl: null,
  theme: "paper",
  socials: [],
  showBadge: true,
  isPublished: true,
  pageUrl: "https://sho.rt/@alice",
};

function block(id: string, label: string, over: Partial<BioBlockDto> = {}): BioBlockDto {
  return {
    id,
    kind: "link",
    label,
    content: null,
    layout: "classic",
    highlight: false,
    thumbnail: null,
    startsAt: null,
    endsAt: null,
    isVisible: true,
    position: 0,
    state: "live",
    link: linkOf(id),
    ...over,
  };
}

function linkOf(
  id: string,
  over: Partial<NonNullable<BioBlockDto["link"]>> = {},
): NonNullable<BioBlockDto["link"]> {
  return {
    id: `link-${id}`,
    code: `code-${id}`,
    shortUrl: `https://sho.rt/code-${id}`,
    destinationUrl: `https://example.com/${id}`,
    clickCount: 3,
    status: "active",
    hasPassword: false,
    warning: "none",
    ...over,
  };
}

function renderEditor(initial: BioEditorDto) {
  render(
    <BioEditor
      initial={initial}
      siteUrl="https://sho.rt"
      suggestion={{ handle: "suggested", displayName: "Suggested Name" }}
    />,
  );
  return userEvent.setup();
}

const LINK = { kind: "link", layout: "classic", highlight: false, imageUrl: null } as const;

const page: BioPageDto = {
  handle: "alice",
  displayName: "Alice Example",
  bio: "Line one\nLine two",
  avatarUrl: "https://img.example/a.png",
  theme: "forest",
  socials: [
    { platform: "github", url: "https://github.com/alice" },
    { platform: "email", url: "mailto:me@example.com" },
  ],
  showBadge: true,
  blocks: [
    { ...LINK, id: "b1", label: "My shop", href: "/Abc123" },
    { ...LINK, id: "b2", label: "Blog", href: "/Def456" },
  ],
};

beforeEach(() => {
  for (const fn of [save, check, add, update, remove, reorder, deletePage]) fn.mockReset();
});

describe("BioPageView", () => {
  it("shows the name, handle, bio, social links and buttons", () => {
    render(<BioPageView page={page} />);
    expect(screen.getByRole("heading", { level: 1, name: "Alice Example" })).toBeInTheDocument();
    expect(screen.getByText("@alice")).toBeInTheDocument();
    expect(screen.getByText(/Line one/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My shop" })).toHaveAttribute("href", "/Abc123");
    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/Def456");
  });

  it("opens social links safely in a new tab", () => {
    render(<BioPageView page={page} />);
    const github = screen.getByRole("link", { name: "GitHub" });
    expect(github).toHaveAttribute("href", "https://github.com/alice");
    expect(github).toHaveAttribute("target", "_blank");
    expect(github.getAttribute("rel")).toContain("noopener");
    expect(github.getAttribute("rel")).toContain("nofollow");
    expect(screen.getByRole("link", { name: "Email" })).toHaveAttribute("href", "mailto:me@example.com");
  });

  it("uses the chosen palette and keeps the avatar decorative", () => {
    render(<BioPageView page={page} />);
    expect(screen.getByTestId("bio-page")).toHaveStyle({ background: PALETTES.forest.bg });
    const avatar = document.querySelector("img");
    expect(avatar).toHaveAttribute("src", "https://img.example/a.png");
    expect(avatar).toHaveAttribute("alt", "");
    expect(avatar).toHaveAttribute("referrerpolicy", "no-referrer");
  });

  it("falls back to the handle and an initial when there is no name or picture", () => {
    render(<BioPageView page={{ ...page, displayName: null, avatarUrl: null, bio: null, socials: [] }} />);
    expect(screen.getByRole("heading", { level: 1, name: "@alice" })).toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("hides the badge when the owner turned it off", () => {
    const { rerender } = render(<BioPageView page={page} />);
    expect(screen.getByRole("link", { name: /Powered by/ })).toHaveAttribute("href", "/");
    rerender(<BioPageView page={{ ...page, showBadge: false }} />);
    expect(screen.queryByText(/Powered by/)).not.toBeInTheDocument();
  });

  it("renders text as text, never as markup", () => {
    render(
      <BioPageView
        page={{
          ...page,
          displayName: "<img src=x onerror=alert(1)>",
          bio: "<script>alert(1)</script>",
          blocks: [{ ...LINK, id: "x", label: "<b>bold</b>", href: "/x" }],
        }}
      />,
    );
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByRole("link", { name: "<b>bold</b>" })).toBeInTheDocument();
    expect(screen.getByText("<script>alert(1)</script>")).toBeInTheDocument();
  });

  it("is inert in preview mode: no links to click, no page heading", () => {
    render(<BioPageView page={page} preview />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByText("My shop")).toBeInTheDocument();
  });

  it("invites links in an empty preview and says nothing on an empty public page", () => {
    const empty = { ...page, blocks: [] };
    const { unmount } = render(<BioPageView page={empty} preview />);
    expect(screen.getByText("Your links will appear here.")).toBeInTheDocument();
    unmount();
    render(<BioPageView page={empty} />);
    expect(screen.queryByText("Your links will appear here.")).not.toBeInTheDocument();
  });
});

describe("BioBlocksView", () => {
  const embed = parseEmbed("https://youtu.be/dQw4w9WgXcQ");
  if (!embed) throw new Error("the fixture has to be a valid video");
  const blocks: BioPageDto["blocks"] = [
    { kind: "heading", id: "h", label: "Find me" },
    { kind: "text", id: "t", label: "", text: "Open on weekdays" },
    { kind: "embed", id: "e", label: "My film", url: "https://youtu.be/dQw4w9WgXcQ", embed },
    { kind: "faq", id: "f", label: "Questions", items: [{ question: "Do you ship?", answer: "Yes" }] },
    {
      kind: "contact",
      id: "c",
      label: "Save contact",
      href: "/api/bio/alice/contact/c",
      contact: {
        name: "Alice Example",
        organization: "Example Ltd",
        jobTitle: "Potter",
        phone: "+1 (555) 010-0000",
        email: "alice@example.com",
        website: "https://example.com/",
      },
    },
  ];

  it("loads a player only after the visitor asks, and keeps it in a sandbox", async () => {
    const user = userEvent.setup();
    render(<BioPageView page={{ ...page, blocks }} />);
    expect(document.querySelector("iframe")).toBeNull();
    await user.click(screen.getByRole("button", { name: /My film/ }));
    const frame = screen.getByTitle("My film");
    expect(frame).toHaveAttribute("src", embed.src);
    expect(frame.getAttribute("sandbox")).not.toContain("allow-top-navigation");
  });

  it("shows headings, text, questions and a contact people can call, mail and save", () => {
    render(<BioPageView page={{ ...page, blocks }} />);
    expect(screen.getByRole("heading", { level: 2, name: "Find me" })).toBeInTheDocument();
    expect(screen.getByText("Open on weekdays")).toBeInTheDocument();
    expect(screen.getByText("Do you ship?")).toBeInTheDocument();
    expect(screen.getByText("Potter, Example Ltd")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+1 (555) 010-0000" })).toHaveAttribute(
      "href",
      "tel:+15550100000",
    );
    expect(screen.getByRole("link", { name: "alice@example.com" })).toHaveAttribute(
      "href",
      "mailto:alice@example.com",
    );
    expect(screen.getByRole("link", { name: "example.com" }).getAttribute("rel")).toContain("nofollow");
    expect(screen.getByRole("link", { name: "Save contact" })).toHaveAttribute(
      "href",
      "/api/bio/alice/contact/c",
    );
  });

  it("has nothing to click in the preview", () => {
    render(<BioPageView page={{ ...page, blocks }} preview />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("heading")).toHaveLength(0);
  });
});

describe("BioEditor before a page exists", () => {
  it("starts from the suggestion, previews it, and keeps buttons locked", () => {
    renderEditor({ profile: null, blocks: [] });
    expect(screen.getByLabelText("Handle")).toHaveValue("suggested");
    expect(screen.getByLabelText("Name")).toHaveValue("Suggested Name");
    expect(within(screen.getByTestId("bio-preview")).getByText("Suggested Name")).toBeInTheDocument();
    expect(screen.getByText("Create your page first, then add links and content here.")).toBeInTheDocument();
    expect(screen.getByLabelText("Button label")).toBeDisabled();
    expect(screen.getByTestId("bio-add-button")).toBeDisabled();
    expect(screen.getByTestId("bio-save")).toHaveTextContent("Create page");
  });

  it("previews edits as you type, including the theme and a social link", async () => {
    const user = renderEditor({ profile: null, blocks: [] });
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Zed");
    expect(within(screen.getByTestId("bio-preview")).getByText("Zed")).toBeInTheDocument();

    await user.click(screen.getByText("Ocean", { exact: true }));
    expect(within(screen.getByTestId("bio-preview")).getByTestId("bio-page")).toHaveStyle({
      background: PALETTES.ocean.bg,
    });

    await user.click(screen.getByRole("button", { name: "Add a social link" }));
    await user.type(screen.getByLabelText("Link 1"), "@zed");
    expect(within(screen.getByTestId("bio-preview")).getByText("Instagram")).toBeInTheDocument();
  });

  it("explains a bad handle instead of sending it", async () => {
    const user = renderEditor({ profile: null, blocks: [] });
    await user.clear(screen.getByLabelText("Handle"));
    await user.type(screen.getByLabelText("Handle"), "admin");
    await user.click(screen.getByTestId("bio-save"));
    expect(await screen.findByText("This handle is reserved, please choose another")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects a social link that points at the wrong site", async () => {
    const user = renderEditor({ profile: null, blocks: [] });
    await user.click(screen.getByRole("button", { name: "Add a social link" }));
    await user.type(screen.getByLabelText("Link 1"), "https://evil.example/alice");
    await user.click(screen.getByTestId("bio-save"));
    expect(await screen.findByText("This does not look like a link to Instagram")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it("saves, drops blank social rows, and unlocks the buttons", async () => {
    save.mockResolvedValue({ data: { profile: { ...profile, handle: "suggested", isPublished: false } } });
    const user = renderEditor({ profile: null, blocks: [] });
    await user.click(screen.getByRole("button", { name: "Add a social link" }));
    await user.click(screen.getByTestId("bio-save"));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      handle: "suggested",
      displayName: "Suggested Name",
      theme: "paper",
      socials: [],
      isPublished: false,
      showBadge: true,
    });
    await waitFor(() => expect(screen.getByLabelText("Button label")).toBeEnabled());
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.getByTestId("bio-save")).toHaveTextContent("Save changes");
  });

  it("shows a server-side handle error on the field", async () => {
    save.mockResolvedValue({ serverError: { message: "This handle is taken", field: "handle" } });
    const user = renderEditor({ profile: null, blocks: [] });
    await user.click(screen.getByTestId("bio-save"));
    expect(await screen.findByText("This handle is taken")).toBeInTheDocument();
  });

  it("reports whether a handle is free when you leave the field", async () => {
    check.mockResolvedValue({ data: { available: false, reason: "This handle is taken" } });
    const user = renderEditor({ profile: null, blocks: [] });
    await user.clear(screen.getByLabelText("Handle"));
    await user.type(screen.getByLabelText("Handle"), "taken_one");
    await user.tab();
    expect(await screen.findByText("This handle is taken")).toBeInTheDocument();
    expect(check).toHaveBeenCalledWith({ handle: "taken_one" });
  });

  it("does not ask the server about handles it can already reject", async () => {
    const user = renderEditor({ profile: null, blocks: [] });
    await user.clear(screen.getByLabelText("Handle"));
    await user.type(screen.getByLabelText("Handle"), "no");
    await user.tab();
    expect(check).not.toHaveBeenCalled();
  });
});

describe("BioEditor with a page and buttons", () => {
  const initial: BioEditorDto = {
    profile,
    blocks: [
      block("a", "Alpha"),
      block("b", "Beta", { isVisible: false, state: "hidden" }),
      block("c", "Gamma", { state: "expired", link: linkOf("c", { status: "expired", clickCount: 1200 }) }),
    ],
  };
  const list = () => within(screen.getByTestId("bio-buttons"));
  const rowOf = (label: string) => list().getByText(label, { exact: true }).closest("li") as HTMLElement;

  it("lists links with their clicks and status, and previews only what visitors see", () => {
    renderEditor(initial);
    expect(within(rowOf("Alpha")).getByText("3")).toBeInTheDocument();
    expect(within(rowOf("Gamma")).getByText("1,200")).toBeInTheDocument();
    expect(within(rowOf("Gamma")).getByText("Expired")).toBeInTheDocument();
    expect(within(rowOf("Beta")).getByText("Hidden")).toBeInTheDocument();
    const preview = within(screen.getByTestId("bio-preview"));
    expect(preview.getByText("Alpha")).toBeInTheDocument();
    expect(preview.queryByText("Beta")).not.toBeInTheDocument();
    expect(preview.queryByText("Gamma")).not.toBeInTheDocument();
  });

  it("can't move the first button up or the last one down", () => {
    renderEditor(initial);
    expect(screen.getByRole("button", { name: "Move Alpha up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Gamma down" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Alpha down" })).toBeEnabled();
  });

  it("reorders and tells the server the new order", async () => {
    reorder.mockResolvedValue({ data: { reordered: true } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Move Gamma up" }));
    expect(reorder).toHaveBeenCalledWith({ ids: ["a", "c", "b"] });
    const labels = within(screen.getByTestId("bio-buttons"))
      .getAllByRole("listitem")
      .map((li) => li.querySelector("p.font-medium")?.textContent);
    expect(labels).toEqual(["Alpha", "Gamma", "Beta"]);
  });

  it("puts the order back and says so when the server refuses it", async () => {
    reorder.mockResolvedValue({ serverError: { message: "The order does not match your buttons." } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Move Gamma up" }));
    await waitFor(() => {
      const labels = within(screen.getByTestId("bio-buttons"))
        .getAllByRole("listitem")
        .map((li) => li.querySelector("p.font-medium")?.textContent);
      expect(labels).toEqual(["Alpha", "Beta", "Gamma"]);
    });
  });

  it("hides and shows a button", async () => {
    update.mockResolvedValue({ data: { block: block("a", "Alpha", { isVisible: false, state: "hidden" }) } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Hide Alpha" }));
    expect(update).toHaveBeenCalledWith({ id: "a", isVisible: false });
    expect(await screen.findByRole("button", { name: "Show Alpha" })).toBeInTheDocument();
    expect(within(screen.getByTestId("bio-preview")).queryByText("Alpha")).not.toBeInTheDocument();
  });

  it("edits label and link in place and checks them first", async () => {
    update.mockResolvedValue({ data: { block: block("a", "Alpha 2") } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Edit Alpha" }));
    const form = within(screen.getByTestId("block-form"));
    await user.clear(form.getByLabelText("Link"));
    await user.type(form.getByLabelText("Link"), "not a url");
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid http/);
    expect(update).not.toHaveBeenCalled();

    await user.clear(form.getByLabelText("Link"));
    await user.type(form.getByLabelText("Link"), "https://example.com/new");
    await user.clear(form.getByLabelText("Label"));
    await user.type(form.getByLabelText("Label"), "Alpha 2");
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(update).toHaveBeenCalledWith({
      id: "a",
      block: { kind: "link", label: "Alpha 2", content: null },
      url: "https://example.com/new",
      layout: "classic",
      highlight: false,
      thumbnailId: null,
      warning: "none",
      startsAt: null,
      endsAt: null,
    });
    expect(await list().findByText("Alpha 2")).toBeInTheDocument();
    expect(screen.queryByTestId("block-form")).not.toBeInTheDocument();
  });

  it("shows the server's reason when an edit is refused", async () => {
    update.mockResolvedValue({ serverError: { message: "This domain is blocked" } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Edit Alpha" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("This domain is blocked")).toBeInTheDocument();
  });

  it("only touches a password when asked to", async () => {
    update.mockResolvedValue({ data: { block: block("a", "Alpha") } });
    const user = renderEditor({
      profile,
      blocks: [block("a", "Alpha", { link: linkOf("a", { hasPassword: true }) })],
    });
    const open = async () => {
      await user.click(screen.getByRole("button", { name: "Edit Alpha" }));
      await user.click(screen.getByText("More options"));
    };
    await open();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty("password");
    await waitFor(() => expect(screen.queryByTestId("block-form")).not.toBeInTheDocument());
  });

  it("removes a password with the switch, and refuses one that is too short", async () => {
    update.mockResolvedValue({ serverError: { message: "stay open" } });
    const user = renderEditor({
      profile,
      blocks: [block("a", "Alpha", { link: linkOf("a", { hasPassword: true }) })],
    });
    await user.click(screen.getByRole("button", { name: "Edit Alpha" }));
    await user.click(screen.getByText("More options"));
    await user.type(screen.getByLabelText("Password (optional)"), "abc");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/at least/);
    expect(update).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Password (optional)"));
    await user.click(screen.getByRole("switch", { name: "Remove the password" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(update.mock.calls[0]?.[0]).toMatchObject({ password: null });
  });

  it("offers a new address when the short link behind it was deleted", async () => {
    update.mockResolvedValue({ data: { block: block("a", "Alpha") } });
    const user = renderEditor({ profile, blocks: [block("a", "Alpha", { state: "removed", link: null })] });
    expect(within(rowOf("Alpha")).getByText("Link deleted")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit Alpha" }));
    const form = within(screen.getByTestId("block-form"));
    expect(form.getByLabelText("Link")).toHaveValue("");
    await user.type(form.getByLabelText("Link"), "https://example.com/again");
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(update.mock.calls[0]?.[0]).toMatchObject({ id: "a", url: "https://example.com/again" });
  });

  it("asks before removing a button", async () => {
    remove.mockResolvedValue({ data: { removed: true } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Remove Alpha" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(remove).toHaveBeenCalledWith({ id: "a" });
    await waitFor(() => expect(list().queryByText("Alpha", { exact: true })).not.toBeInTheDocument());
  });

  it("adds a button after checking label and link", async () => {
    add.mockResolvedValue({ data: { block: block("n", "Newsletter") } });
    const user = renderEditor(initial);

    await user.click(screen.getByTestId("bio-add-button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Give the button a label");
    await user.type(screen.getByLabelText("Button label"), "Newsletter");
    await user.type(screen.getByLabelText("Button link"), "javascript:alert(1)");
    await user.click(screen.getByTestId("bio-add-button"));
    expect(await screen.findByText(/valid http/)).toBeInTheDocument();
    expect(add).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Button link"));
    await user.type(screen.getByLabelText("Button link"), "https://example.com/news");
    await user.click(screen.getByTestId("bio-add-button"));
    expect(add).toHaveBeenCalledWith({
      block: { kind: "link", label: "Newsletter", content: null },
      url: "https://example.com/news",
    });
    expect(await list().findByText("Newsletter")).toBeInTheDocument();
    expect(screen.getByLabelText("Button label")).toHaveValue("");
  });

  it("shows why a button could not be added", async () => {
    add.mockResolvedValue({ serverError: { message: "A page can have at most 100 blocks" } });
    const user = renderEditor(initial);
    await user.type(screen.getByLabelText("Button label"), "One more");
    await user.type(screen.getByLabelText("Button link"), "https://example.com/more");
    await user.click(screen.getByTestId("bio-add-button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("A page can have at most 100 blocks");
  });

  it("adds questions and answers through the full form", async () => {
    const faq = block("q", "", {
      kind: "faq",
      link: null,
      content: { items: [{ question: "Do you ship?", answer: "Yes" }] },
    });
    add.mockResolvedValue({ data: { block: faq } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Add something else" }));
    await user.click(await screen.findByRole("menuitem", { name: "Questions and answers" }));
    const form = within(screen.getByTestId("block-form"));
    await user.click(form.getByRole("button", { name: "Add to page" }));
    expect(form.getByRole("alert")).toHaveTextContent("Every question needs some text");
    expect(add).not.toHaveBeenCalled();

    await user.type(form.getByLabelText("Question 1"), "Do you ship?");
    await user.type(form.getByLabelText("Answer 1"), "Yes");
    await user.click(form.getByRole("button", { name: "Add to page" }));
    expect(add).toHaveBeenCalledWith({
      block: { kind: "faq", label: "", content: { items: [{ question: "Do you ship?", answer: "Yes" }] } },
      startsAt: null,
      endsAt: null,
    });
    expect(await list().findByText("1 question")).toBeInTheDocument();
    expect(within(screen.getByTestId("bio-preview")).getByText("Do you ship?")).toBeInTheDocument();
  });

  it("deletes the whole page after confirmation", async () => {
    deletePage.mockResolvedValue({ data: { deleted: true } });
    const user = renderEditor(initial);
    await user.click(screen.getByRole("button", { name: "Delete page" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(deletePage).toHaveBeenCalled();
    expect(
      await screen.findByText("Create your page first, then add links and content here."),
    ).toBeInTheDocument();
  });

  it("offers the public link only while published", () => {
    renderEditor({ ...initial, profile: { ...profile, isPublished: false } });
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Open/ })).not.toBeInTheDocument();
    expect(screen.getByText("https://sho.rt/@alice")).toBeInTheDocument();
  });
});
