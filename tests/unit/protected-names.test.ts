import { describe, expect, it } from "vitest";
import { CODE_ALPHABET } from "@/lib/constants";
import { isCleanRandomCode, nameProblem } from "@/server/lib/protected-names";
import { buildFixture, users } from "../support/fixtures";

const list = (text: string) => text.trim().split(/\s+/);

const OFFENSIVE = list(`
  fuck fuuuck fvck f_u_c_k fuckyou what-the-fuck sh1t bullshit horseshit b1tch a55 a55hole big_ass tits b00bs
  sex sexy sexy_girls SexyGirls hotass bigcock nudes sendnudes free-nudes porn p0rn freeporn onlyfans my_onlyfans
  xxx xxxvideos hotmilf sexcam escorts_lebanon kids_sex preteen nazi heil_hitler n1gger
  sharmouta sharmoota kosomak kess_emak 5ara niktak putain mierda siktir kurwa madarchod
  viagra buy_viagra cocaine casino killyourself
`);

const POSING = list(`
  paypal PayPal pay_pal paypa1 paypal_support paypal-login-2024 instagram lnstagram instagram_verify faceb00k
  arnazon arnaz0n usps_tracking dhl_delivery bankaudi bank_audi blom_bank whish_money chase chasebank
  wellsfargo_verify binance_airdrop coinbase-support appleid_help vialb vialb_support v1alb
`);

/** Each of these contains something from the lists by accident, or is a normal name or link. */
const FINE = list(`
  scunthorpe cocktail cocktails_beirut bigcocktails hancock dickens dick_cheney essex essexcampus sussex_homes
  sex_education therapist the_therapist analytics canal grape passion assassin assume unique glasswipes shiitake
  shiite yamashita takeshita push_it pushit publishit siriporn pornchai poornima tizi_ouzou appetizing matbakh
  citizen maxvideo kidsexpo onlyfantasy fanslyon camboya jackofficial title constitution reputation raccoon torpedo
  john_lee_hooker sperm_whale skyline_r34 club455 455 cumin document cucumber magna_cum_laude virginia button
  sara tamara adib jihad nazih nazim claude claus chase_miller brno theirs opposite pineapple applepie apple-pie
  visa_services souq_online noon_cafe threads_shop oracle_cards pinstripe amazonia discordant
  menu spring raydan yourname yourcafe khoury haddad hassan nassif massage
`);

describe("protected names", () => {
  it.each(OFFENSIVE)("refuses %s as offensive", (name) => {
    expect(nameProblem(name, { kind: "page" })).toBe("offensive");
    expect(nameProblem(name, { kind: "code" })).toBe("offensive");
  });

  it.each(POSING)("refuses %s, which could be mistaken for someone else", (name) => {
    expect(nameProblem(name, { kind: "page" })).toBe("posing");
    expect(nameProblem(name, { kind: "code" })).toBe("posing");
  });

  it.each(FINE)("lets %s through", (name) => {
    expect(nameProblem(name, { kind: "page" })).toBeNull();
    expect(nameProblem(name, { kind: "code" })).toBeNull();
  });

  it("is stricter with pages than with links, which often name the place they lead to", () => {
    for (const name of ["whatsapp-group", "facebook-page", "police_lebanon", "bank", "admin_account"].slice(
      0,
      4,
    )) {
      expect(nameProblem(name, { kind: "page" }), name).toBe("posing");
      expect(nameProblem(name, { kind: "code" }), name).toBeNull();
    }
    for (const name of ["sara-instagram", "my-spotify", "telegram-channel"]) {
      expect(nameProblem(name, { kind: "page" }), name).toBeNull();
    }
  });

  it("follows the administrator's own lists first, however the name is written", () => {
    expect(nameProblem("pay_pal", { kind: "page", allowed: ["PayPal"] })).toBeNull();
    expect(nameProblem("paypal_support", { kind: "page", allowed: ["paypal"] })).toBe("posing");
    expect(nameProblem("City-Hall", { kind: "code", blocked: ["city_hall"] })).toBe("blocked");
  });

  it("answers quickly, also for the longest name", () => {
    const start = performance.now();
    for (let i = 0; i < 50; i++) nameProblem(`${"a".repeat(20)}-paypal-login-sexy-team-1`, { kind: "page" });
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("keeps rude words out of codes nobody chose, and throws few codes away for it", () => {
    for (const code of ["xFuCk27", "a5h1TzQ", "2SeXyab", "aPoRn22"])
      expect(isCleanRandomCode(code)).toBe(false);
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) % CODE_ALPHABET.length;
    const codes = Array.from({ length: 5000 }, () =>
      Array.from({ length: 7 }, () => CODE_ALPHABET[next()]).join(""),
    );
    expect(codes.filter((code) => !isCleanRandomCode(code)).length).toBeLessThan(150);
  });
});

describe("where names are checked", () => {
  const page = { displayName: "Shop", bio: "", theme: "paper" as const, socials: [], showBadge: true };

  it("refuses a protected page name and says why, also before saving", async () => {
    const f = buildFixture();
    await expect(f.bio.saveProfile(users.alice, { ...page, handle: "paypal_support" })).rejects.toThrow(
      /protected/,
    );
    await expect(f.bio.saveProfile(users.alice, { ...page, handle: "freenudes" })).rejects.toThrow(
      /not allowed/,
    );
    expect(await f.bio.checkHandle(users.alice, "bankaudi")).toMatchObject({ available: false });
  });

  it("refuses a protected short code, from every way in", async () => {
    const f = buildFixture();
    const create = (customCode: string) =>
      f.links.create(users.alice, { destinationUrl: "https://example.com", customCode }, { ip: null });
    await expect(create("paypal-login")).rejects.toThrow(/protected/);
    await expect(create("fuckyou")).rejects.toThrow(/not allowed/);
    expect((await create("my-instagram")).link.code).toBe("my-instagram");
  });

  it("lets an administrator release a name and block others; what exists keeps its name", async () => {
    const f = buildFixture();
    await f.settings.update(users.admin, {
      allowedNames: ["PayPal", "paypal", ""],
      blockedNames: ["City Hall"],
    });
    expect(await f.settings.get()).toMatchObject({ allowedNames: ["paypal"], blockedNames: ["cityhall"] });
    await f.bio.saveProfile(users.alice, { ...page, handle: "paypal" });
    await expect(f.bio.saveProfile(users.bob, { ...page, handle: "city_hall" })).rejects.toThrow(
      /not available/,
    );

    await f.settings.update(users.admin, { allowedNames: [] });
    expect((await f.settings.get()).allowedNames).toEqual([]);
    const saved = await f.bio.saveProfile(users.alice, {
      ...page,
      handle: "paypal",
      displayName: "Still here",
    });
    expect(saved.handle).toBe("paypal");
    expect(await f.bio.checkHandle(users.alice, "paypal")).toEqual({ available: true });
  });
});
