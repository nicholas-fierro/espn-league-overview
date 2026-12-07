import { describe, expect, it } from "vitest";
import type { History } from "../../types/api";
import { closedState, modalReducer, type ModalState } from "./modalState";

const hist = (result: "W" | "L", kind: "playoff" | "toilet") => ({
  seasons: [2025],
  franchises: [{ id: 1, org: null, career: {}, seasons: { 2025: { games: [{ week: 15, opp: 2, result, kind }] } } }],
}) as unknown as History;

const openBracketGame = () => modalReducer(closedState, { type: "openMatchup", week: 15, a: 1, b: 2, season: 2025 });

describe("team pop-up state", () => {
  it("opens a team on the page's season and forgets everything on close", () => {
    const s = modalReducer(closedState, { type: "openTeam", id: 4, season: 2024 });
    expect(s).toMatchObject({ open: true, team: 4, year: 2024, match: null, week: null });
    expect(modalReducer(s, { type: "close" })).toEqual(closedState);
  });

  it("a bracket game opens from the winner's side (desktop: inline week)", () => {
    const s = modalReducer(openBracketGame(), { type: "resolveMatchup", history: hist("L", "playoff"), phone: false });
    expect(s).toMatchObject({ team: 2, match: null, week: 15, pending: null });
  });

  it("in the Sacko Bowl it opens from the loser's side (phones: the game, then back)", () => {
    const s = modalReducer(openBracketGame(), { type: "resolveMatchup", history: hist("W", "toilet"), phone: true });
    expect(s).toMatchObject({ team: 2, match: { week: 15, a: 2, b: 1 } });
    expect(modalReducer(s, { type: "back" })).toMatchObject({ team: 2, match: null, week: 15 });
  });

  it("doesn't resolve once the person has moved on", () => {
    const moved: ModalState = { ...openBracketGame(), match: { week: 14, a: 3, b: 4 } };
    expect(modalReducer(moved, { type: "resolveMatchup", history: hist("L", "playoff"), phone: false })).toMatchObject({ team: null, match: { week: 14 } });
  });

  it("picking a team from a game shows that game from its side", () => {
    const s = modalReducer({ ...closedState, open: true, team: 1, year: 2025 }, { type: "pickTeam", id: 2, from: { week: 3, a: 1, b: 2 } });
    expect(s).toMatchObject({ team: 2, match: { week: 3, a: 2, b: 1 } });
  });

  it("switching years clears the open game and week", () => {
    const s = modalReducer({ ...closedState, open: true, team: 1, year: 2025, week: 3, match: { week: 3, a: 1, b: 2 } }, { type: "pickYear", year: 2019 });
    expect(s).toMatchObject({ year: 2019, match: null, week: null });
  });
});
