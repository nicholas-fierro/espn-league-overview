import { pts1 } from "../../lib/format";
import type { Career } from "../../types/api";

/** A franchise's career in four tiles: titles, playoff trips, last places, all-time record. */
export function CareerTiles({ c, since }: { c: Career; since: number }) {
  const list = (ys: number[]) => (ys.length ? ys.join(", ") : "None yet");
  return (
    <div className="tmod-career">
      <div className="gold"><div className="v">{c.titles.length}</div><div className="l">Titles</div><div className="y">{list(c.titles)}</div></div>
      <div><div className="v">{c.playoffs.length}</div><div className="l">Playoff trips</div><div className="y">of {c.completed} finished seasons</div></div>
      <div className="poo"><div className="v">{c.lastPlaces.length}</div><div className="l">Last places</div><div className="y">{list(c.lastPlaces)}</div></div>
      <div><div className="v">{c.wins}-{c.losses}{c.ties ? "-" + c.ties : ""}</div><div className="l">All-time record</div><div className="y">{pts1(c.pointsFor)} pts since {since}</div></div>
    </div>
  );
}
