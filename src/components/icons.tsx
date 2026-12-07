// Inline SVGs used across the page.

export function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

export function Trophy() {
  return (
    <svg className="trophy" viewBox="0 0 92 120" aria-hidden="true">
      <defs>
        <linearGradient id="g1" x1="0" x2="1"><stop offset="0" stopColor="#8a6a1c" /><stop offset=".35" stopColor="#ffe9a3" /><stop offset=".6" stopColor="#f2c14e" /><stop offset="1" stopColor="#7a5a14" /></linearGradient>
        <linearGradient id="g2" x1="0" x2="1"><stop offset="0" stopColor="#3a2c0c" /><stop offset=".5" stopColor="#6b5420" /><stop offset="1" stopColor="#2a1f08" /></linearGradient>
      </defs>
      <path d="M22 8h48v26c0 16-10 28-24 30-14-2-24-14-24-30z" fill="url(#g1)" />
      <path d="M22 14H10c0 14 6 22 15 24M70 14h12c0 14-6 22-15 24" fill="none" stroke="url(#g1)" strokeWidth="5" strokeLinecap="round" />
      <path d="M40 64h12l-2 16h-8z" fill="url(#g1)" />
      <ellipse cx="46" cy="82" rx="14" ry="4" fill="url(#g1)" />
      <path d="M28 88h36l4 22H24z" fill="url(#g2)" />
      <rect x="20" y="108" width="52" height="8" rx="2" fill="url(#g1)" />
      <path d="M34 92h24" stroke="#f2c14e" strokeOpacity=".5" strokeWidth="2" />
      <path d="M30 14c0 14 4 24 10 30" stroke="#fff" strokeOpacity=".45" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Toilet() {
  return (
    <svg className="trophy toilet" viewBox="0 0 92 120" aria-hidden="true">
      <defs><linearGradient id="p1" x1="0" x2="1"><stop offset="0" stopColor="#9aa3a0" /><stop offset=".4" stopColor="#f4f6f2" /><stop offset="1" stopColor="#8b938f" /></linearGradient></defs>
      <rect x="50" y="6" width="34" height="44" rx="5" fill="url(#p1)" />
      <rect x="56" y="12" width="10" height="4" rx="2" fill="#7a827e" />
      <path d="M8 52h76v8c0 18-14 30-32 32v10H34V92C18 90 8 78 8 60z" fill="url(#p1)" />
      <ellipse cx="46" cy="54" rx="36" ry="7" fill="#d8ddd9" />
      <ellipse cx="46" cy="55" rx="27" ry="4" fill="#6b4a1e" />
      <rect x="26" y="102" width="40" height="10" rx="3" fill="url(#p1)" />
      <text x="46" y="48" fontSize="22" textAnchor="middle">💩</text>
    </svg>
  );
}

// Tab icons (stroke, currentColor).
const tabIcon = (d: string) => (
  <svg className="ti" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const BracketIcon = () => tabIcon("M3 4h6v5H3zM3 15h6v5H3zM9 6.5h3v11H9M12 12h3M15 9h6v6h-6z");
export const ListIcon = () => tabIcon("M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1");
export const CupIcon = () => tabIcon("M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8");
export const ShieldIcon = () => tabIcon("M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z");
