"use client";

import { formatCompact, formatNumber } from "../lib/format";
import { chartColor, linePath, niceRange, useElementWidth } from "./charts";
import { ChartStage, clamp, clipText, halo, pathOf, textWidth, wrapText, type ChartSpot } from "./chart-stage";

/*
 * AnnotatedPlot: curvas contínuas com anotações, como a figura de um artigo
 * (oferta e demanda, retorno que satura, ponto ótimo). Os rótulos desviam das
 * curvas, dos pontos e uns dos outros.
 */

export type PlotTone = "ink" | "muted" | "ok" | "warn" | "bad";

export type PlotAxis = {
  /** Nome da medida, com a unidade. */
  label?: string;
  /** "log" para ordens de grandeza (1, 10, 100…). Exige valores acima de zero. */
  scale?: "linear" | "log";
  min?: number;
  max?: number;
  /** Marcas próprias, com nome quando o valor não importa ("Ponto ótimo"). */
  ticks?: { at: number; label?: string }[];
  format?: (n: number) => string;
};

export type PlotCurve = {
  key: string;
  /** Escrito ao lado da curva, sem legenda. */
  label: string;
  /** Função de x, amostrada no intervalo do eixo. */
  fn?: (x: number) => number;
  /** Ou pontos medidos, em ordem. */
  points?: [x: number, y: number][];
  /** Une os pontos com curva suave, sem inventar picos. */
  smooth?: boolean;
  from?: number;
  to?: number;
  /** Comparação, hipótese ou cenário. */
  dashed?: boolean;
  tone?: PlotTone;
};

export type PlotPoint = { x: number; y: number; label?: string; /** Liga o ponto aos dois eixos. */ guides?: boolean; tone?: PlotTone };
/** Linha de referência: informe `x` (vertical) ou `y` (horizontal). */
export type PlotRule = { x?: number; y?: number; label?: string; tone?: PlotTone };
/** Área sombreada: sob uma curva, entre duas curvas ou num polígono. */
export type PlotArea = { under?: string; between?: [string, string]; points?: [number, number][]; from?: number; to?: number; label?: string; tone?: PlotTone };
/** Texto no gráfico; `to` desenha uma seta até o ponto. */
export type PlotNote = { x: number; y: number; text: string; to?: [x: number, y: number]; tone?: PlotTone };

type Pt = [number, number];
type Anchor = "start" | "middle" | "end";
type Spot = { x: number; y: number; anchor: Anchor };
type Box = { x: number; y: number; w: number; h: number };

const SIZE = 12;
const LEADING = 14.5;
const SAMPLES = 160;

const toneColor: Record<PlotTone, string> = { ink: "var(--color-ink)", muted: "var(--color-muted)", ok: "var(--color-ok)", warn: "var(--color-amber)", bad: "var(--color-rose)" };
const toneText: Record<PlotTone, string> = { ink: "fill-ink", muted: "fill-muted", ok: "fill-ok", warn: "fill-amber", bad: "fill-rose" };

/** Número com as casas que a grandeza pede: 0,004 · 2,5 · 320 · 12 mil. */
function plain(n: number) {
  if (Math.abs(n) >= 10000) return formatCompact(n);
  const size = n ? Math.floor(Math.log10(Math.abs(n))) : 0;
  return formatNumber(n, clamp(2 - size, 0, 8));
}
const raised = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const power = (e: number) => `10${e < 0 ? "⁻" : ""}${Array.from(String(Math.abs(e)), (d) => raised[Number(d)]).join("")}`;

function scaleOf(axis: PlotAxis, values: number[], count: number) {
  const log = axis.scale === "log";
  const format = axis.format ?? plain;
  const all = [...values, ...(axis.ticks?.map((t) => t.at) ?? [])].filter((v) => Number.isFinite(v) && (!log || v > 0));
  const low = axis.min ?? (all.length ? Math.min(...all) : 0);
  const high = axis.max ?? (all.length ? Math.max(...all) : 1);
  const own = axis.ticks?.map((t) => ({ at: t.at, text: t.label ?? format(t.at) }));
  if (log) {
    const from = low > 0 ? low : high > 0 ? high / 1000 : 1;
    const to = high > from ? high : from * 10;
    const first = Math.ceil(Math.log10(from) - 1e-9);
    const last = Math.floor(Math.log10(to) + 1e-9);
    const decades = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
    const every = Math.max(1, Math.ceil(decades.length / (count + 2)));
    const ticks =
      decades.length >= 3
        ? decades.filter((_, i) => i % every === 0).map((e) => ({ at: 10 ** e, text: decades.length > 4 && !axis.format ? power(e) : format(10 ** e) }))
        : Array.from({ length: last - first + 3 }, (_, i) => first - 1 + i)
            .flatMap((e) => [1, 2, 5].map((d) => d * 10 ** e))
            .filter((v) => v >= from * (1 - 1e-9) && v <= to * (1 + 1e-9))
            .map((v) => ({ at: v, text: format(v) }));
    const span = Math.log10(to) - Math.log10(from);
    return { from, to, ticks: own ?? ticks, share: (v: number) => (Math.log10(v) - Math.log10(from)) / span };
  }
  const even = niceRange(low, high, count, 0);
  const from = axis.min ?? (own ? low : even.lo);
  const to = axis.max ?? (own ? high + (high - low) * 0.06 : even.hi);
  const span = to - from || 1;
  const inside = even.ticks.filter((t) => t >= from - span * 1e-9 && t <= to + span * 1e-9);
  return { from, to, ticks: own ?? inside.map((t) => ({ at: t, text: format(t) })), share: (v: number) => (v - from) / span };
}

/** Recorta a curva na janela do gráfico; cada trecho visível vira um caminho. */
function clipCurve(points: Pt[], top: number, floor: number) {
  const pieces: Pt[][] = [];
  let piece: Pt[] = [];
  const close = () => {
    if (piece.length > 1) pieces.push(piece);
    piece = [];
  };
  const inside = (p: Pt) => p[1] >= top - 0.01 && p[1] <= floor + 0.01;
  const edge = (p: Pt) => (p[1] < top ? top : floor);
  const cross = (a: Pt, b: Pt, limit: number): Pt => [a[0] + ((b[0] - a[0]) * (limit - a[1])) / (b[1] - a[1]), limit];
  points.forEach((p, i) => {
    if (!p.every(Number.isFinite)) return close();
    const before = i && points[i - 1].every(Number.isFinite) ? points[i - 1] : null;
    if (inside(p)) {
      if (before && !inside(before)) piece.push(cross(before, p, edge(before)));
      piece.push(p);
      return;
    }
    if (before && inside(before)) piece.push(cross(before, p, edge(p)));
    else if (before && edge(before) !== edge(p)) piece.push(cross(before, p, edge(before)), cross(before, p, edge(p)));
    close();
  });
  close();
  return pieces;
}

/** Escolhe, entre posições candidatas, a que menos cobre curvas, pontos e outros rótulos. */
function labelPlacer(frame: Box) {
  const taken: Box[] = [];
  const trail: Pt[] = [];
  return {
    hold: (box: Box) => void taken.push(box),
    follow(points: Pt[]) {
      points.forEach((p, i) => {
        const a = points[i - 1] ?? p;
        const n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 6));
        for (let k = 1; k <= n; k++) trail.push([a[0] + ((p[0] - a[0]) * k) / n, a[1] + ((p[1] - a[1]) * k) / n]);
      });
    },
    place(rows: string[], options: Spot[]): Spot {
      const w = Math.max(...rows.map((r) => textWidth(r, SIZE)));
      const h = SIZE * 1.1 + (rows.length - 1) * LEADING;
      let best = { spot: options[0], box: { x: 0, y: 0, w, h }, cost: Infinity };
      options.forEach((spot, i) => {
        const x = spot.anchor === "start" ? spot.x : spot.anchor === "end" ? spot.x - w : spot.x - w / 2;
        const box = { x, y: spot.y - SIZE * 0.85, w, h };
        const covered = taken.reduce((sum, t) => {
          const across = Math.min(box.x + w + 3, t.x + t.w) - Math.max(box.x - 3, t.x);
          const down = Math.min(box.y + h + 2, t.y + t.h) - Math.max(box.y - 2, t.y);
          return sum + (across > 0 && down > 0 ? across * down : 0);
        }, 0);
        const crossed = trail.filter(([px, py]) => px > box.x - 3 && px < box.x + w + 3 && py > box.y - 2 && py < box.y + h + 2).length;
        const outside = Math.max(0, frame.x - box.x) + Math.max(0, box.x + w - frame.x - frame.w) + Math.max(0, frame.y - box.y) + Math.max(0, box.y + h - frame.y - frame.h);
        const cost = covered * 0.5 + crossed * 9 + outside * 20 + i * 0.6;
        if (cost < best.cost) best = { spot, box, cost };
      });
      taken.push(best.box);
      return best.spot;
    },
  };
}

function around([x, y]: Pt, rows: number, reach = 9): Spot[] {
  const lift = (rows - 1) * LEADING;
  return [1, 2.4].flatMap((far): Spot[] => [
    { x: x + reach * far, y: y - reach * 0.7 * far - lift, anchor: "start" },
    { x: x - reach * far, y: y - reach * 0.7 * far - lift, anchor: "end" },
    { x: x + reach * far, y: y + reach * 0.7 * far + SIZE * 0.75, anchor: "start" },
    { x: x - reach * far, y: y + reach * 0.7 * far + SIZE * 0.75, anchor: "end" },
    { x: x + reach * far, y: y + 4 - lift / 2, anchor: "start" },
    { x: x - reach * far, y: y + 4 - lift / 2, anchor: "end" },
    { x, y: y - reach * 1.1 * far - lift, anchor: "middle" },
    { x, y: y + reach * far + SIZE, anchor: "middle" },
  ]);
}

/** Afasta rótulos empilhados na margem direita até nenhum se sobrepor. */
function spread(items: { y: number; h: number }[], top: number, floor: number) {
  const order = items.map((_, i) => i).sort((a, b) => items[a].y - items[b].y);
  const out = items.map((i) => i.y);
  for (let round = 0; round < 60; round++)
    order.forEach((i, k) => {
      const next = order[k + 1];
      if (next !== undefined) {
        const missing = (items[i].h + items[next].h) / 2 + 2 - (out[next] - out[i]);
        if (missing > 0) {
          out[i] -= missing / 2;
          out[next] += missing / 2;
        }
      }
      out[i] = clamp(out[i], top + 4, floor - items[i].h / 2);
    });
  return out;
}

function arrowPath(from: Pt, to: Pt) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const long = Math.hypot(dx, dy);
  if (long < 14) return null;
  const end: Pt = [to[0] - (dx / long) * 7, to[1] - (dy / long) * 7];
  const bend = Math.min(20, long * 0.18) * Math.sign(dx || 1);
  const mid: Pt = [(from[0] + end[0]) / 2 - (dy / long) * bend, (from[1] + end[1]) / 2 - Math.abs(dx / long) * Math.abs(bend)];
  const angle = Math.atan2(end[1] - mid[1], end[0] - mid[0]);
  const wing = (turn: number): Pt => [end[0] - 7 * Math.cos(angle + turn), end[1] - 7 * Math.sin(angle + turn)];
  return { line: `M${from}Q${mid} ${end}`, head: pathOf([end, wing(0.45), wing(-0.45)], true) };
}

function Lines({ rows, spot, className }: { rows: string[]; spot: Spot; className: string }) {
  return (
    <text textAnchor={spot.anchor} className={`${className} text-[12px]`} {...halo}>
      {rows.map((r, i) => (
        <tspan key={i} x={spot.x} y={spot.y + i * LEADING}>
          {r}
        </tspan>
      ))}
    </text>
  );
}

/**
 * Curvas anotadas: explica uma relação, não só mostra dados. Oferta e demanda,
 * investimento que satura, ponto ótimo, capacidade. Aceita função (`fn`) ou
 * pontos, escala log, áreas, linhas de referência, pontos nomeados e notas com
 * seta. Curva ilustrativa (não medida) deve dizer isso no título do card.
 * Painéis lado a lado: um AnnotatedPlot por coluna da grade.
 */
export function AnnotatedPlot({
  x: xAxis = {},
  y: yAxis = {},
  curves,
  points = [],
  rules = [],
  areas = [],
  notes = [],
  label,
  height = 300,
  className,
}: {
  x?: PlotAxis;
  y?: PlotAxis;
  /** Até 6 curvas. */
  curves: PlotCurve[];
  points?: PlotPoint[];
  /** Linhas de referência tracejadas. */
  rules?: PlotRule[];
  areas?: PlotArea[];
  notes?: PlotNote[];
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const marked = [...points.map((p) => p.x), ...rules.flatMap((r) => r.x ?? []), ...areas.flatMap((a) => a.points?.map((p) => p[0]) ?? []), ...notes.map((n) => n.x)];
  const across = scaleOf(xAxis, [...curves.flatMap((c) => [...(c.points?.map((p) => p[0]) ?? []), ...(c.fn ? [c.from ?? [], c.to ?? []].flat() : [])]), ...marked], width && width < 420 ? 4 : 6);
  const log = xAxis.scale === "log";
  const traced = curves.map((c): Pt[] => {
    if (!c.fn) return c.points ?? [];
    const from = c.from ?? across.from;
    const to = c.to ?? across.to;
    const fn = c.fn;
    return Array.from({ length: SAMPLES + 1 }, (_, i): Pt => {
      const v = log && from > 0 ? from * (to / from) ** (i / SAMPLES) : from + ((to - from) * i) / SAMPLES;
      return [v, fn(v)];
    });
  });
  const visible = (p: Pt) => across.share(p[0]) >= -0.001 && across.share(p[0]) <= 1.001;
  const up = scaleOf(
    yAxis,
    [...traced.flatMap((c) => c.filter(visible).map((p) => p[1])), ...points.map((p) => p.y), ...rules.flatMap((r) => r.y ?? []), ...areas.flatMap((a) => a.points?.map((p) => p[1]) ?? []), ...notes.map((n) => n.y)],
    4,
  );

  const top = yAxis.label ? 24 : 8;
  const floor = height - (xAxis.label ? 42 : 24);
  const left = Math.max(8, ...up.ticks.map((t) => textWidth(t.text, 11))) + 12;
  // Nome na margem para a curva que chega à direita; dentro do gráfico para a que termina antes.
  const reaching = traced.map((c) => {
    const ends = c.filter((p) => Number.isFinite(p[1]) && visible(p) && up.share(p[1]) >= -0.001 && up.share(p[1]) <= 1.001);
    return ends.length > 0 && Math.max(...ends.map((p) => across.share(p[0]))) > 0.86;
  });
  const tags = curves.map((c) => wrapText(c.label, Math.min(150, width * 0.27)));
  const beside = tags.filter((_, i) => reaching[i]).flat();
  const lastTick = across.ticks[across.ticks.length - 1];
  const margin = Math.max(8, lastTick ? textWidth(lastTick.text, 11) / 2 : 0, ...beside.map((r) => textWidth(r, SIZE) + 14));
  const right = Math.max(left + 1, width - margin);
  const x = (v: number) => left + across.share(v) * (right - left);
  const y = (v: number) => floor - up.share(v) * (floor - top);
  const at = (p: Pt): Pt => [x(p[0]), y(p[1])];
  const color = (i: number) => (curves[i]?.tone ? toneColor[curves[i].tone as PlotTone] : chartColor(Math.max(0, i)));
  const indexOf = (key?: string) => curves.findIndex((c) => c.key === key);
  const innerW = right - left;

  const placer = labelPlacer({ x: left + 2, y: top - 4, w: width - left - 2, h: floor - top + 2 });
  const drawn = traced.map((c) => clipCurve(c.filter(visible).map(at), top, floor));
  drawn.forEach((pieces) => pieces.forEach((p) => placer.follow(p)));
  rules.forEach((r) => {
    if (r.x != null) placer.follow([[x(r.x), top], [x(r.x), floor]]);
    if (r.y != null) placer.follow([[left, y(r.y)], [right, y(r.y)]]);
  });

  const washes = areas.flatMap((a) => {
    const index = indexOf(a.under ?? a.between?.[0]);
    const cut = (i: number) => (traced[i] ?? []).filter((p) => Number.isFinite(p[1]) && visible(p) && p[0] >= (a.from ?? -Infinity) && p[0] <= (a.to ?? Infinity));
    const held = (pts: Pt[]) => pts.map((p): Pt => [clamp(x(p[0]), left, right), clamp(y(p[1]), top, floor)]);
    let outline: Pt[] = [];
    if (a.points) outline = held(a.points);
    else if (a.between) outline = held([...cut(index), ...cut(indexOf(a.between[1])).reverse()]);
    else {
      const line = held(cut(index));
      if (line.length) outline = [[line[0][0], floor], ...line, [line[line.length - 1][0], floor]];
    }
    if (outline.length < 3) return [];
    const xs = outline.map((p) => p[0]);
    const ys = outline.map((p) => p[1]);
    const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
    const middle = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
    const center: Pt = a.points ? [mean(xs), mean(ys)] : [middle(xs), middle(ys)];
    return [{ area: a, d: pathOf(outline, true), center, span: Math.max(...xs) - Math.min(...xs), fill: a.tone ? toneColor[a.tone] : index < 0 ? chartColor(1) : color(index) }];
  });

  const noteRows = notes.map((n) => wrapText(n.text, Math.min(170, innerW * 0.42), 3));
  const placedNotes = notes.map((n, i) => {
    const rows = noteRows[i];
    const half = Math.max(...rows.map((r) => textWidth(r, SIZE))) / 2;
    const deep = (rows.length - 1) * LEADING;
    const cx = clamp(x(n.x), left + 4 + half, Math.max(left + 4 + half, width - half));
    const cy = clamp(y(n.y), top + 10, Math.max(top + 10, floor - deep - 6));
    placer.hold({ x: cx - half, y: cy - SIZE, w: half * 2, h: deep + SIZE * 1.3 });
    const target = n.to ? at(n.to) : null;
    const sides: Pt[] = [
      [cx, cy - SIZE - 2],
      [cx, cy + deep + 7],
      [cx - half - 5, cy + deep / 2 - 4],
      [cx + half + 5, cy + deep / 2 - 4],
    ];
    const start = target && sides.reduce((best, s) => (Math.hypot(s[0] - target[0], s[1] - target[1]) < Math.hypot(best[0] - target[0], best[1] - target[1]) ? s : best));
    return { note: n, rows, spot: { x: cx, y: cy, anchor: "middle" as const }, arrow: target && start ? arrowPath(start, target) : null };
  });
  points.forEach((p) => placer.hold({ x: x(p.x) - 6, y: y(p.y) - 6, w: 12, h: 12 }));

  const endings = drawn.map((pieces) => pieces[pieces.length - 1]?.slice(-1)[0]);
  const marginal = curves.map((_, i) => i).filter((i) => reaching[i] && endings[i]);
  const heights = spread(marginal.map((i) => ({ y: endings[i][1], h: tags[i].length * LEADING })), top, floor + 4);
  const names = curves.flatMap((_, i) => {
    if (!endings[i]) return [];
    const k = marginal.indexOf(i);
    if (k < 0) return [{ i, spot: placer.place(tags[i], around(endings[i], tags[i].length, 7)) }];
    return [{ i, spot: { x: right + 8, y: heights[k] - ((tags[i].length - 1) * LEADING) / 2 + 4, anchor: "start" as const } }];
  });
  const pointNames = points.map((p) => {
    if (!p.label) return null;
    const rows = wrapText(p.label, Math.min(160, innerW * 0.4));
    return { rows, spot: placer.place(rows, around(at([p.x, p.y]), rows.length)) };
  });
  const ruleNames = rules.map((r) => {
    if (!r.label) return null;
    const rows = wrapText(r.label, innerW * (r.x != null ? 0.45 : 0.6));
    const lift = (rows.length - 1) * LEADING;
    const options: Spot[] =
      r.x != null
        ? [top + 10, floor - 8 - lift, (top + floor) / 2].flatMap((h): Spot[] => [
            { x: x(r.x as number) + 6, y: h, anchor: "start" },
            { x: x(r.x as number) - 6, y: h, anchor: "end" },
          ])
        : [-6 - lift, 15].flatMap((shift): Spot[] => [
            { x: right - 2, y: y(r.y ?? 0) + shift, anchor: "end" },
            { x: left + 8, y: y(r.y ?? 0) + shift, anchor: "start" },
            { x: (left + right) / 2, y: y(r.y ?? 0) + shift, anchor: "middle" },
          ]);
    return { rows, spot: placer.place(rows, options) };
  });
  const areaNames = washes.map((w) => {
    if (!w.area.label) return null;
    const longest = Math.max(...w.area.label.split(" ").map((word) => textWidth(word, SIZE)));
    const rows = wrapText(w.area.label, Math.min(160, innerW * 0.4, Math.max(longest + 1, w.span - 12)), 3);
    const near = [0, 20, -20, 40, -40].flatMap((dy) => [0, -36, 36].map((dx): Spot => ({ x: w.center[0] + dx, y: w.center[1] + dy + 4, anchor: "middle" })));
    return { rows, spot: placer.place(rows, near) };
  });

  const fx = xAxis.format ?? plain;
  const fy = yAxis.format ?? plain;
  const rowsAt = (p: Pt) => [
    { label: xAxis.label ?? "x", value: fx(p[0]) },
    { label: yAxis.label ?? "y", value: fy(p[1]) },
  ];
  const within = (p: Pt) => p[0] >= left - 1 && p[0] <= right + 1 && p[1] >= top - 1 && p[1] <= floor + 1;
  const spots: ChartSpot[] = [
    ...points.map((p): ChartSpot => ({ x: x(p.x), y: y(p.y), reach: "near", title: p.label ?? "Ponto", rows: rowsAt([p.x, p.y]) })),
    ...traced.flatMap((c, i) => {
      const step = Math.max(1, Math.floor(c.length / 32));
      return c.flatMap((p, k): ChartSpot[] => {
        const [a, b] = at(p);
        return (k % step && k !== c.length - 1) || !Number.isFinite(b) || !within([a, b]) ? [] : [{ x: a, y: b, reach: "near", title: curves[i].label, rows: rowsAt(p) }];
      });
    }),
  ];

  let edge = -Infinity;
  const gap = Math.max(0, ...across.ticks.map((t) => textWidth(t.text, 11))) + 10;
  const xTicks = across.ticks.map((t) => {
    const px = x(t.at);
    const shown = px - edge >= (xAxis.ticks ? textWidth(t.text, 11) + 6 : gap);
    if (shown) edge = px;
    return { ...t, px, shown };
  });
  // Poucos números por curva na tabela: começo, meio e fim contam a forma.
  const table = {
    columns: ["Item", xAxis.label ?? "x", yAxis.label ?? "y"],
    rows: [
      ...points.map((p) => [p.label ?? "Ponto", fx(p.x), fy(p.y)]),
      ...traced.flatMap((c, i) => {
        const seen = c.filter((p) => Number.isFinite(p[1]) && visible(p));
        const list = curves[i].fn ? [0, 0.25, 0.5, 0.75, 1].map((q) => seen[Math.round(q * (seen.length - 1))]).filter(Boolean) : seen;
        return list.map((p) => [curves[i].label, fx(p[0]), fy(p[1])]);
      }),
    ],
  };

  return (
    <ChartStage stageRef={ref} width={width} height={height} label={label} spots={spots} table={table} className={className}>
      <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
        {washes.map((w, i) => (
          <path key={i} d={w.d} fill={w.fill} fillOpacity={0.12} />
        ))}
        {/* Eixos desenhados: aqui o gráfico explica uma relação entre duas medidas contínuas. */}
        <path d={`M${left},${top - 4}V${floor}H${right}`} fill="none" stroke="var(--color-line-strong)" />
        {up.ticks.map((t) => (
          <g key={t.at}>
            <line x1={left - 4} x2={left} y1={y(t.at)} y2={y(t.at)} stroke="var(--color-line-strong)" />
            <text x={left - 8} y={y(t.at)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
              {t.text}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <g key={t.at}>
            <line x1={t.px} x2={t.px} y1={floor} y2={floor + 4} stroke="var(--color-line-strong)" />
            {t.shown && (
              <text x={t.px} y={floor + 17} textAnchor="middle" className="fill-muted text-[11px] tabular-nums">
                {t.text}
              </text>
            )}
          </g>
        ))}
        {yAxis.label && (
          <text x={0} y={11} className="fill-muted text-[11px] font-medium">
            {clipText(yAxis.label, width, 11)}
          </text>
        )}
        {xAxis.label && (
          <text x={(left + right) / 2} y={height - 4} textAnchor="middle" className="fill-muted text-[11px] font-medium">
            {clipText(xAxis.label, width, 11)}
          </text>
        )}
        {rules.map((r, i) => (
          <path key={i} d={r.x != null ? `M${x(r.x)},${top}V${floor}` : `M${left},${y(r.y ?? 0)}H${right}`} stroke={r.tone ? toneColor[r.tone] : "var(--color-accent)"} strokeWidth={1.5} strokeDasharray="4 4" />
        ))}
        {points.map((p, i) => (p.guides ? <path key={i} d={`M${left},${y(p.y)}H${x(p.x)}V${floor}`} fill="none" stroke="var(--color-muted)" strokeDasharray="2 3" /> : null))}
        {drawn.map((pieces, i) =>
          pieces.map((p, k) => <path key={`${curves[i].key}-${k}`} d={linePath(p, !!curves[i].smooth && !curves[i].fn)} fill="none" stroke={color(i)} strokeWidth={2} strokeLinejoin="round" strokeLinecap={curves[i].dashed ? "butt" : "round"} strokeDasharray={curves[i].dashed ? "6 4" : undefined} />),
        )}
        {placedNotes.map(({ arrow, note }, i) =>
          arrow ? (
            <g key={i}>
              <path d={arrow.line} fill="none" stroke={toneColor[note.tone ?? "muted"]} strokeWidth={1.25} />
              <path d={arrow.head} fill={toneColor[note.tone ?? "muted"]} />
            </g>
          ) : null,
        )}
        {points.map((p, i) => (
          <circle key={i} cx={x(p.x)} cy={y(p.y)} r={5} fill={toneColor[p.tone ?? "ink"]} stroke="var(--color-surface)" strokeWidth={2} />
        ))}
        {names.map(({ i, spot }) => (
          <Lines key={curves[i].key} rows={tags[i]} spot={spot} className={`${curves[i].tone ? toneText[curves[i].tone as PlotTone] : "fill-ink"} font-semibold`} />
        ))}
        {pointNames.map((n, i) => n && <Lines key={i} rows={n.rows} spot={n.spot} className="fill-ink font-medium" />)}
        {ruleNames.map((n, i) => n && <Lines key={i} rows={n.rows} spot={n.spot} className={rules[i].tone ? toneText[rules[i].tone as PlotTone] : "fill-accent-deep"} />)}
        {areaNames.map((n, i) => n && <Lines key={i} rows={n.rows} spot={n.spot} className={washes[i].area.tone ? toneText[washes[i].area.tone as PlotTone] : "fill-ink-soft"} />)}
        {placedNotes.map(({ rows, spot, note }, i) => (
          <Lines key={i} rows={rows} spot={spot} className={note.tone ? toneText[note.tone] : "fill-ink-soft"} />
        ))}
      </svg>
    </ChartStage>
  );
}
