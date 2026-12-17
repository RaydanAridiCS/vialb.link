import { describe, expect, it } from "vitest";
import { answerOf, FEATURES, OTHERS, otherTool, VIALB } from "@/features/compare/data";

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
    for (const feature of FEATURES) expect(answerOf(VIALB, feature.id).kind, feature.id).not.toBe("unknown");
    // The table is only worth reading when it also shows what is missing here.
    expect(FEATURES.some((feature) => answerOf(VIALB, feature.id).kind === "no")).toBe(true);
  });
});
