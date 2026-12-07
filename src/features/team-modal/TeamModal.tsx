import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { historyQuery } from "../../api/queries";
import { centerInTrack } from "../../components/HScroll";
import { TeamLogo } from "../../components/TeamLogo";
import { PHONE_QUERY } from "../../config/theme";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { cx } from "../../lib/css";
import type { History, LeagueSeason, TeamId } from "../../types/api";
import type { TeamModalApi } from "../../state/TeamModalContext";
import { FranchiseRail } from "./FranchiseRail";
import { Matchup } from "./Matchup";
import { ModalDispatch } from "./ModalActions";
import { closedState, modalReducer, type ModalAction, type ModalState } from "./modalState";
import { SeasonPane } from "./SeasonPane";
import { useSheetHeaderCollapse } from "./useSheetHeaderCollapse";

// The team pop-up. Desktop: a two-pane dialog (rail = the franchise, main = a season or a
// game). Phones: a full-screen sheet that scrolls as one column.
export const TeamModal = forwardRef<TeamModalApi, {
  /** The season selected on the page (the pop-up opens on it). */
  season: number;
  /** The season data on the page, to show a team before the history arrives. */
  pageData: LeagueSeason | null;
}>(function TeamModal({ season, pageData }, ref) {
  const [state, rawDispatch] = useReducer(modalReducer, closedState);
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const phone = useMediaQuery(PHONE_QUERY);
  const history = useQuery({ ...historyQuery(), enabled: state.open });
  const scrollToMain = useRef(false);

  useImperativeHandle(ref, () => ({
    openTeam: (id: TeamId) => rawDispatch({ type: "openTeam", id, season }),
    openMatchup: (week: number, a: TeamId, b: TeamId) => rawDispatch({ type: "openMatchup", week, a, b, season }),
  }), [season]);

  const dispatch = (a: ModalAction) => {
    // The sheet (phones) scrolls as one column: bring a game that was just opened into view.
    if (a.type === "openGame" && phone) scrollToMain.current = true;
    rawDispatch(a);
  };

  // A game opened from a bracket: once the history says who won, show it from that side.
  useEffect(() => {
    if (state.pending && history.data) rawDispatch({ type: "resolveMatchup", history: history.data, phone });
  }, [state.pending, history.data, phone]);

  useEffect(() => {
    const d = dialog.current;
    if (state.open && d && !d.open) d.showModal();
  }, [state.open]);

  // After each render: keep the picked week chip in view, and scroll to a just-opened game.
  useLayoutEffect(() => {
    centerInTrack(box.current?.querySelector<HTMLElement>('.chip[aria-pressed="true"]'));
    if (scrollToMain.current) {
      scrollToMain.current = false;
      box.current?.querySelector(".tm-main")?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  });

  useSheetHeaderCollapse(box, phone);

  const onClose = () => {
    rawDispatch({ type: "close" });
    const b = box.current;
    if (b) { b.style.setProperty("--p", "0"); b.scrollTop = 0; }
  };

  // A game opened from a bracket has no team: one pane, no rail.
  const solo = state.open && state.team == null && Boolean(state.match);
  return (
    <dialog ref={dialog} className={cx("team-modal", solo && "solo")} aria-label="Team history"
      onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
      <div className={cx("tmod", solo && "solo")} id="tmod" ref={box}>
        {state.open && (
          <ModalDispatch.Provider value={dispatch}>
            <button className="tmod-x" type="button" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
            <ModalBody state={state} solo={solo} history={history} pageData={pageData} phone={phone} />
          </ModalDispatch.Provider>
        )}
      </div>
    </dialog>
  );
});

function ModalBody({ state, solo, history, pageData, phone }: {
  state: ModalState;
  solo: boolean;
  history: UseQueryResult<History>;
  pageData: LeagueSeason | null;
  phone: boolean;
}) {
  const h = history.data;
  const err = history.isError ? history.error.message : null;
  if (solo) {
    return (
      <section className="tm-main">
        {h ? <Matchup history={h} f={null} year={state.year!} m={state.match!} />
          : <div className="tmod-msg">{err ? `Couldn't load the matchup: ${err}` : "Pulling the box score…"}</div>}
      </section>
    );
  }
  const f = h?.franchises.find((x) => x.id === state.team);
  if (!h || !f) {
    // Until the history arrives, show the team as it is on the page.
    const t = pageData?.overall.find((x) => x.id === state.team);
    return (
      <>
        <aside className="tm-rail">
          {t && <div className="tmod-head"><div className="lg"><TeamLogo team={t} /></div><div><div className="tmod-k">Franchise</div><div className="tmod-org">{t.name}</div></div></div>}
        </aside>
        <section className="tm-main"><div className="tmod-msg">{err ? `Couldn't load team history: ${err}` : "Pulling the record books…"}</div></section>
      </>
    );
  }
  const years = Object.keys(f.seasons).map(Number).sort((a, b) => b - a);
  // A season this franchise didn't play: its closest earlier one (or its latest).
  const year = f.seasons[state.year!] ? state.year! : years.find((y) => y <= state.year!) ?? years[0];
  return (
    <>
      <FranchiseRail f={f} year={year} years={years} />
      <section className="tm-main">
        {state.match
          ? <Matchup history={h} f={f} year={year} m={state.match} />
          : <SeasonPane history={h} f={f} year={year} week={state.week} phone={phone} />}
      </section>
    </>
  );
}
