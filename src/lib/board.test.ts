import { describe, expect, it } from "vitest";
import { inkOn } from "./board";

describe("inkOn", () => {
  it("puts near-black on light tier colours", () => {
    expect(inkOn("#b9c6b3")).toBe("#0a0a0a");
    expect(inkOn("#e89178")).toBe("#0a0a0a");
    expect(inkOn("#FFFFFF")).toBe("#0a0a0a");
  });

  it("puts white on dark tier colours", () => {
    expect(inkOn("#b84527")).toBe("#ffffff");
    expect(inkOn("#4a4340")).toBe("#ffffff");
    expect(inkOn("#000000")).toBe("#ffffff");
  });

  it("keeps white for anything that is not #rrggbb", () => {
    expect(inkOn("tomato")).toBe("#ffffff");
  });
});
