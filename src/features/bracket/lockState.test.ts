import { describe, expect, it } from "vitest";
import type { BracketTeam, Clinch } from "../../types/api";
import { lockState } from "./lockState";

const t = (id: number, seed: number) => ({ id, seed, name: "T", score: null, won: null, advanced: null }) as BracketTeam;
const clinch = (status: Clinch["status"], seedLock: Clinch["seedLock"]) => ({ status, seedLock, complete: true, gamesLeft: 2, bounds: { low: 0, high: 0 } });

describe("lockState", () => {
  it("inks a playoff team whose exact seed is locked", () => {
    expect(lockState(t(1, 2), "winners", true, clinch({ 1: "z" }, { 1: 2 }))?.stamp[0]).toBe("Bye");
  });
  it("needs the seed itself locked, not just a clinch", () => {
    expect(lockState(t(1, 2), "winners", true, clinch({ 1: "x" }, { 1: 3 }))).toBeNull();
  });
  it("only eliminated teams ink in the Sacko Bowl", () => {
    expect(lockState(t(5, 9), "losers", true, clinch({ 5: "e" }, { 5: 9 }))?.stamp[0]).toBe("Out");
    expect(lockState(t(5, 9), "losers", true, clinch({ 5: "x" }, { 5: 9 }))).toBeNull();
  });
  it("nothing is inked once the bracket is real", () => {
    expect(lockState(t(1, 2), "winners", false, clinch({ 1: "z" }, { 1: 2 }))).toBeNull();
  });
});
