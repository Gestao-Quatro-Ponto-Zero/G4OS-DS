"use client";

import { formatCompact, formatDelta, formatNumber, formatPercent } from "../lib/format";
import { useReadableFills } from "../lib/readable";
import { ChartLegend, chartColor, niceRange, useElementWidth } from "./charts";
import { ChartStage, ReferenceMark, ValueAxis, clamp, clipText, halo, pathOf, textWidth, type ChartReference, type ChartSpot } from "./chart-stage";

/*
 * Estimativa, incerteza e mercado:
 *   · ForecastChart: realizado e projeção com faixa de incerteza
 *   · IntervalChart: estimativa com margem de erro por item
 *   · TornadoChart: quais premissas mais mexem no resultado
 *   · CandlestickChart: abertura, máxima, mínima e fechamento por período
 *   · MarimekkoChart: tamanho (largura) e composição (altura) ao mesmo tempo
 */

const num = (n: number) => formatNumber(n, Math.abs(n) < 10 ? 1 : 0);

/** Marcas do eixo X em ordem, sem encostar, sempre com a última. */
function PeriodNames({ labels, x, y, left, right }: { labels: string[]; x: (i: number) => number; y: number; left: number; right: number }) {
  const widest = Math.max(0, ...labels.map((l) => textWidth(l, 11))) + 12;
  const slot = labels.length > 1 ? x(1) - x(0) : widest;
  const every = Math.max(1, Math.ceil(widest / (slot || 1)));
  return (
    <g>
      {labels.map((l, i) => {
        if ((labels.length - 1 - i) % every) return null;
        const half = textWidth(l, 11) / 2;
        return (
          <text key={i} x={clamp(x(i), left + half, Math.max(left + half, right - half))} y={y} textAnchor="middle" className="fill-muted text-[11px]">
            {l}
          </text>
        );
      })}
    </g>
  );
}

function ValueRows({ ticks, y, left, right, format }: { ticks: number[]; y: (v: number) => number; left: number; right: number; format: (n: number) => string }) {
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke="var(--color-chart-grid)" />
          <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
            {format(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* ForecastChart                                                       */
/* ------------------------------------------------------------------ */

export type ForecastPoint = {
  /** Período, em ordem. */
  label: string;
  /** Realizado ou, no trecho projetado, o valor central da projeção. */
  value: number;
  /** Faixas [mínimo, máximo] na ordem de `bandLabels`. Sua presença marca o período como projetado. */
  bands?: [low: number, high: number][];
  /** Período projetado sem faixa. */
  projected?: boolean;
};

/**
 * Realizado em linha cheia e projeção tracejada, com uma ou duas faixas de
 * incerteza que abrem com o tempo. Receita, caixa, demanda. Diga na descrição do
 * card como a projeção foi feita.
 */
export function ForecastChart({
  data,
  valueLabel = "Valor",
  bandLabels = [],
  reference,
  format = num,
  formatAxis = format,
  label,
  height = 280,
  className,
}: {
  data: ForecastPoint[];
  /** Nome da medida no tooltip e na tabela. */
  valueLabel?: string;
  /** Nome de cada faixa, da mais larga para a mais estreita ("Faixa de 80 %"). */
  bandLabels?: string[];
  /** Meta: linha horizontal dourada. */
  reference?: ChartReference;
  format?: (n: number) => string;
  /** Formato compacto do eixo e dos valores no fim da linha. */
  formatAxis?: (n: number) => string;
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  if (!data.length) return null;
  const last = data.length - 1;
  const first = data.findIndex((d) => d.projected || d.bands?.length);
  // A projeção nasce do último realizado: a faixa abre a partir dele.
  const start = first < 0 ? last : Math.max(0, first - 1);
  const all = [...data.flatMap((d) => [d.value, ...(d.bands ?? []).flat()]), ...(reference ? [reference.value] : [])];
  const scale = niceRange(Math.min(...all), Math.max(...all), 4, 0.04);
  const wide = data[last].bands?.[0];
  const ends = [
    { value: data[last].value, strong: true },
    ...(wide ? [{ value: wide[1], strong: false }, { value: wide[0], strong: false }] : []),
  ];
  const top = first < 0 ? 10 : 24;
  const floor = height - 26;
  const left = Math.max(...scale.ticks.map((t) => textWidth(formatAxis(t), 11))) + 12;
  const right = Math.max(left, width - Math.max(...ends.map((e) => textWidth(formatAxis(e.value)))) - 14);
  const x = (i: number) => (last ? left + 8 + (i / last) * (right - left - 8) : (left + right) / 2);
  const y = (v: number) => floor - ((v - scale.lo) / (scale.hi - scale.lo || 1)) * (floor - top);
  const line = data.map((d, i): [number, number] => [x(i), y(d.value)]);
  const count = Math.max(0, ...data.map((d) => d.bands?.length ?? 0));
  const bands = Array.from({ length: count }, (_, k) => {
    const inside = data.map((d, i) => ({ i, band: d.bands?.[k] })).filter((d): d is { i: number; band: [number, number] } => d.i > start && !!d.band);
    return pathOf([line[start], ...inside.map((d): [number, number] => [x(d.i), y(d.band[1])]), ...inside.reverse().map((d): [number, number] => [x(d.i), y(d.band[0])])], true);
  });
  const bandName = (k: number) => bandLabels[k] ?? (count > 1 ? `Faixa ${k + 1}` : "Faixa");
  const spots: ChartSpot[] = data.map((d, i) => ({
    x: x(i),
    y: y(d.value),
    reach: "x",
    title: i > start ? `${d.label} · projeção` : d.label,
    rows: [{ label: valueLabel, value: format(d.value) }, ...(d.bands ?? []).map((b, k) => ({ label: bandName(k), value: `${format(b[0])} a ${format(b[1])}` }))],
  }));
  const caption = x(start) + 64 > right ? "end" : "start";
  return (
    <ChartStage
      stageRef={ref}
      width={width}
      height={height}
      label={label}
      spots={spots}
      table={{
        columns: ["Período", "Tipo", valueLabel, ...Array.from({ length: count }, (_, k) => bandName(k))],
        rows: data.map((d, i) => [d.label, i > start ? "Projeção" : "Realizado", format(d.value), ...Array.from({ length: count }, (_, k) => (d.bands?.[k] ? `${format(d.bands[k][0])} a ${format(d.bands[k][1])}` : "—"))]),
      }}
      className={className}
    >
      <svg width={width} height={height} className="absolute inset-0" aria-hidden>
        <ValueRows ticks={scale.ticks} y={y} left={left} right={right} format={formatAxis} />
        <PeriodNames labels={data.map((d) => d.label)} x={x} y={floor + 19} left={left} right={width} />
        {bands.map((d, k) => (
          <path key={k} d={d} fill={chartColor(0)} fillOpacity={0.1 + k * 0.06} />
        ))}
        {first >= 0 && (
          <>
            <line x1={x(start)} x2={x(start)} y1={top - 8} y2={floor} stroke="var(--color-line-strong)" strokeDasharray="3 3" />
            <text x={x(start) + (caption === "end" ? -6 : 6)} y={11} textAnchor={caption} className="fill-muted text-[12px]">
              Projeção
            </text>
          </>
        )}
        {reference && (
          <>
            <line x1={left} x2={right} y1={y(reference.value)} y2={y(reference.value)} stroke="var(--color-accent)" strokeWidth={1.5} strokeDasharray="4 4" />
            <text x={left + 4} y={y(reference.value) - 6} className="fill-accent-deep text-[12px] font-medium tabular-nums" {...halo}>
              {`${reference.label} ${formatAxis(reference.value)}`}
            </text>
          </>
        )}
        <path d={pathOf(line.slice(0, start + 1))} fill="none" stroke={chartColor(0)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <path d={pathOf(line.slice(start))} fill="none" stroke={chartColor(0)} strokeWidth={2} strokeLinejoin="round" strokeDasharray="5 4" />
        {[...new Set([start, last])].map((i) => (
          <circle key={i} cx={line[i][0]} cy={line[i][1]} r={4} fill={chartColor(0)} stroke="var(--color-surface)" strokeWidth={2} />
        ))}
        {ends.map((e, i) =>
          i && Math.abs(y(e.value) - y(data[last].value)) < 15 ? null : (
            <text key={i} x={x(last) + 9} y={y(e.value)} dy="0.32em" className={e.strong ? "fill-ink text-[12px] font-semibold tabular-nums" : "fill-muted text-[12px] tabular-nums"}>
              {formatAxis(e.value)}
            </text>
          ),
        )}
      </svg>
    </ChartStage>
  );
}

/* ------------------------------------------------------------------ */
/* IntervalChart                                                       */
/* ------------------------------------------------------------------ */

export type IntervalRow = { label: string; low: number; value: number; high: number };

/**
 * Estimativa com margem de erro por item (teste A/B, pesquisa, efeito de uma
 * ação). Quando a faixa cruza a referência, a linha fica em cinza e o tooltip diz
 * que o efeito não está claro: a diferença pode ser acaso.
 */
export function IntervalChart({
  rows,
  reference,
  valueLabel = "Estimativa",
  intervalLabel = "Intervalo",
  format = num,
  label,
  height,
  className,
}: {
  /** Mínimo, estimativa e máximo de cada item. */
  rows: IntervalRow[];
  /** Ponto de comparação: zero ("Sem efeito"), a média ou o grupo de controle. */
  reference?: ChartReference;
  valueLabel?: string;
  /** Nome da margem no tooltip ("Intervalo de 95 %"). */
  intervalLabel?: string;
  format?: (n: number) => string;
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  if (!rows.length) return null;
  const top = reference ? 22 : 4;
  const h = height ?? top + 24 + rows.length * 38;
  const floor = h - 24;
  const all = [...rows.flatMap((r) => [r.low, r.high]), ...(reference ? [reference.value] : [])];
  const scale = niceRange(Math.min(...all), Math.max(...all), 4, 0);
  const side = Math.min(Math.max(...rows.map((r) => textWidth(r.label, 12.5))) + 14, width * 0.34);
  const room = Math.max(...rows.map((r) => textWidth(format(r.value), 12.5))) + 14;
  const from = side + 6;
  const to = Math.max(from, width - room - 8);
  const x = (v: number) => from + ((v - scale.lo) / (scale.hi - scale.lo || 1)) * (to - from);
  const row = (floor - top) / rows.length;
  const unclear = (r: IntervalRow) => !!reference && r.low <= reference.value && r.high >= reference.value;
  const spots: ChartSpot[] = rows.map((r, i) => ({
    x: x(r.value),
    y: top + row * (i + 0.5),
    reach: "y",
    title: r.label,
    rows: [
      { label: valueLabel, value: format(r.value) },
      { label: intervalLabel, value: `${format(r.low)} a ${format(r.high)}` },
      ...(reference ? [{ label: "Leitura", value: unclear(r) ? "Efeito não está claro" : r.value > reference.value ? "Acima da referência" : "Abaixo da referência" }] : []),
    ],
  }));
  return (
    <ChartStage
      stageRef={ref}
      width={width}
      height={h}
      label={label}
      spots={spots}
      table={{
        columns: ["Item", "Mínimo", valueLabel, "Máximo", ...(reference ? [reference.label] : [])],
        rows: rows.map((r) => [r.label, format(r.low), format(r.value), format(r.high), ...(reference ? [unclear(r) ? "A faixa cruza" : "A faixa não cruza"] : [])]),
      }}
      className={className}
    >
      <svg width={width} height={h} className="absolute inset-0" aria-hidden>
        <ValueAxis ticks={scale.ticks} at={x} top={top} floor={floor} left={side} right={width} format={format} />
        {reference && <ReferenceMark reference={reference} x={x(reference.value)} top={0} floor={floor} right={width} format={format} />}
        {rows.map((r, i) => {
          const y = top + row * (i + 0.5);
          const color = unclear(r) ? "var(--color-muted)" : chartColor(0);
          const cap = Math.min(5, row * 0.22);
          return (
            <g key={r.label}>
              <text x={0} y={y} dy="0.32em" className="fill-ink-soft text-[12.5px]">
                {clipText(r.label, side - 10, 12.5)}
              </text>
              <path d={`M${x(r.low)},${y}H${x(r.high)}M${x(r.low)},${y - cap}V${y + cap}M${x(r.high)},${y - cap}V${y + cap}`} stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
              <circle cx={x(r.value)} cy={y} r={5} fill={unclear(r) ? "var(--color-surface)" : color} stroke={color} strokeWidth={2} />
              <text x={width} y={y} dy="0.32em" textAnchor="end" className={unclear(r) ? "fill-muted text-[12.5px] tabular-nums" : "fill-ink text-[12.5px] font-semibold tabular-nums"}>
                {format(r.value)}
              </text>
            </g>
          );
        })}
      </svg>
    </ChartStage>
  );
}

/* ------------------------------------------------------------------ */
/* TornadoChart                                                        */
/* ------------------------------------------------------------------ */

export type TornadoRow = {
  /** Premissa que varia (preço, volume, câmbio). */
  label: string;
  /** Resultado quando a premissa cai. */
  low: number;
  /** Resultado quando a premissa sobe. */
  high: number;
};

/**
 * Análise de sensibilidade: quanto o resultado muda quando cada premissa varia,
 * da que mais pesa para a que menos pesa. Varie todas na mesma proporção
 * (±10 %), ou a comparação engana.
 */
export function TornadoChart({
  rows,
  base,
  lowLabel = "Premissa menor",
  highLabel = "Premissa maior",
  format = num,
  label,
  height,
  className,
}: {
  rows: TornadoRow[];
  /** Resultado com as premissas de hoje: o eixo do tornado. */
  base: ChartReference;
  /** Nome do cenário de baixa ("Premissa 10 % menor"). */
  lowLabel?: string;
  highLabel?: string;
  format?: (n: number) => string;
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  if (!rows.length) return null;
  const span = (r: TornadoRow) => Math.max(r.low, r.high, base.value) - Math.min(r.low, r.high, base.value);
  const order = [...rows].sort((a, b) => span(b) - span(a));
  const top = 24;
  const h = height ?? top + 4 + rows.length * 38;
  const row = (h - top - 4) / rows.length;
  const bar = Math.min(28, row * 0.68);
  const values = [base.value, ...rows.flatMap((r) => [r.low, r.high])];
  const least = Math.min(...values);
  const most = Math.max(...values);
  const side = Math.min(Math.max(...rows.map((r) => textWidth(r.label, 12.5))) + 12, width * 0.3);
  const room = Math.max(...values.map((v) => textWidth(format(v)))) + 10;
  const from = side + room;
  const to = Math.max(from, width - room);
  const x = (v: number) => from + ((v - least) / (most - least || 1)) * (to - from);
  const x0 = x(base.value);
  const baseText = `${base.label} ${format(base.value)}`;
  const baseHalf = textWidth(baseText) / 2;
  const spots: ChartSpot[] = order.map((r, i) => ({
    x: x0,
    y: top + row * (i + 0.5),
    reach: "y",
    title: r.label,
    rows: [
      { label: lowLabel, value: format(r.low), color: chartColor(0) },
      { label: highLabel, value: format(r.high), color: chartColor(1) },
      { label: "Amplitude", value: format(span(r)), color: "transparent" },
    ],
  }));
  return (
    <ChartStage
      stageRef={ref}
      width={width}
      height={h}
      label={`${label}. ${baseText}`}
      spots={spots}
      legend={<ChartLegend items={[{ label: lowLabel, color: chartColor(0) }, { label: highLabel, color: chartColor(1) }]} />}
      table={{ columns: ["Premissa", lowLabel, highLabel, "Amplitude"], rows: order.map((r) => [r.label, format(r.low), format(r.high), format(span(r))]) }}
      className={className}
    >
      <svg width={width} height={h} className="absolute inset-0" aria-hidden>
        {order.map((r, i) => {
          const y = top + row * (i + 0.5);
          const ends = [
            { value: r.low, color: chartColor(0) },
            { value: r.high, color: chartColor(1) },
          ].sort((a, b) => Math.abs(b.value - base.value) - Math.abs(a.value - base.value));
          const sides = ends.map((e) => Math.sign(e.value - base.value));
          return (
            <g key={r.label}>
              <text x={0} y={y} dy="0.32em" className="fill-ink-soft text-[12.5px]">
                {clipText(r.label, side - 8, 12.5)}
              </text>
              {ends.map((e, k) =>
                sides[k] ? (
                  <g key={k}>
                    <rect x={Math.min(x0, x(e.value))} y={y - bar / 2} width={Math.abs(x(e.value) - x0)} height={bar} rx={3} fill={e.color} />
                    {!(k && sides[0] === sides[1]) && (
                      <text x={x(e.value) + sides[k] * 6} y={y} dy="0.32em" textAnchor={sides[k] < 0 ? "end" : "start"} className="fill-ink text-[12px] font-medium tabular-nums">
                        {format(e.value)}
                      </text>
                    )}
                  </g>
                ) : null,
              )}
            </g>
          );
        })}
        <line x1={x0} x2={x0} y1={top - 6} y2={h} stroke="var(--color-accent)" strokeWidth={2} />
        <text x={clamp(x0, baseHalf, Math.max(baseHalf, width - baseHalf))} y={11} textAnchor="middle" className="fill-accent-deep text-[12px] font-medium tabular-nums">
          {baseText}
        </text>
      </svg>
    </ChartStage>
  );
}

/* ------------------------------------------------------------------ */
/* CandlestickChart                                                    */
/* ------------------------------------------------------------------ */

export type Candle = { label: string; open: number; high: number; low: number; close: number; volume?: number };

/**
 * Velas: abertura, máxima, mínima e fechamento por período (ação, câmbio,
 * commodity, preço de insumo). Corpo vazado = fechou acima da abertura; cheio =
 * abaixo, então a leitura não depende da cor. `volume` ganha uma faixa embaixo.
 */
export function CandlestickChart({
  data,
  format = (n) => formatNumber(n, 2),
  formatAxis = format,
  formatVolume = formatCompact,
  volumeLabel = "Volume",
  label,
  height = 300,
  className,
}: {
  /** Períodos em ordem, de 2 a ~120. */
  data: Candle[];
  format?: (n: number) => string;
  formatAxis?: (n: number) => string;
  formatVolume?: (n: number) => string;
  volumeLabel?: string;
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  if (!data.length) return null;
  const hasVolume = data.some((d) => d.volume != null);
  const most = Math.max(1e-9, ...data.map((d) => d.volume ?? 0));
  const floor = height - 24;
  const strip = hasVolume ? Math.min(56, height * 0.17) : 0;
  const base = floor - (strip ? strip + 24 : 4);
  const scale = niceRange(Math.min(...data.map((d) => d.low)), Math.max(...data.map((d) => d.high)), 4, 0.02);
  const left = Math.max(...scale.ticks.map((t) => textWidth(formatAxis(t), 11))) + 12;
  const slot = Math.max(0, width - left) / data.length;
  const body = clamp(slot * 0.62, 1.5, 18);
  const x = (i: number) => left + slot * (i + 0.5);
  const y = (v: number) => base - ((v - scale.lo) / (scale.hi - scale.lo || 1)) * (base - 8);
  const change = (d: Candle) => (d.open ? formatDelta((d.close - d.open) / Math.abs(d.open)) : "—");
  const spots: ChartSpot[] = data.map((d, i) => ({
    x: x(i),
    y: y(Math.max(d.open, d.close)),
    reach: "x",
    title: d.label,
    rows: [
      { label: "Abertura", value: format(d.open) },
      { label: "Máxima", value: format(d.high) },
      { label: "Mínima", value: format(d.low) },
      { label: "Fechamento", value: format(d.close) },
      { label: "Variação", value: change(d) },
      ...(d.volume != null ? [{ label: volumeLabel, value: formatVolume(d.volume) }] : []),
    ],
  }));
  return (
    <ChartStage
      stageRef={ref}
      width={width}
      height={height}
      label={label}
      spots={spots}
      table={{
        columns: ["Período", "Abertura", "Máxima", "Mínima", "Fechamento", "Variação", ...(hasVolume ? [volumeLabel] : [])],
        rows: data.map((d) => [d.label, format(d.open), format(d.high), format(d.low), format(d.close), change(d), ...(hasVolume ? [d.volume == null ? "—" : formatVolume(d.volume)] : [])]),
      }}
      className={className}
    >
      <svg width={width} height={height} className="absolute inset-0" aria-hidden>
        <ValueRows ticks={scale.ticks} y={y} left={left} right={width} format={formatAxis} />
        <PeriodNames labels={data.map((d) => d.label)} x={x} y={floor + 17} left={left} right={width} />
        {hasVolume && (
          <text x={left} y={floor - strip - 5} className="fill-muted text-[11px] tabular-nums">
            {`${volumeLabel}, até ${formatVolume(most)}`}
          </text>
        )}
        {data.map((d, i) => {
          const up = d.close >= d.open;
          const color = up ? "var(--color-ok)" : "var(--color-rose)";
          const head = y(Math.max(d.open, d.close));
          const tall = Math.max(1.5, y(Math.min(d.open, d.close)) - head);
          const bar = ((d.volume ?? 0) / most) * strip;
          return (
            <g key={i}>
              <path d={`M${x(i)},${y(d.high)}V${head}M${x(i)},${head + tall}V${Math.max(head + tall, y(d.low))}`} stroke={color} strokeWidth={1.25} />
              <rect x={x(i) - body / 2} y={head} width={body} height={tall} rx={1} fill={up ? "var(--color-surface)" : color} stroke={color} strokeWidth={1.25} />
              {bar > 0 && <rect x={x(i) - body / 2} y={floor - bar} width={body} height={bar} rx={1} fill={color} fillOpacity={0.35} />}
            </g>
          );
        })}
      </svg>
    </ChartStage>
  );
}

/* ------------------------------------------------------------------ */
/* MarimekkoChart                                                      */
/* ------------------------------------------------------------------ */

export type MarimekkoColumn = { label: string; /** Um valor por série, na ordem de `series`. */ values: number[] };

/**
 * Marimekko: a largura da coluna é o tamanho do grupo, a altura é a parte de cada
 * série. Responde "onde está o volume e do que ele é feito?" de uma vez (mercado
 * por região × canal). De 2 a 8 colunas e até 6 séries, sem valores negativos.
 */
export function MarimekkoChart({
  columns,
  series,
  format = num,
  label,
  height = 320,
  className,
}: {
  columns: MarimekkoColumn[];
  /** Nomes das séries, de baixo para cima. */
  series: string[];
  format?: (n: number) => string;
  /** Descrição do gráfico para leitor de tela. */
  label: string;
  height?: number;
  className?: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  useReadableFills(ref, [width, columns, series]);
  const part = (v: number | undefined) => Math.max(0, v ?? 0);
  const shown = columns.map((c) => ({ label: c.label, values: series.map((_, k) => part(c.values[k])), total: series.reduce((s, _, k) => s + part(c.values[k]), 0) })).filter((c) => c.total > 0);
  const whole = shown.reduce((s, c) => s + c.total, 0);
  if (!whole) return null;
  const gap = 3;
  const top = 40;
  const usable = Math.max(0, width - gap * (shown.length - 1));
  const laid = shown.map((c, i) => {
    const before = shown.slice(0, i).reduce((s, p) => s + p.total, 0);
    return { ...c, x: (before / whole) * usable + gap * i, w: (c.total / whole) * usable };
  });
  const cells = laid.flatMap((c) =>
    c.values.flatMap((value, k) => {
      if (!value) return [];
      const below = c.values.slice(0, k).reduce((s, v) => s + v, 0) / c.total;
      const tall = (value / c.total) * (height - top);
      return [{ column: c, k, value, box: { x: c.x, y: height - below * (height - top) - tall, w: c.w, h: tall } }];
    }),
  );
  const spots: ChartSpot[] = cells.map(({ column, k, value, box }) => ({
    x: box.x + box.w / 2,
    y: box.y + box.h / 2,
    reach: "near",
    box,
    title: `${column.label} · ${series[k]}`,
    rows: [
      { label: "Valor", value: format(value) },
      { label: "Na coluna", value: formatPercent(value / column.total, 0) },
      { label: "No total", value: formatPercent(value / whole, 0) },
    ],
  }));
  return (
    <ChartStage
      stageRef={ref}
      width={width}
      height={height}
      label={label}
      spots={spots}
      legend={<ChartLegend items={series.map((s, k) => ({ label: s, color: chartColor(k) }))} />}
      table={{
        columns: ["Grupo", "Total", "Parte do todo", ...series],
        rows: shown.map((c) => [c.label, format(c.total), formatPercent(c.total / whole, 0), ...c.values.map((v) => `${format(v)} (${formatPercent(v / c.total, 0)})`)]),
      }}
      className={className}
    >
      <div aria-hidden className="absolute inset-0">
        {laid.map((c) => {
          const share = formatPercent(c.total / whole, 0);
          const full = `${format(c.total)} · ${share}`;
          return c.w < 28 ? null : (
            <div key={c.label} className="absolute top-0 flex flex-col overflow-hidden whitespace-nowrap" style={{ left: c.x, width: c.w }}>
              <span className="truncate text-[12px] font-medium leading-4 text-ink">{c.label}</span>
              <span className="text-[11.5px] leading-4 tabular-nums text-muted">{textWidth(full, 11.5) <= c.w ? full : share}</span>
            </div>
          );
        })}
        {cells.map(({ column, k, value, box }) => {
          const text = formatPercent(value / column.total, 0);
          return (
            <div
              key={`${column.label}-${k}`}
              data-fill=""
              className="absolute grid place-items-center overflow-hidden rounded-[3px] text-[12px] font-medium tabular-nums"
              style={{ left: box.x, top: box.y + 1, width: box.w, height: Math.max(0, box.h - 2), background: chartColor(k) }}
            >
              {textWidth(text) + 6 < box.w && box.h > 20 ? text : null}
            </div>
          );
        })}
      </div>
    </ChartStage>
  );
}
