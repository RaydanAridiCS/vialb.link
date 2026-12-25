import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { withDb } from "./db";
import { BROWSER_UA } from "./helpers";

let counter = 0;
/** A handle nobody else in this run uses. */
function uniqueHandle() {
  counter += 1;
  return `bio${Date.now().toString(36)}${counter}`;
}

const BROWSER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

async function createPage(page: Page, handle: string, options: { publish?: boolean; name?: string } = {}) {
  await page.goto("/dashboard/bio");
  await page.getByLabel("Handle").fill(handle);
  await page.getByLabel("Name", { exact: true }).fill(options.name ?? "Alice Example");
  await page.getByTestId("bio-create").click();
  await expect(page.getByText(/Page created/)).toBeVisible();
  await page.getByLabel("Bio", { exact: true }).fill("Maker of small things");
  await save(page);
  if (options.publish ?? true) await publish(page);
}

async function save(page: Page) {
  await page.getByTestId("bio-save").click();
  await expect(page.getByTestId("bio-save")).toHaveCount(0);
}

async function publish(page: Page) {
  await page.getByRole("button", { name: "Publish page" }).click();
  const next = page.getByRole("dialog", { name: "Add it to your profiles" });
  await expect(next).toBeVisible();
  await next.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Unpublish" })).toBeVisible();
}

async function addButton(page: Page, label: string, url: string) {
  await page.getByLabel("Button label").fill(label);
  await page.getByLabel("Button link").fill(url);
  await page.getByTestId("bio-add-button").click();
  await expect(page.getByTestId("bio-buttons").getByText(label, { exact: true })).toBeVisible();
}

/** The editor shows a new order before it is saved, and a reload would cancel a save that is still on its way. */
async function expectSavedOrder(expected: string[]) {
  await expect
    .poll(() =>
      withDb(async (sql) => {
        const rows = await sql<{ label: string }[]>`select label from bio_buttons order by position`;
        return rows.map((row) => row.label);
      }),
    )
    .toEqual(expected);
}

test.describe("link-in-bio", () => {
  test.beforeEach(async () => {
    // One page per user, and the e2e admin runs every test here.
    await withDb((sql) => sql`delete from links where kind = 'bio_button'`);
    await withDb((sql) => sql`delete from bio_profiles`);
  });

  test("build a page, publish it, and visitors can use it", async ({ page, browser }) => {
    const handle = uniqueHandle();
    await page.goto("/dashboard/bio");
    await expect(page.getByText("Create your page", { exact: true })).toBeVisible();

    await createPage(page, handle);
    await page.getByRole("button", { name: "Add a social link" }).click();
    await page.getByLabel("Link 1", { exact: true }).fill("@alice");
    await expect(page.getByTestId("bio-preview")).toContainText("Alice Example");
    await page.getByRole("tab", { name: "Design" }).click();
    await page.getByRole("group", { name: "Palette" }).getByText("Forest", { exact: true }).click();
    await save(page);
    await page.getByRole("tab", { name: "Content" }).click();

    await addButton(page, "My shop", "https://example.com/shop");
    await addButton(page, "My blog", "https://example.com/blog");
    await expect(page.getByTestId("bio-preview")).toContainText("My shop");

    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const v = await visitor.newPage();
    await v.route("https://example.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Shop</h1>" }),
    );
    await v.goto(`/@${handle}`);
    await expect(v.getByRole("heading", { level: 1, name: "Alice Example" })).toBeVisible();
    await expect(v.getByText("Maker of small things")).toBeVisible();
    await expect(v.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      "https://instagram.com/alice",
    );
    await expect(v.getByRole("link", { name: "Powered by Vialb" })).toBeVisible();
    const buttons = v.getByTestId("bio-page").getByRole("link", { name: /^My / });
    await expect(buttons).toHaveText(["My shop", "My blog"]);

    await buttons.first().click();
    await expect(v).toHaveURL("https://example.com/shop");
    await visitor.close();

    // The click is recorded after the response, so poll the editor.
    await expect(async () => {
      await page.goto("/dashboard/bio");
      await expect(page.getByTestId("bio-buttons").getByRole("listitem").first()).toContainText("1 click", {
        timeout: 1000,
      });
    }).toPass({ timeout: 15_000 });
  });

  test("the page fills a phone, and is a panel in the middle of a wide screen", async ({ page, browser }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const v = await visitor.newPage();
    const panel = v.getByTestId("bio-page");

    await v.setViewportSize({ width: 390, height: 844 });
    await v.goto(`/@${handle}`);
    expect(await panel.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });

    await v.setViewportSize({ width: 1440, height: 900 });
    expect(await panel.boundingBox()).toEqual({ x: 480, y: 40, width: 480, height: 820 });
    const share = await v.getByRole("button", { name: "Share this page" }).boundingBox();
    expect(share?.x).toBeGreaterThan(480);
    expect((share?.x ?? 0) + (share?.width ?? 0)).toBeLessThan(960);
    await visitor.close();
  });

  test("the public page is only there while published, and handles are case-insensitive", async ({
    page,
    request,
  }) => {
    const handle = uniqueHandle();
    await createPage(page, handle, { publish: false });

    expect((await request.get(`/@${handle}`)).status()).toBe(404);

    await publish(page);
    expect((await request.get(`/@${handle}`)).status()).toBe(200);

    const upper = await request.get(`/@${handle.toUpperCase()}`, { maxRedirects: 0 });
    expect(upper.status()).toBe(308);
    expect(upper.headers()["location"]).toContain(`/@${handle}`);

    const internal = await request.get(`/u/${handle}`, { maxRedirects: 0 });
    expect(internal.status()).toBe(308);
    expect(new URL(internal.headers()["location"] ?? "", "http://localhost").pathname).toBe(`/@${handle}`);

    await page.getByRole("button", { name: "Unpublish" }).click();
    await page.getByRole("button", { name: "Take offline" }).click();
    await expect(page.getByRole("button", { name: "Publish page" })).toBeVisible();
    expect((await request.get(`/@${handle}`)).status()).toBe(404);

    // A short link that merely starts with "u" is not mistaken for a bio page.
    expect((await request.get("/ualice-nope", { maxRedirects: 0 })).status()).toBe(404);
  });

  test("a ready-made look reaches the page, the phone's browser and the share image", async ({
    page,
    request,
  }) => {
    const handle = uniqueHandle();
    await page.goto("/dashboard/bio");
    await page.getByLabel("Handle").fill(handle);
    await page.getByLabel("Name", { exact: true }).fill("Lina Runs");
    await page.getByText("Lime", { exact: true }).click();
    await page.getByTestId("bio-create").click();
    await expect(page.getByText(/Page created/)).toBeVisible();
    await publish(page);

    const read = async () => {
      const html = await (await request.get(`/@${handle}`, { headers: { "user-agent": BROWSER } })).text();
      const image = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] ?? "";
      return { html, image, card: await (await request.get(image)).body() };
    };
    const lime = await read();
    expect(lime.html).toContain('<meta name="theme-color" content="#DDF45B"');
    expect([lime.card.readUInt32BE(16), lime.card.readUInt32BE(20)]).toEqual([1200, 630]);

    await page.getByRole("tab", { name: "Design" }).click();
    await page.getByRole("group", { name: "Start from" }).getByText("Cobalt", { exact: true }).click();
    await save(page);
    const cobalt = await read();
    expect(cobalt.html).toContain('<meta name="theme-color" content="#0052CC"');
    expect(cobalt.image).not.toBe(lime.image);
    expect(cobalt.card.equals(lime.card)).toBe(false);
  });

  test("refuses reserved handles and explains why", async ({ page }) => {
    await page.goto("/dashboard/bio");
    await page.getByLabel("Handle").fill("admin");
    await page.getByTestId("bio-create").click();
    await expect(page.getByText("This handle is reserved, please choose another")).toBeVisible();

    await page.getByLabel("Handle").fill("ab");
    await page.getByTestId("bio-create").click();
    await expect(page.getByText(/3-30 characters/)).toBeVisible();
  });

  test("shows whether a handle is free before saving", async ({ page }) => {
    const taken = uniqueHandle();
    await withDb(async (sql) => {
      const [user] = await sql<{ id: string }[]>`select id from "user" limit 1`;
      // A second account owns the handle.
      await sql`insert into "user" (id, name, email, email_verified) values ('other-bio-user', 'Other', 'other-bio@example.com', true) on conflict do nothing`;
      await sql`insert into bio_profiles (user_id, handle) values ('other-bio-user', ${taken}) on conflict do nothing`;
      return user;
    });
    await page.goto("/dashboard/bio");
    await page.getByLabel("Handle").fill(taken);
    await page.getByLabel("Handle").blur();
    await expect(page.getByTestId("handle-status")).toHaveText("This handle is taken");

    await page.getByLabel("Handle").fill(uniqueHandle());
    await page.getByLabel("Handle").blur();
    await expect(page.getByTestId("handle-status")).toHaveText("Available");
    await withDb((sql) => sql`delete from "user" where id = 'other-bio-user'`);
  });

  test("buttons can be reordered, hidden, edited and removed", async ({ page, request }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await addButton(page, "One", "https://example.com/1");
    await addButton(page, "Two", "https://example.com/2");
    await addButton(page, "Three", "https://example.com/3");

    const labels = () => page.getByTestId("bio-buttons").getByRole("listitem").locator("p.font-medium");
    await expect(labels()).toHaveText(["One", "Two", "Three"]);

    await page.getByRole("button", { name: "Move Three up" }).click();
    await expect(labels()).toHaveText(["One", "Three", "Two"]);
    await expectSavedOrder(["One", "Three", "Two"]);
    await page.reload();
    await expect(labels()).toHaveText(["One", "Three", "Two"]);

    await page.getByRole("button", { name: "Hide One" }).click();
    await expect(page.getByRole("button", { name: "Show One" })).toBeVisible();

    await page.getByRole("button", { name: "Edit Two" }).click();
    await page.getByTestId("block-form").getByLabel("Label", { exact: true }).fill("Second");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(labels()).toHaveText(["One", "Three", "Second"]);

    const publicHtml = await (await request.get(`/@${handle}`)).text();
    expect(publicHtml).toContain("Three");
    expect(publicHtml).toContain("Second");
    expect(publicHtml).not.toContain(">One<");

    await page.getByRole("button", { name: "Remove Three" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
    await expect(labels()).toHaveText(["One", "Second"]);
  });

  test("links can be dragged into another order", async ({ page }) => {
    await createPage(page, uniqueHandle());
    await addButton(page, "One", "https://example.com/1");
    await addButton(page, "Two", "https://example.com/2");
    await addButton(page, "Three", "https://example.com/3");
    const labels = () => page.getByTestId("bio-buttons").getByRole("listitem").locator("p.font-medium");

    // Raw mouse moves do not scroll on their own.
    await page
      .getByTestId("bio-buttons")
      .evaluate((list) => list.scrollIntoView({ block: "center", behavior: "instant" }));
    const from = await page.getByRole("button", { name: "Drag Three" }).boundingBox();
    const to = await page.getByRole("button", { name: "Drag One" }).boundingBox();
    if (!from || !to) throw new Error("the drag handles have to be on the page");
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
    await page.mouse.up();
    await expect(labels()).toHaveText(["Three", "One", "Two"]);

    // The same with the keyboard: pick up, move, drop.
    await page.getByRole("button", { name: "Drag Three" }).focus();
    await page.keyboard.press("Space");
    await expect(page.getByText("Moving Three, at its own place, position 1 of 3.")).toBeAttached();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByText("Moving Three, now at position 2 of 3.")).toBeAttached();
    await page.keyboard.press("Space");
    await expect(labels()).toHaveText(["One", "Three", "Two"]);

    await expectSavedOrder(["One", "Three", "Two"]);
    await page.reload();
    await expect(labels()).toHaveText(["One", "Three", "Two"]);
  });

  test("a page can have its own colours, shapes and pictures", async ({ page, request }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await page.getByRole("tab", { name: "Design" }).click();
    await page.getByRole("switch", { name: "Use my own colours" }).click();
    await page.getByLabel("Text", { exact: true }).fill("#F0F0F0");
    await expect(page.getByText(/hard to read on the background/)).toBeVisible();
    await page.getByLabel("Text", { exact: true }).fill("#102A43");
    await page.getByLabel("Background", { exact: true }).fill("#FFF8E1");
    await page.getByText("Square", { exact: true }).click();

    const picture = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#0f7a55" } })
      .png()
      .toBuffer();
    await page
      .getByRole("tabpanel", { name: "Design" })
      .locator('input[type="file"]')
      .setInputFiles({ name: "bg.png", mimeType: "image/png", buffer: picture });
    await page.getByText("A card under the text").click();
    await save(page);

    await page.reload();
    await expect(page.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("Background", { exact: true })).toHaveValue("#FFF8E1");

    const html = await (await request.get(`/@${handle}`)).text();
    expect(html).toContain("#FFF8E1");
    const src = /src="(\/api\/media\/[^"]+)"/.exec(html)?.[1];
    expect((await request.get(src ?? "/missing")).headers()["content-type"]).toBe("image/webp");
  });

  test("insights count people, not bots or the dashboard preview", async ({ page, browser, request }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await addButton(page, "Shop", "https://example.com/shop");

    await page.getByRole("tab", { name: "Insights" }).click();
    await expect(page.getByTestId("bio-insights")).toContainText("No views yet");

    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const v = await visitor.newPage();
    await v.goto(`/@${handle}`);
    await expect(v.getByRole("link", { name: "Shop" })).toBeVisible();
    await visitor.close();
    await request.get(`/@${handle}`, { headers: { "user-agent": "facebookexternalhit/1.1" } });
    await request.get("/@nobody_lives_here");

    // Counting happens after the answer was sent.
    await expect.poll(() => withDb(async (sql) => (await sql`select id from bio_views`).length)).toBe(1);
    await page.getByRole("button", { name: "Last 7 days" }).click();
    await expect(page).toHaveURL(/tab=insights&range=7d/);
    const insights = page.getByTestId("bio-insights");
    await expect(insights.getByRole("img", { name: /^Views over time: 1 in total/ })).toBeVisible();
    await expect(insights).not.toContainText("No views yet");

    // Other tabs still have what was typed, and the address follows.
    await page.getByRole("tab", { name: "Content" }).click();
    await page.getByLabel("Bio", { exact: true }).fill("Not saved yet");
    await page.getByRole("tab", { name: "Insights" }).click();
    await expect(insights).toBeVisible();
    await page.getByRole("tab", { name: "Content" }).click();
    await expect(page.getByLabel("Bio", { exact: true })).toHaveValue("Not saved yet");
  });

  test("settings: search, sharing, a QR code and sending everyone to one link", async ({ page, request }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await addButton(page, "Launch", "https://example.com/launch");

    await page.getByRole("button", { name: "QR code" }).click();
    const qr = page.getByRole("img", { name: `QR code that opens @${handle}` });
    await expect.poll(() => qr.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.keyboard.press("Escape");

    const card = await request.get(`/api/bio/${handle}/card.png`);
    expect(card.headers()["content-type"]).toBe("image/png");
    expect((await request.get("/api/bio/nobody_here_1/card.png")).status()).toBe(404);

    await page.getByRole("tab", { name: "Settings" }).click();
    await page.getByLabel("Title", { exact: true }).fill("Alice, live on Friday");
    await page.getByRole("switch", { name: "Hide from search engines" }).click();
    await page.getByRole("combobox", { name: "Visitors of your page see" }).click();
    await page.getByRole("option", { name: "Launch" }).click();
    await save(page);
    await expect(page.getByText(/Visitors go straight to “Launch”/)).toBeVisible();

    const people = await request.get(`/@${handle}`, { maxRedirects: 0, headers: { "user-agent": BROWSER } });
    expect(people.status()).toBe(307);
    const code = people.headers()["location"] ?? "";
    const next = await request.get(code, { maxRedirects: 0, headers: { "user-agent": BROWSER } });
    expect(next.headers()["location"]).toBe("https://example.com/launch");

    // Link previews and search engines still get the page, with what the owner wrote.
    const bot = await request.get(`/@${handle}`, {
      maxRedirects: 0,
      headers: { "user-agent": "facebookexternalhit/1.1" },
    });
    expect(bot.status()).toBe(200);
    const html = await bot.text();
    expect(html).toContain("<title>Alice, live on Friday");
    expect(html).toContain(`/api/bio/${handle}/card.png`);
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });

  test("a pasted list becomes working links on the page", async ({ page, browser }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await page.getByRole("button", { name: "Import from Linktree" }).click();
    const dialog = page.getByTestId("bio-import");
    await dialog
      .getByLabel("Or paste a list")
      .fill(
        "My shop, https://example.com/shop\nBook a class\nhttps://example.com/class\nBad, https://a:b@example.com/",
      );
    await dialog.getByRole("button", { name: "Use this list" }).click();
    await dialog.getByRole("button", { name: "Add 3 items" }).click();
    await expect(dialog.getByRole("heading", { name: "1 item was not added" })).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByTestId("bio-buttons").getByRole("listitem")).toHaveCount(2);

    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const v = await visitor.newPage();
    await v.goto(`/@${handle}`);
    const href = await v.getByRole("link", { name: "Book a class" }).getAttribute("href");
    const redirect = await visitor.request.get(href ?? "", { maxRedirects: 0 });
    expect(redirect.headers().location).toBe("https://example.com/class");
    await visitor.close();
  });

  test("visitors can leave their email address, and only the owner gets the list", async ({
    page,
    browser,
  }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await page.getByRole("button", { name: "Add something else" }).click();
    await page.getByRole("menuitem", { name: "Email sign-up" }).click();
    const form = page.getByTestId("block-form");
    await form.getByLabel("What people get (optional)").fill("One email a month");
    await form.getByRole("button", { name: "Add to page" }).click();
    await expect(form).toHaveCount(0);

    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const v = await visitor.newPage();
    const join = async (email: string) => {
      await v.goto(`/@${handle}`);
      await v.getByLabel("Email address").fill(email);
      await v.getByRole("checkbox", { name: /Alice Example keeps my address/ }).check();
      await v.getByRole("button", { name: "Sign up" }).click();
      await expect(v.getByText("Thank you, you are on the list.")).toBeVisible();
    };
    await join("fan@example.com");
    await join("FAN@example.com");
    await join("other@example.com");
    // Three visits to the page: sending the form is not one more.
    await expect.poll(() => withDb(async (sql) => (await sql`select id from bio_views`).length)).toBe(3);
    expect((await visitor.request.get("/api/app/bio/subscribers.csv")).status()).toBe(401);
    await visitor.close();

    await page.getByRole("tab", { name: "Audience" }).click();
    const audience = page.getByTestId("bio-audience");
    await expect(audience).toContainText("2 addresses");
    await audience.getByLabel("Find an address").fill("fan");
    await audience.getByRole("button", { name: "Find" }).click();
    await expect(audience.getByRole("listitem")).toHaveCount(1);

    const csv = await page.request.get("/api/app/bio/subscribers.csv");
    expect(csv.headers()["content-type"]).toContain("text/csv");
    expect((await csv.text()).trim().split("\r\n")).toHaveLength(3);

    const everything = await (await page.request.get("/api/app/me/export")).json();
    expect(everything.bioPage.profile.handle).toBe(handle);
    expect(everything.bioPage.blocks).toHaveLength(1);
    expect(everything.bioPage.subscribers).toContainEqual({
      email: "fan@example.com",
      signedUpAt: expect.any(String),
      agreedTo: "I agree that Alice Example keeps my address and may email me.",
    });

    await audience.getByRole("button", { name: "Remove fan@example.com" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
    await expect(audience).toContainText("1 address");
    await expect(audience).toContainText("No address matches");
  });

  test("a page can hold more than links, and players may only load on it", async ({ page, browser }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    const add = async (kind: string, fill: (form: Locator) => Promise<void>) => {
      await page.getByRole("button", { name: "Add something else" }).click();
      await page.getByRole("menuitem", { name: kind }).click();
      const form = page.getByTestId("block-form");
      await fill(form);
      await form.getByRole("button", { name: "Add to page" }).click();
      await expect(form).toHaveCount(0);
    };
    await add("Heading", (form) => form.getByLabel("Heading").fill("About the studio"));
    await add("Text", (form) => form.getByLabel("Text", { exact: true }).fill("Open on weekdays"));
    await add("Video or music", async (form) => {
      await form.getByLabel("Title (optional)").fill("A film");
      await form.getByLabel("Link to the video or song").fill("https://youtu.be/dQw4w9WgXcQ");
    });
    await add("Questions and answers", async (form) => {
      await form.getByLabel("Question 1").fill("Do you ship?");
      await form.getByLabel("Answer 1").fill("Yes, everywhere");
    });
    await add("Contact card", async (form) => {
      await form.getByLabel("Full name").fill("Alice Example");
      await form.getByLabel("Email (optional)").fill("alice@example.com");
    });

    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const v = await visitor.newPage();
    const players: string[] = [];
    await v.route("https://www.youtube-nocookie.com/**", (route) => {
      players.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "text/html", body: "<p>player</p>" });
    });
    await v.goto(`/@${handle}`);
    await expect(v.getByRole("heading", { name: "About the studio" })).toBeVisible();
    await expect(v.getByText("Yes, everywhere")).toBeHidden();
    await v.getByText("Do you ship?").click();
    await expect(v.getByText("Yes, everywhere")).toBeVisible();

    expect(players).toEqual([]);
    await v.getByRole("button", { name: /A film/ }).click();
    await expect(v.frameLocator('iframe[title="A film"]').getByText("player")).toBeVisible();
    expect(players).toHaveLength(1);

    const card = v.getByRole("link", { name: "Save contact" });
    const [download] = await Promise.all([v.waitForEvent("download"), card.click()]);
    expect(download.suggestedFilename()).toBe(`${handle}.vcf`);
    await visitor.close();
  });

  test("a button to a blocked or invalid destination is refused with a message", async ({ page }) => {
    await createPage(page, uniqueHandle());
    await page.getByLabel("Button label").fill("Bad");
    await page.getByLabel("Button link").fill("javascript:alert(1)");
    await page.getByTestId("bio-add-button").click();
    await expect(page.getByRole("alert").filter({ hasText: /valid http/ })).toBeVisible();
    await expect(page.getByTestId("bio-buttons")).toHaveCount(0);
  });

  test("bio buttons stay out of the links list but their links still redirect", async ({ page, request }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await addButton(page, "Hidden link", "https://example.com/hidden-bio-link");

    await page.goto("/dashboard/links");
    await expect(page.getByText("hidden-bio-link")).toHaveCount(0);

    const html = await (await request.get(`/@${handle}`)).text();
    const code = /href="\/([^"]+)" rel="nofollow"/.exec(html)?.[1];
    expect(code).toBeTruthy();
    const redirect = await request.get(`/${code}`, {
      maxRedirects: 0,
      headers: { "user-agent": BROWSER_UA },
    });
    expect(redirect.status()).toBe(302);
    expect(redirect.headers()["location"]).toBe("https://example.com/hidden-bio-link");
  });

  test("deleting the page removes it, its links, and frees the handle", async ({ page, request }) => {
    const handle = uniqueHandle();
    await createPage(page, handle);
    await addButton(page, "Bye", "https://example.com/bye");
    const html = await (await request.get(`/@${handle}`)).text();
    const code = /href="\/([^"]+)" rel="nofollow"/.exec(html)?.[1];

    await page.getByRole("tab", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Delete page" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Create your page", { exact: true })).toBeVisible();

    expect((await request.get(`/@${handle}`)).status()).toBe(404);
    expect(
      (await request.get(`/${code}`, { maxRedirects: 0, headers: { "user-agent": BROWSER_UA } })).status(),
    ).toBe(404);
    await createPage(page, handle);
  });
});
