import React, { useState } from "react";

export function CirculationTrendChart({ trends = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!trends.length) {
    return <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No monthly circulation history yet.</div>;
  }

  const maxVal = Math.max(1, ...trends.map((t) => Math.max(t.issued_count || 0, t.returned_count || 0)));
  const width = 460;
  const height = 180;
  const padX = 36;
  const padY = 22;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;
  const groupW = chartW / trends.length;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", overflow: "visible" }}>
        {[0, 0.5, 1].map((f) => {
          const y = padY + chartH * (1 - f);
          return (
            <g key={f}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                {Math.round(maxVal * f)}
              </text>
            </g>
          );
        })}
        {trends.map((t, i) => {
          const cx = padX + i * groupW + groupW / 2;
          const bw = Math.min(20, groupW * 0.28);
          const hIss = ((t.issued_count || 0) / maxVal) * chartH;
          const hRet = ((t.returned_count || 0) / maxVal) * chartH;
          return (
            <g
              key={t.month}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <rect x={cx - bw - 2} y={padY + chartH - hIss} width={bw} height={Math.max(2, hIss)} rx="4" fill="#3b82f6" />
              <rect x={cx + 2} y={padY + chartH - hRet} width={bw} height={Math.max(2, hRet)} rx="4" fill="#10b981" />
              <text x={cx} y={height - 4} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                {t.month}
              </text>
              {hoverIdx === i && (
                <g>
                  <rect x={cx - 52} y={4} width="104" height="22" rx="6" fill="var(--sidebar-bg)" />
                  <text x={cx} y={18} textAnchor="middle" fontSize="10" fill="#fff" fontWeight="600">
                    Iss: {t.issued_count} • Ret: {t.returned_count}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#3b82f6", marginRight: 5 }} />Issued</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#10b981", marginRight: 5 }} />Returned</span>
      </div>
    </div>
  );
}

export function FineDonutChart({ fines = {} }) {
  const collected = Number(fines.total_collected || 0);
  const outstanding = Number(fines.total_outstanding || 0);
  const waived = Number(fines.total_waived || 0);
  const total = Math.max(1, collected + outstanding + waived);

  const r = 46;
  const c = 2 * Math.PI * r;
  const seg1 = (collected / total) * c;
  const seg2 = (outstanding / total) * c;
  const seg3 = (waived / total) * c;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
      <svg width="120" height="120" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-alt)" strokeWidth="14" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#16a34a" strokeWidth="14" strokeDasharray={`${seg1} ${c}`} transform="rotate(-90 60 60)" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#ef4444" strokeWidth="14" strokeDasharray={`${seg2} ${c}`} strokeDashoffset={-seg1} transform="rotate(-90 60 60)" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#94a3b8" strokeWidth="14" strokeDasharray={`${seg3} ${c}`} strokeDashoffset={-(seg1 + seg2)} transform="rotate(-90 60 60)" />
        <text x="60" y="57" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">₹{Math.round(collected + outstanding)}</text>
        <text x="60" y="72" textAnchor="middle" fontSize="10" fill="var(--text-muted)">Fines</text>
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>
        <div><span className="dot" style={{ background: "#16a34a" }} /> Collected: <strong>₹{collected.toFixed(0)}</strong></div>
        <div><span className="dot" style={{ background: "#ef4444" }} /> Outstanding: <strong>₹{outstanding.toFixed(0)}</strong></div>
        <div><span className="dot" style={{ background: "#94a3b8" }} /> Waived: <strong>₹{waived.toFixed(0)}</strong></div>
      </div>
    </div>
  );
}
