'use client';
import { byId } from '../lib/gear';
import { Rig, checkLink } from '../lib/rigs';

// Simple left-to-right wiring diagram: one box per device, one line per cable.
export default function Diagram({ rig, active }: { rig: Rig; active: number }) {
  const ids = Array.from(new Set(rig.links.flatMap((l) => [l.from[0], l.to[0]])));
  const depth: Record<string, number> = {};
  ids.forEach((id) => (depth[id] = 0));
  for (let pass = 0; pass < ids.length; pass++)
    rig.links.forEach((l) => { depth[l.to[0]] = Math.max(depth[l.to[0]], depth[l.from[0]] + 1); });
  const cols: string[][] = [];
  ids.forEach((id) => { (cols[depth[id]] = cols[depth[id]] || []).push(id); });

  const W = 170, H = 64, GX = 90, GY = 46, PAD = 16;
  const rows = Math.max(...cols.map((c) => c.length));
  const width = cols.length * W + (cols.length - 1) * GX + PAD * 2;
  const height = rows * H + (rows - 1) * GY + PAD * 2;
  const pos: Record<string, { x: number; y: number }> = {};
  cols.forEach((c, ci) => {
    const off = ((rows - c.length) * (H + GY)) / 2;
    c.forEach((id, ri) => (pos[id] = { x: PAD + ci * (W + GX), y: PAD + off + ri * (H + GY) }));
  });

  const wrap = (s: string) => {
    const words = s.split(' ');
    const lines: string[] = [''];
    words.forEach((w) => {
      if ((lines[lines.length - 1] + ' ' + w).trim().length > 21) lines.push(w);
      else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
    });
    return lines.slice(0, 2);
  };

  return (
    <div className="diagram-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Wiring diagram for ${rig.title}`}>
        {rig.links.map((l, n) => {
          const a = pos[l.from[0]], b = pos[l.to[0]];
          const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2;
          const mx = (x1 + x2) / 2;
          const warn = checkLink(l).some((c) => c.level === 'warn');
          const on = n === active;
          const color = warn ? '#E63946' : on ? '#FF7A00' : '#00AEEF';
          return (
            <g key={n}>
              <path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke={color} strokeWidth={on ? 5 : 3} opacity={active < 0 || on ? 1 : 0.45} />
              <circle cx={x1} cy={y1} r="5" fill={color} />
              <circle cx={x2} cy={y2} r="5" fill={color} />
              <rect x={mx - 13} y={(y1 + y2) / 2 - 13} width="26" height="26" rx="13" fill="#0f172a" stroke={color} strokeWidth="2" />
              <text x={mx} y={(y1 + y2) / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{n + 1}</text>
            </g>
          );
        })}
        {ids.map((id) => {
          const d = byId(id), p = pos[id];
          const stroke = d.hidden ? '#64748b' : d.conf === 'verified' ? '#22c55e' : d.conf === 'ai' ? '#00AEEF' : d.conf === 'likely' ? '#eab308' : '#E63946';
          const lines = wrap(d.name);
          return (
            <g key={id}>
              <rect x={p.x} y={p.y} width={W} height={H} rx="10" fill="#1E293B" stroke={stroke} strokeWidth="2" />
              {lines.map((t, k) => (
                <text key={k} x={p.x + W / 2} y={p.y + (lines.length === 1 ? 30 : 24) + k * 16} textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">{t}</text>
              ))}
              <text x={p.x + W / 2} y={p.y + H - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">{d.category}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
