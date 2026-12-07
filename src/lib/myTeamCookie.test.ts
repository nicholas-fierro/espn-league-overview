import { describe, expect, it } from "vitest";
import { myTeamCookie, parseMyTeam, validTeam } from "./myTeamCookie";

describe("my team cookie", () => {
  it("reads the team id among other cookies", () => {
    expect(parseMyTeam("a=1; my_team=7; b=2")).toBe(7);
    expect(parseMyTeam("my_team=12")).toBe(12);
  });
  it("ignores missing or broken values", () => {
    expect(parseMyTeam("")).toBeNull();
    expect(parseMyTeam("not_my_team=3")).toBeNull();
    expect(parseMyTeam("my_team=")).toBeNull();
    expect(parseMyTeam("my_team=abc")).toBeNull();
    expect(parseMyTeam("my_team=-2")).toBeNull();
    expect(parseMyTeam("my_team=1.5")).toBeNull();
  });
  it("saves for a year with SameSite=Lax on the whole site, and forgets", () => {
    expect(myTeamCookie(4)).toBe("my_team=4; Max-Age=31536000; Path=/; SameSite=Lax");
    expect(myTeamCookie(null)).toBe("my_team=; Max-Age=0; Path=/; SameSite=Lax");
    expect(parseMyTeam(myTeamCookie(4).split(";")[0])).toBe(4);
  });
  it("a team that isn't in the current league counts as not picked", () => {
    const teams = [{ id: 1 }, { id: 2 }];
    expect(validTeam(2, teams)).toBe(2);
    expect(validTeam(9, teams)).toBeNull();
    expect(validTeam(2, null)).toBeNull();
    expect(validTeam(null, teams)).toBeNull();
  });
});
