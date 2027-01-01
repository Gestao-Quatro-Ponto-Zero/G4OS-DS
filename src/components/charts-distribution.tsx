"use client";

import { useMemo } from "react";
import { formatNumber, formatPercent } from "../lib/format";
import { densitiesOf, densityAt, packGroups, quantileOf, type DensityPoint } from "../lib/chart-stats";
import { chartColor, niceRange, useElementWidth } from "./charts";
import { ChartStage, ReferenceMark, ValueAxis, clamp, clipText, halo, pathOf, textWidth, type ChartReference, type ChartSpot } from "./chart-stage";

/*
 * Distribuição: a forma dos resultados, não só a média. Todos recebem os valores
 * brutos de cada grupo (`groups`), como o BoxPlot.
 *   · DensityChart: uma curva (ou até 3) com mediana e a faixa de 8 em cada 10
 *   · RidgelineChart: uma curva por período, para ver a forma mudar
 *   · ViolinPlot: forma + mediana + metade central, para comparar grupos
 *   · SwarmPlot: um ponto por item, sem resumir
 */

/** Um grupo de valores brutos (um por item), sem resumo prévio. */
export type DistributionGroup = { label: string; values: number[] };

const num = (n: number) => formatNumber(n, Math.abs(n) < 10 ? 1 : 0);

const tableOf = (groups: { label: string; sorted: number[] }[], format: (n: number) => string) => ({
  columns: ["Grupo", "Itens", "Menor", "1º quartil", "Mediana", "3º quartil", "Maior"],
  rows: groups.map((g) => [g.label, formatNumber(g.sorted.length), ...[0, 0.25, 0.5, 0.75, 1].map((q) => format(quantileOf(g.sorted, q)))]),
});

const summaryOf = (sorted: number[], format: (n: number) => string) => [
  { label: "Mediana", value: format(quantileOf(sorted, 0.5)) },
  { label: "Metade central", value: `${format(quantileOf(sorted, 0.25))} a ${format(quantileOf(sorted, 0.75))}` },
  { label: "Menor e maior", value: `${format(sorted[0])} a ${format(sorted[sorted.length - 1])}` },
  { label: "Itens", value: formatNumber(sorted.length) },
];

type SharedProps = {
  groups: DistributionGroup[];
  /** Formato dos valores no eixo, no tooltip e na tabela. */
  format?: (n: number) => string;
  /** Meta ou caso em análise, como linha dourada tracejada. */
  reference?: ChartReference;
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
};

/**
 * Curva de distribuição: onde os resultados se concentram e qual a amplitude.
 * Com um grupo, marca a mediana e a faixa com 8 em cada 10 casos; com 2 ou 3,
 * sobrepõe as curvas com o nome no topo de cada uma (mais que isso: RidgelineChart).
 * O tooltip responde "quantos ficam até aqui?". Prazo de fechamento, ticket, notas.
 */
export function DensityChart({ groups, format = num, reference, label, height = 260, className }: SharedProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const data = useMemo(() => densitiesOf(groups), [groups]);
  if (!data.groups.length) return null;
  const alone = data.groups.length === 1;
  const scale = niceRange(Math.min(data.from, reference?.value ?? Infinity), Math.max(data.to, reference?.value ?? -Infinity), 5, 0);
  const floor = height - 26;
  const top = (reference ? 18 : 0) + (alone ? 38 : 22);
  // Sobra à direita para a última marca caber centrada, sem encostar na vizinha.
  const inset = textWidth(format(scale.hi), 11) / 2;
  const x = (v: number) => ((v - scale.lo) / (scale.hi - scale.lo || 1)) * Math.max(0, width - inset);
  const y = (h: number) => floor - (h / (data.peak || 1)) * (floor - top);
  const at = ([a, h]: DensityPoint): [number, number] => [x(a), y(h)];
  const under = (curve: DensityPoint[]): [number, number][] => [[x(curve[0][0]), floor], ...curve.map(at), [x(curve[curve.length - 1][0]), floor]];

  const spots: ChartSpot[] = Array.from({ length: 49 }, (_, i) => {
    const v = scale.lo + ((scale.hi - scale.lo) * i) / 48;
    return {
      x: x(v),
      y: y(densityAt(data.groups[0].curve, v)[1]),
      reach: "x",
      title: `Até ${format(v)}`,
      rows: data.groups.map((g, k) => ({ label: g.label, value: formatPercent(g.sorted.filter((s) => s <= v).length / g.sorted.length, 0), color: alone ? undefined : chartColor(k) })),
    };
  });

  // Nome no topo de cada curva; se dois topos se encostam, o segundo sobe uma linha.
  const taken: { from: number; to: number; y: number }[] = [];
  const names = alone
    ? []
    : data.groups
        .map((g, k) => {
          const summit = g.curve.reduce((best, p) => (p[1] > best[1] ? p : best));
          const half = textWidth(g.label) / 2 + 7;
          return { k, label: g.label, half, x: clamp(x(summit[0]), half, Math.max(half, width - half)), y: y(summit[1]) - 9 };
        })
        .sort((a, b) => b.y - a.y)
        .map((n) => {
          let ny = n.y;
          for (const t of taken) if (n.x - n.half < t.to && n.x + n.half > t.from && Math.abs(ny - t.y) < 15) ny = t.y - 15;
          taken.push({ from: n.x - n.half, to: n.x + n.half, y: ny });
          return { ...n, y: Math.max(10, ny) };
        });

  const sorted = data.groups[0].sorted;
  const [low, middle, high] = [0.1, 0.5, 0.9].map((q) => quantileOf(sorted, q));
  const core: DensityPoint[] = [densityAt(data.groups[0].curve, low), ...data.groups[0].curve.filter((p) => p[0] > low && p[0] < high), densityAt(data.groups[0].curve, high)];
  const medianText = `Mediana ${format(middle)}`;
  const medianHalf = textWidth(medianText) / 2;
  // O rótulo da mediana sai de cima da linha de referência, para o lado em que ela não está.
  const wall = reference ? x(reference.value) : null;
  const crowded = wall != null && Math.abs(wall - x(middle)) < medianHalf + 6;
  const medianX = crowded ? (wall > x(middle) ? wall - medianHalf - 6 : wall + medianHalf + 6) : x(middle);

  return (
    <ChartStage stageRef={ref} width={width} height={height} label={label} spots={spots} table={tableOf(data.groups, format)} className={className}>
      <svg width={width} height={height} className="absolute inset-0" aria-hidden>
        <ValueAxis ticks={scale.ticks} at={x} top={top} floor={floor} left={0} right={width} format={format} baseline />
        {data.groups.map((g, k) => {
          const mid = at(densityAt(g.curve, quantileOf(g.sorted, 0.5)));
          return (
            <g key={g.label}>
              <path d={pathOf(under(g.curve), true)} fill={chartColor(k)} fillOpacity={alone ? 0.08 : 0.12} />
              {alone && <path d={pathOf(under(core), true)} fill={chartColor(0)} fillOpacity={0.14} />}
              <path d={pathOf(g.curve.map(at))} fill="none" stroke={chartColor(k)} strokeWidth={2} strokeLinejoin="round" />
              <line x1={mid[0]} x2={mid[0]} y1={mid[1]} y2={floor} stroke={chartColor(k)} strokeWidth={1.5} strokeDasharray="4 4" />
            </g>
          );
        })}
        {reference && <ReferenceMark reference={reference} x={x(reference.value)} top={alone ? 18 : 0} floor={floor} right={width} format={format} />}
        {alone && (
          <>
            <text x={0} y={11} className="fill-muted text-[12px] tabular-nums">
              {clipText(`8 em cada 10 entre ${format(low)} e ${format(high)}`, width)}
            </text>
            <text x={clamp(medianX, medianHalf, Math.max(medianHalf, width - medianHalf))} y={y(densityAt(data.groups[0].curve, middle)[1]) - 8} textAnchor="middle" className="fill-ink text-[12px] font-semibold tabular-nums" {...halo}>
              {medianText}
            </text>
          </>
        )}
        {names.map((n) => (
          <text key={n.label} x={n.x} y={n.y} textAnchor="middle" className="fill-ink text-[12px] font-medium" {...halo}>
            <tspan fill={chartColor(n.k)}>● </tspan>
            {n.label}
          </text>
        ))}
      </svg>
    </ChartStage>
  );
}

/** Coluna de nomes, escala e altura de linha, iguais nos três gráficos por grupo. */
function layoutRows(labels: string[], from: number, to: number, width: number, height: number, format: (n: number) => string, reference?: ChartReference) {
  const side = Math.min(Math.max(0, ...labels.map((l) => textWidth(l, 12.5))) + 14, width * 0.32);
  const scale = niceRange(Math.min(from, reference?.value ?? Infinity), Math.max(to, reference?.value ?? -Infinity), 5, 0);
  const top = reference ? 20 : 4;
  const floor = height - 24;
  const inner = Math.max(0, width - side - textWidth(format(scale.hi), 11) / 2);
  const x = (v: number) => side + ((v - scale.lo) / (scale.hi - scale.lo || 1)) * inner;
  return { side, inner, scale, top, floor, x, row: (floor - top) / Math.max(1, labels.length) };
}

function RowName({ text, y, side }: { text: string; y: number; side: number }) {
  return (
    <text x={0} y={y} className="fill-ink-soft text-[12.5px]">
      {clipText(text, side - 10, 12.5)}
    </text>
  );
}

type RowProps = SharedProps & {
  /** Nome do grupo em destaque; os outros ficam em cinza. */
  highlight?: string;
};

const paint = (label: string, highlight?: string) => (highlight && highlight !== label ? "var(--color-chart-6)" : "var(--color-chart-1)");

/**
 * Cristas: uma curva de distribuição por período ou grupo, empilhadas na mesma
 * escala, para ver o centro andar e a forma abrir ou fechar. Até 12 linhas.
 * O traço em cada curva é a mediana.
 */
export function RidgelineChart({ groups, format = num, reference, highlight, label, height, className }: RowProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const data = useMemo(() => densitiesOf(groups), [groups]);
  if (!data.groups.length) return null;
  const count = data.groups.length;
  const h = height ?? Math.max(180, 80 + count * 38);
  const { side, scale, top, floor, x, row } = layoutRows(data.groups.map((g) => g.label), data.from, data.to, width, h, format, reference);
  const tall = count > 1 ? Math.min(row * 1.9, (floor - top) / 1.5) : row;
  const step = (floor - top - tall) / Math.max(1, count - 1);
  const baseOf = (i: number) => top + tall + step * i;
  const spots: ChartSpot[] = data.groups.map((g, i) => ({ x: x(quantileOf(g.sorted, 0.5)), y: baseOf(i) - 10, reach: "y", title: g.label, rows: summaryOf(g.sorted, format) }));
  return (
    <ChartStage stageRef={ref} width={width} height={h} label={label} spots={spots} table={tableOf(data.groups, format)} className={className}>
      <svg width={width} height={h} className="absolute inset-0" aria-hidden>
        <ValueAxis ticks={scale.ticks} at={x} top={top} floor={floor} left={side} right={width} format={format} />
        {data.groups.map((g, i) => {
          const base = baseOf(i);
          const points = g.curve.map(([a, d]): [number, number] => [x(a), base - (d / data.peak) * tall * 0.94]);
          const closed = pathOf([[points[0][0], base], ...points, [points[points.length - 1][0], base]], true);
          const median = densityAt(g.curve, quantileOf(g.sorted, 0.5));
          const color = paint(g.label, highlight);
          return (
            <g key={g.label}>
              <path d={closed} fill="var(--color-surface)" fillOpacity={0.8} />
              <path d={closed} fill={color} fillOpacity={0.14} />
              <line x1={side} x2={width} y1={base} y2={base} stroke="var(--color-line)" />
              <path d={pathOf(points)} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" />
              <line x1={x(median[0])} x2={x(median[0])} y1={base} y2={base - (median[1] / data.peak) * tall * 0.94} stroke={color} strokeWidth={1.75} />
              <RowName text={g.label} y={base - 5} side={side} />
            </g>
          );
        })}
        {reference && <ReferenceMark reference={reference} x={x(reference.value)} top={0} floor={floor} right={width} format={format} />}
      </svg>
    </ChartStage>
  );
}

/**
 * Violino: a forma da distribuição de cada grupo, com a mediana (ponto) e a
 * metade central (barra). Mostra o que o BoxPlot esconde: dois picos, caudas.
 * Cada forma usa a própria largura máxima: compare a forma e a posição, não a área.
 */
export function ViolinPlot({ groups, format = num, reference, highlight, label, height, className }: RowProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const data = useMemo(() => densitiesOf(groups), [groups]);
  if (!data.groups.length) return null;
  const h = height ?? 44 + data.groups.length * 62;
  const { side, scale, top, floor, x, row } = layoutRows(data.groups.map((g) => g.label), data.from, data.to, width, h, format, reference);
  const half = Math.min(row * 0.43, 60);
  const spots: ChartSpot[] = data.groups.map((g, i) => ({
    x: x(quantileOf(g.sorted, 0.5)),
    y: top + row * (i + 0.5),
    reach: "y",
    title: g.label,
    rows: summaryOf(g.sorted, format),
  }));
  return (
    <ChartStage stageRef={ref} width={width} height={h} label={label} spots={spots} table={tableOf(data.groups, format)} className={className}>
      <svg width={width} height={h} className="absolute inset-0" aria-hidden>
        <ValueAxis ticks={scale.ticks} at={x} top={top} floor={floor} left={side} right={width} format={format} />
        {data.groups.map((g, i) => {
          const y = top + row * (i + 0.5);
          const edge = (sign: number) => g.curve.map(([a, d]): [number, number] => [x(a), y + (sign * d * half) / g.peak]);
          const [q1, q2, q3] = [0.25, 0.5, 0.75].map((q) => x(quantileOf(g.sorted, q)));
          const color = paint(g.label, highlight);
          return (
            <g key={g.label}>
              <path d={pathOf([...edge(-1), ...edge(1).reverse()], true)} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
              <rect x={q1} y={y - 3} width={Math.max(1, q3 - q1)} height={6} rx={3} fill={color} />
              <circle cx={q2} cy={y} r={4.5} fill="var(--color-surface)" stroke={color} strokeWidth={2} />
              <RowName text={g.label} y={y + 4} side={side} />
            </g>
          );
        })}
        {reference && <ReferenceMark reference={reference} x={x(reference.value)} top={0} floor={floor} right={width} format={format} />}
      </svg>
    </ChartStage>
  );
}

/**
 * Enxame: um ponto por item, no valor exato, sem sobrepor. Bom para grupos
 * pequenos e para ver quem puxa a média. Os pontos encolhem para caber; acima
 * de ~400 por grupo, prefira ViolinPlot. O traço é a mediana.
 */
export function SwarmPlot({ groups, format = num, reference, highlight, label, height, className }: RowProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const data = useMemo(() => groups.map((g) => ({ label: g.label, sorted: g.values.filter(Number.isFinite).sort((a, b) => a - b) })).filter((g) => g.sorted.length), [groups]);
  const h = height ?? 44 + data.length * 68;
  const ends = data.flatMap((g) => [g.sorted[0], g.sorted[g.sorted.length - 1]]);
  const { side, inner, scale, top, floor, x, row } = layoutRows(data.map((g) => g.label), ends.length ? Math.min(...ends) : 0, ends.length ? Math.max(...ends) : 1, width, h, format, reference);
  const pack = useMemo(
    () => packGroups(data.map((g) => g.sorted.map((v) => side + ((v - scale.lo) / (scale.hi - scale.lo || 1)) * inner)), Math.max(6, row / 2 - 4)),
    [data, side, scale.lo, scale.hi, inner, row],
  );
  if (!data.length) return null;
  const spots: ChartSpot[] = data.map((g, i) => ({ x: x(quantileOf(g.sorted, 0.5)), y: top + row * (i + 0.5), reach: "y", title: g.label, rows: summaryOf(g.sorted, format) }));
  return (
    <ChartStage stageRef={ref} width={width} height={h} label={label} spots={spots} table={tableOf(data, format)} className={className}>
      <svg width={width} height={h} className="absolute inset-0 overflow-visible" aria-hidden>
        <ValueAxis ticks={scale.ticks} at={x} top={top} floor={floor} left={side} right={width} format={format} />
        {data.map((g, i) => {
          const y = top + row * (i + 0.5);
          const median = x(quantileOf(g.sorted, 0.5));
          const color = paint(g.label, highlight);
          return (
            <g key={g.label}>
              {g.sorted.map((v, k) => (
                <circle key={k} cx={x(v)} cy={y + pack.offsets[i][k]} r={pack.radius * 0.9} fill={color} fillOpacity={0.55} />
              ))}
              <line x1={median} x2={median} y1={y - row * 0.38} y2={y + row * 0.38} stroke="var(--color-ink)" strokeWidth={2} />
              <RowName text={g.label} y={y + 4} side={side} />
            </g>
          );
        })}
        {reference && <ReferenceMark reference={reference} x={x(reference.value)} top={0} floor={floor} right={width} format={format} />}
      </svg>
    </ChartStage>
  );
}
