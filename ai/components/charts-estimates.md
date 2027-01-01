# charts-estimates

Arquivo: `src/components/charts-estimates.tsx` · importe de `@g4ai/ds`.

Incerteza e mercado: ForecastChart (projeção com faixa), IntervalChart (margem de erro), TornadoChart (sensibilidade), CandlestickChart (velas), MarimekkoChart (tamanho × composição).

## Candle (type)

```ts
type Candle = { label: string; open: number; high: number; low: number; close: number; volume?: number }
```

## CandlestickChart

Velas: abertura, máxima, mínima e fechamento por período (ação, câmbio, commodity, preço de insumo).

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `data` * | `Candle[]` |  | Períodos em ordem, de 2 a ~120. |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `(n) => formatNumber(n, 2)` |  |
| `formatAxis` | `((n: number) => string) \| undefined` | `format` |  |
| `formatVolume` | `((n: number) => string) \| undefined` | `formatCompact` |  |
| `height` | `number \| undefined` | `300` |  |
| `volumeLabel` | `string \| undefined` | `"Volume"` |  |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-estimativas`):

```tsx
<CandlestickChart
  label="Cotação diária do insumo, outubro de 2026"
  data={[{ label: "01/10", open: 98, high: 100.4, low: 97.2, close: 99.3, volume: 1200 }, …]}
  format={(n) => formatCurrency(n)}
  formatAxis={(n) => formatCurrency(n, { cents: false })}
/>
```

## ForecastChart

Realizado em linha cheia e projeção tracejada, com uma ou duas faixas de incerteza que abrem com o tempo.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `data` * | `ForecastPoint[]` |  |  |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `bandLabels` | `string[] \| undefined` | `[]` | Nome de cada faixa, da mais larga para a mais estreita ("Faixa de 80 %"). |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` |  |
| `formatAxis` | `((n: number) => string) \| undefined` | `format` | Formato compacto do eixo e dos valores no fim da linha. |
| `height` | `number \| undefined` | `280` |  |
| `reference` | `ChartReference \| undefined` |  | Meta: linha horizontal dourada. |
| `valueLabel` | `string \| undefined` | `"Valor"` | Nome da medida no tooltip e na tabela. |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-estimativas`):

```tsx
<ForecastChart
  label="Receita mensal e projeção até março"
  valueLabel="Receita"
  bandLabels={["Faixa de 80 %", "Faixa de 50 %"]}
  data={[
    { label: "nov", value: 428000 },
    { label: "dez", value: 450000 },
    { label: "jan", value: 470000, bands: [[455000, 486000], [463000, 478000]] },
    { label: "fev", value: 490000, bands: [[462000, 520000], [477000, 504000]] },
  ]}
  format={brl}
  formatAxis={brlCompact}
  reference={{ value: 500000, label: "Meta" }}
/>
```

## ForecastPoint (type)

```ts
type ForecastPoint = { label: string; value: number; bands?: [low: number, high: number][]; projected?: boolean; }
```

## IntervalChart

Estimativa com margem de erro por item (teste A/B, pesquisa, efeito de uma ação).

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `rows` * | `IntervalRow[]` |  | Mínimo, estimativa e máximo de cada item. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` |  |
| `height` | `number \| undefined` |  |  |
| `intervalLabel` | `string \| undefined` | `"Intervalo"` | Nome da margem no tooltip ("Intervalo de 95 %"). |
| `reference` | `ChartReference \| undefined` |  | Ponto de comparação: zero ("Sem efeito"), a média ou o grupo de controle. |
| `valueLabel` | `string \| undefined` | `"Estimativa"` |  |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-estimativas`):

```tsx
<IntervalChart
  label="Efeito de cada ação na conversão"
  valueLabel="Efeito" intervalLabel="Intervalo de 95 %"
  rows={[{ label: "Lembrete", low: 0.018, value: 0.032, high: 0.046 }, { label: "Desconto", low: -0.006, value: 0.011, high: 0.028 }, …]}
  reference={{ value: 0, label: "Sem efeito" }}
  format={(n) => formatPercent(n)}
/>
```

## IntervalRow (type)

```ts
type IntervalRow = { label: string; low: number; value: number; high: number }
```

## MarimekkoChart

Marimekko: a largura da coluna é o tamanho do grupo, a altura é a parte de cada série.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `columns` * | `MarimekkoColumn[]` |  |  |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `series` * | `string[]` |  | Nomes das séries, de baixo para cima. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` |  |
| `height` | `number \| undefined` | `320` |  |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-estimativas`):

```tsx
<MarimekkoChart
  label="Clientes por região e canal"
  series={["Indicação", "Pago", "Orgânico"]}
  columns={[{ label: "Sudeste", values: [420, 260, 120] }, { label: "Sul", values: [90, 140, 70] }, { label: "Nordeste", values: [60, 50, 40] }]}
/>
```

## MarimekkoColumn (type)

```ts
type MarimekkoColumn = { label: string; values: number[] }
```

## TornadoChart

Análise de sensibilidade: quanto o resultado muda quando cada premissa varia, da que mais pesa para a que menos pesa.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `base` * | `ChartReference` |  | Resultado com as premissas de hoje: o eixo do tornado. |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `rows` * | `TornadoRow[]` |  |  |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` |  |
| `height` | `number \| undefined` |  |  |
| `highLabel` | `string \| undefined` | `"Premissa maior"` |  |
| `lowLabel` | `string \| undefined` | `"Premissa menor"` | Nome do cenário de baixa ("Premissa 10 % menor"). |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-estimativas`):

```tsx
<TornadoChart
  label="Lucro quando cada premissa varia 10 %"
  base={{ value: 100, label: "Lucro base" }}
  lowLabel="Premissa 10 % menor" highLabel="Premissa 10 % maior"
  rows={[{ label: "Preço", low: 62, high: 138 }, { label: "Custo fixo", low: 108, high: 92 }, …]}
  format={(n) => formatCurrency(n * 1000, { compact: true })}
/>
```

## TornadoRow (type)

```ts
type TornadoRow = { label: string; low: number; high: number; }
```
