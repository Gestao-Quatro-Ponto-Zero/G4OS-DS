"use client";

import { useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cn } from "../lib/cn";
import { ChartTooltipContent, type ChartTooltipItem } from "./charts";

/*
 * Palco interno dos gráficos de distribuição, de estimativa e de curvas: área de
 * desenho, ponto ativo por mouse, toque e setas, tooltip e tabela de leitor de
 * tela. Não é exportado pelo pacote.
 */

/** Linha de referência (meta, zero, caso em análise), em dourado tracejado. */
export type ChartReference = { value: number; label: string };

export type ChartSpot = {
  x: number;
  y: number;
  /** Como o ponteiro encontra o ponto: pela coluna, pela linha ou pela distância. */
  reach: "x" | "y" | "near";
  title: string;
  rows: ChartTooltipItem[];
  /** Área do ponto: ganha realce e recebe o ponteiro direto. */
  box?: { x: number; y: number; w: number; h: number };
};

/** Largura aproximada de um texto em Figtree. */
export const textWidth = (text: string, size = 12) => Array.from(text).length * size * 0.55;

/** Corta com reticências para caber em `room` px. */
export function clipText(text: string, room: number, size = 12) {
  const letters = Array.from(text);
  const max = Math.max(1, Math.floor(room / (size * 0.55)));
  return letters.length <= max ? text : `${letters.slice(0, Math.max(1, max - 1)).join("").trimEnd()}…`;
}

/** Quebra em até `limit` linhas; o que sobra é cortado na última. */
export function wrapText(text: string, room: number, limit = 2, size = 12) {
  const rows: string[] = [];
  for (const word of text.split(/[^\S\u00a0]+/)) {
    const last = rows[rows.length - 1];
    if (last !== undefined && textWidth(`${last} ${word}`, size) <= room) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  const kept = rows.length > limit ? [...rows.slice(0, limit - 1), rows.slice(limit - 1).join(" ")] : rows;
  return kept.map((r) => clipText(r, room, size));
}

export const pathOf = (points: readonly (readonly [number, number])[], close = false) =>
  points.length ? `M${points.map(([x, y]) => `${Math.round(x * 100) / 100},${Math.round(y * 100) / 100}`).join("L")}${close ? "Z" : ""}` : "";

/** Contorno na cor da superfície: o texto continua legível sobre linha e área. */
export const halo = { paintOrder: "stroke", stroke: "var(--color-surface)", strokeWidth: 3, strokeLinejoin: "round" } as const;

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Eixo horizontal de valores: grade vertical clara e marcas que nunca se encostam. */
export function ValueAxis({ ticks, at, top, floor, left, right, format, baseline = false }: { ticks: number[]; at: (v: number) => number; top: number; floor: number; left: number; right: number; format: (n: number) => string; baseline?: boolean }) {
  const gap = ticks.length > 1 ? Math.abs(at(ticks[1]) - at(ticks[0])) : 1;
  const every = Math.max(1, Math.ceil((Math.max(...ticks.map((t) => textWidth(format(t), 11))) + 12) / (gap || 1)));
  return (
    <g>
      {ticks.map((t, i) => {
        const half = textWidth(format(t), 11) / 2;
        return (
          <g key={t}>
            <line x1={at(t)} x2={at(t)} y1={top} y2={floor} stroke="var(--color-chart-grid)" />
            {i % every === 0 && (
              <text x={clamp(at(t), left + half, Math.max(left + half, right - half))} y={floor + 17} textAnchor="middle" className="fill-muted text-[11px] tabular-nums">
                {format(t)}
              </text>
            )}
          </g>
        );
      })}
      {baseline && <line x1={left} x2={right} y1={floor} y2={floor} stroke="var(--color-line-strong)" />}
    </g>
  );
}

/** Referência vertical com o rótulo no topo, do lado que tem espaço. */
export function ReferenceMark({ reference, x, top, floor, right, format }: { reference: ChartReference; x: number; top: number; floor: number; right: number; format: (n: number) => string }) {
  const text = clipText(`${reference.label} ${format(reference.value)}`, 200);
  const flip = x + textWidth(text) + 8 > right;
  return (
    <g>
      <line x1={x} x2={x} y1={top} y2={floor} stroke="var(--color-accent)" strokeWidth={1.5} strokeDasharray="4 4" />
      <text x={x + (flip ? -6 : 6)} y={top + 10} textAnchor={flip ? "end" : "start"} className="fill-accent-deep text-[12px] font-medium tabular-nums" {...halo}>
        {text}
      </text>
    </g>
  );
}

const distance = (s: ChartSpot, x: number, y: number) => {
  if (s.box) return x >= s.box.x && x <= s.box.x + s.box.w && y >= s.box.y && y <= s.box.y + s.box.h ? 0 : Infinity;
  if (s.reach === "x") return Math.abs(s.x - x);
  if (s.reach === "y") return Math.abs(s.y - y);
  const d = Math.hypot(s.x - x, s.y - y);
  return d <= 36 ? d : Infinity;
};

export function ChartStage({
  stageRef,
  width,
  height,
  label,
  spots,
  table,
  legend,
  className,
  children,
}: {
  stageRef: Ref<HTMLDivElement>;
  width: number;
  height: number;
  label: string;
  spots: ChartSpot[];
  table: { columns: string[]; rows: string[][] };
  legend?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const [byKey, setByKey] = useState(false);
  const spot = index == null ? null : (spots[index] ?? null);

  const pick = (clientX: number, clientY: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    let best: number | null = null;
    let least = Infinity;
    spots.forEach((s, i) => {
      const d = distance(s, clientX - r.left, clientY - r.top);
      if (d < least) {
        least = d;
        best = i;
      }
    });
    setByKey(false);
    setIndex(best);
  };
  const onKey = (e: KeyboardEvent) => {
    if (!spots.length) return;
    const last = spots.length - 1;
    const keys: Record<string, () => number | null> = {
      ArrowRight: () => (index == null ? 0 : Math.min(last, index + 1)),
      ArrowDown: () => (index == null ? 0 : Math.min(last, index + 1)),
      ArrowLeft: () => (index == null ? last : Math.max(0, index - 1)),
      ArrowUp: () => (index == null ? last : Math.max(0, index - 1)),
      Home: () => 0,
      End: () => last,
      Escape: () => null,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    setByKey(true);
    setIndex(keys[e.key]());
  };

  const narrow = width < 440;
  const before = spot ? spot.x < width / 2 : true;
  const tall = spot ? 44 + spot.rows.length * 20 : 0;
  const above = spot ? spot.y > tall + 8 : false;
  const place = spot
    ? {
        ...(before ? { left: narrow ? 0 : spot.x + 14 } : { right: narrow ? 0 : width - spot.x + 14 }),
        ...(narrow ? (above ? { bottom: height - spot.y + 14 } : { top: spot.y + 14 }) : { top: clamp(spot.y - tall / 2, 0, Math.max(0, height - tall)) }),
      }
    : undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      {legend}
      <div
        ref={stageRef}
        role="group"
        tabIndex={0}
        aria-label={`${label}. Use as setas para percorrer os valores.`}
        onKeyDown={onKey}
        onBlur={() => setIndex(null)}
        onPointerMove={(e) => pick(e.clientX, e.clientY, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.clientY, e.currentTarget)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setIndex(null);
        }}
        className="relative min-w-0 touch-pan-y outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-muted/50"
        style={{ height }}
      >
        {width > 0 && spot && (
          <svg width={width} height={height} className="absolute inset-0" aria-hidden>
            {spot.reach === "x" && <line x1={spot.x} x2={spot.x} y1={0} y2={height - 24} stroke="var(--color-line-strong)" />}
            {spot.box && spot.reach === "y" && <rect x={spot.box.x} y={spot.box.y} width={spot.box.w} height={spot.box.h} rx={6} fill="var(--color-soft)" />}
          </svg>
        )}
        {width > 0 && children}
        {width > 0 && spot && spot.reach === "near" && (
          <svg width={width} height={height} className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
            {spot.box ? (
              <rect x={spot.box.x} y={spot.box.y} width={spot.box.w} height={spot.box.h} rx={4} fill="none" stroke="var(--color-ink)" strokeWidth={2} />
            ) : (
              <circle cx={spot.x} cy={spot.y} r={6} fill="none" stroke="var(--color-ink)" strokeWidth={2} />
            )}
          </svg>
        )}
        {spot && (
          <div className="pointer-events-none absolute z-10 w-max max-w-full" style={place}>
            <ChartTooltipContent label={spot.title} items={spot.rows} hideIndicator={spot.rows.every((r) => !r.color)} />
          </div>
        )}
        <span className="sr-only" aria-live="polite">
          {byKey && spot ? `${spot.title}. ${spot.rows.map((r) => `${r.label}: ${String(r.value)}`).join("; ")}` : ""}
        </span>
      </div>
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              {table.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, k) => (k ? <td key={k}>{cell}</td> : <th key={k} scope="row">{cell}</th>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
