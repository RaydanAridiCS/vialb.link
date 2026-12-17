import { describe, expect, it } from "vitest";
import { answerOf, FEATURES, MORE_FEATURES, OTHERS, otherTool, VIALB } from "@/features/compare/data";
import { COMPARISON_PAGES } from "@/features/compare/pages";

/** Plans that matter for what a tool does better, but not for any row: Dub Business and Short.io Enterprise. */
const ONLY_IN_TEXT = ["$90", "$148"];

describe("comparison facts", () => {
  it("name where and when they were read", () => {
    for (const tool of OTHERS) {
      expect(tool.source, tool.name).toMatch(/^https:\/\//);
      expect(tool.checked, tool.name).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(otherTool(tool.id)).toBe(tool);
    }
    expect(new Set(OTHERS.map((tool) => tool.id)).size).toBe(OTHERS.length);
  });

  it("say so when a page does not state something, and answer everything about Vialb", () => {
    expect(answerOf({ id: "x", name: "X", plan: "Free", answers: {} }, "links")).toEqual({
      kind: "unknown",
      text: "Not stated",
    });
    for (const feature of [...FEATURES, ...MORE_FEATURES]) {
      expect(answerOf(VIALB, feature.id).kind, feature.id).not.toBe("unknown");
    }
    // The table is only worth reading when it also shows what is missing here.
    expect(FEATURES.some((feature) => answerOf(VIALB, feature.id).kind === "no")).toBe(true);
  });

  it("come with a page per tool that also says when to pick the other one", () => {
    for (const tool of OTHERS) {
      const page = COMPARISON_PAGES[tool.id];
      expect(page.pickThem.length, tool.name).toBeGreaterThanOrEqual(2);
      expect(page.better.length, tool.name).toBeGreaterThanOrEqual(2);
      expect(page.moving.steps, tool.name).toHaveLength(3);
      expect(page.lead, tool.name).toContain(tool.name);
      // Prices in the text have to be the ones in the table, or one of them is out of date.
      const table = JSON.stringify(tool.answers);
      const prices = JSON.stringify(page).match(/\$\d+/g) ?? [];
      for (const price of prices) {
        expect([...(table.match(/\$\d+/g) ?? []), ...ONLY_IN_TEXT], `${tool.name} ${price}`).toContain(price);
      }
    }
  });
});
