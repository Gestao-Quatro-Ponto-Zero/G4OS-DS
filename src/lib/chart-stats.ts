/*
 * Contas dos gráficos de distribuição (densidade, cristas, violino, enxame).
 * Interno: os componentes usam, o pacote não exporta.
 */

/** Quantil por interpolação linear de uma lista já ordenada. */
export function quantileOf(sorted: number[], share: number) {
  if (!sorted.length) return 0;
  const at = share * (sorted.length - 1);
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.ceil(at)] - sorted[low]) * (at - low);
}

/** Largura do núcleo (regra de Silverman): quanto cada valor espalha na curva. */
export function bandwidthOf(sorted: number[]) {
  const mean = sorted.reduce((s, v) => s + v, 0) / sorted.length;
  const deviation = Math.sqrt(sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, sorted.length - 1));
  const middle = (quantileOf(sorted, 0.75) - quantileOf(sorted, 0.25)) / 1.34;
  const scale = Math.min(deviation, middle || deviation);
  // Todos os valores iguais: um pico estreito em volta do valor, não uma divisão por zero.
  return 0.9 * scale * sorted.length ** -0.2 || Math.abs(mean) * 0.05 || 1;
}

export type DensityPoint = [x: number, y: number];
export type DensityGroup = { label: string; sorted: number[]; curve: DensityPoint[]; peak: number };

const STEPS = 120;
const REACH = 2.5;

/** Curva de densidade de cada grupo na mesma escala. Medida que não é negativa não ganha cauda negativa. */
export function densitiesOf(groups: { label: string; values: number[] }[]) {
  const ready = groups
    .map((g) => ({ label: g.label, sorted: g.values.filter(Number.isFinite).sort((a, b) => a - b) }))
    .filter((g) => g.sorted.length > 0)
    .map((g) => ({ ...g, width: bandwidthOf(g.sorted) }));
  const floor = Math.min(...ready.map((g) => g.sorted[0]));
  const curves = ready.map(({ label, sorted, width }): DensityGroup => {
    const start = sorted[0] - width * REACH;
    const from = floor >= 0 ? Math.max(0, start) : start;
    const to = sorted[sorted.length - 1] + width * REACH;
    const curve = Array.from({ length: STEPS + 1 }, (_, i): DensityPoint => {
      const x = from + ((to - from) * i) / STEPS;
      const sum = sorted.reduce((s, v) => s + Math.exp(-0.5 * ((x - v) / width) ** 2), 0);
      return [x, sum / (sorted.length * width * Math.sqrt(2 * Math.PI))];
    });
    return { label, sorted, curve, peak: Math.max(...curve.map((p) => p[1])) };
  });
  return {
    groups: curves,
    from: Math.min(...curves.map((g) => g.curve[0][0])),
    to: Math.max(...curves.map((g) => g.curve[STEPS][0])),
    peak: Math.max(...curves.map((g) => g.peak)),
  };
}

/** Altura da curva em `x`, interpolada. */
export function densityAt(curve: DensityPoint[], x: number): DensityPoint {
  const next = curve.findIndex((p) => p[0] >= x);
  if (next < 0) return [x, curve[curve.length - 1][1]];
  if (next === 0) return [x, curve[0][1]];
  const [x0, y0] = curve[next - 1];
  const [x1, y1] = curve[next];
  return [x, y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1)];
}

/**
 * Empilha pontos sem sobrepor: cada um fica no seu valor e desvia o mínimo para
 * o lado. Devolve `null` se a pilha passa de `limit`.
 */
export function packDots(places: number[], radius: number, limit: number) {
  const size = radius * 2;
  const order = places.map((_, i) => i).sort((a, b) => places[a] - places[b]);
  const offsets = places.map(() => 0);
  let recent: [number, number][] = [];
  for (const i of order) {
    const x = places[i];
    recent = recent.filter(([px]) => x - px < size);
    const options = [0, ...recent.flatMap(([px, py]) => {
      const reach = Math.sqrt(size ** 2 - (x - px) ** 2);
      return [py + reach, py - reach];
    })].sort((a, b) => Math.abs(a) - Math.abs(b));
    const y = options.find((o) => recent.every(([px, py]) => Math.hypot(x - px, o - py) >= size - 1e-6)) ?? 0;
    if (Math.abs(y) > limit) return null;
    offsets[i] = y;
    recent.push([x, y]);
  }
  return offsets;
}

const radii = [5.5, 5, 4, 3.2, 2.5, 2, 1.5];

/** Maior raio em que todos os grupos cabem em `limit`; se nenhum couber, comprime a pilha. */
export function packGroups(places: number[][], limit: number) {
  for (const radius of radii) {
    const packed = places.map((p) => packDots(p, radius, limit - radius));
    if (packed.every((p) => p !== null)) return { radius, offsets: packed as number[][] };
  }
  const radius = radii[radii.length - 1];
  const free = places.map((p) => packDots(p, radius, Infinity) ?? p.map(() => 0));
  const widest = free.flat().reduce((m, o) => Math.max(m, Math.abs(o)), 1);
  return { radius, offsets: free.map((p) => p.map((o) => (o * (limit - radius)) / widest)) };
}
