import { describe, expect, it } from "vitest";
import { livePicks, picksKey, togglePick } from "./picks";

describe("what-if picks", () => {
  it("key is sorted so the same picks share a cache entry", () => {
    expect(picksKey({ "14-3-1": "HOME", "13-4-5": "AWAY" })).toBe("13-4-5:AWAY,14-3-1:HOME");
    expect(picksKey({})).toBe("");
  });

  it("tapping picks, tapping again undoes, tapping the other side switches", () => {
    let p = togglePick({}, "13-4-5", "AWAY");
    expect(p).toEqual({ "13-4-5": "AWAY" });
    p = togglePick(p, "13-4-5", "HOME");
    expect(p).toEqual({ "13-4-5": "HOME" });
    expect(togglePick(p, "13-4-5", "HOME")).toEqual({});
  });

  it("drops picks for games already played", () => {
    expect(livePicks({ a: "HOME", b: "AWAY" }, new Set(["b"]))).toEqual({ b: "AWAY" });
  });
});
