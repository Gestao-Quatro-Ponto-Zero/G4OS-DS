# charts-plot

Arquivo: `src/components/charts-plot.tsx` · importe de `@g4ai/ds`.

AnnotatedPlot: curvas contínuas anotadas (função ou pontos, escala log, áreas, referências, notas com seta).

## AnnotatedPlot

Curvas anotadas: explica uma relação, não só mostra dados.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `curves` * | `PlotCurve[]` |  | Até 6 curvas. |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `areas` | `PlotArea[] \| undefined` | `[]` |  |
| `className` | `string \| undefined` |  |  |
| `height` | `number \| undefined` | `300` |  |
| `notes` | `PlotNote[] \| undefined` | `[]` |  |
| `points` | `PlotPoint[] \| undefined` | `[]` |  |
| `rules` | `PlotRule[] \| undefined` | `[]` | Linhas de referência tracejadas. |
| `x` | `PlotAxis \| undefined` | `{}` |  |
| `y` | `PlotAxis \| undefined` | `{}` |  |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-estimativas`):

```tsx
<AnnotatedPlot
  label="Oferta fixa e demanda por especialistas"
  x={{ label: "Quantidade", min: 0, max: 10, ticks: [{ at: 3, label: "N" }] }}
  y={{ label: "Salário", min: 0, max: 10, ticks: [{ at: 7, label: "w" }] }}
  curves={[{ key: "demanda", label: "Demanda", fn: (q) => 10 - q }]}
  rules={[{ x: 3, label: "Oferta fixa" }]}
  points={[{ x: 3, y: 7, label: "Equilíbrio", guides: true }]}
  areas={[{ label: "Renda de escassez", points: [[0, 2], [3, 2], [3, 7], [0, 7]] }]}
/>
```

## PlotArea (type)

Área sombreada: sob uma curva, entre duas curvas ou num polígono.

```ts
type PlotArea = { under?: string; between?: [string, string]; points?: [number, number][]; from?: number; to?: number; label?: string; tone?: PlotTone }
```

## PlotAxis (type)

```ts
type PlotAxis = { label?: string; scale?: "linear" | "log"; min?: number; max?: number; ticks?: { at: number; label?: string }[]; format?: (n: number) => string; }
```

## PlotCurve (type)

```ts
type PlotCurve = { key: string; label: string; fn?: (x: number) => number; points?: [x: number, y: number][]; smooth?: boolean; from?: number; to?: number; dashed?: boolean; tone?: PlotTone; }
```

## PlotNote (type)

Texto no gráfico; `to` desenha uma seta até o ponto.

```ts
type PlotNote = { x: number; y: number; text: string; to?: [x: number, y: number]; tone?: PlotTone }
```

## PlotPoint (type)

```ts
type PlotPoint = { x: number; y: number; label?: string; guides?: boolean; tone?: PlotTone }
```

## PlotRule (type)

Linha de referência: informe `x` (vertical) ou `y` (horizontal).

```ts
type PlotRule = { x?: number; y?: number; label?: string; tone?: PlotTone }
```

## PlotTone (type)

```ts
type PlotTone = "ink" | "muted" | "ok" | "warn" | "bad"
```
