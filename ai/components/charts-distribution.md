# charts-distribution

Arquivo: `src/components/charts-distribution.tsx` · importe de `@g4ai/ds`.

Distribuição a partir de valores brutos: DensityChart (curva), RidgelineChart (uma por período), ViolinPlot (forma por grupo), SwarmPlot (um ponto por item).

## DensityChart

Curva de distribuição: onde os resultados se concentram e qual a amplitude.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `groups` * | `DistributionGroup[]` |  |  |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` | Formato dos valores no eixo, no tooltip e na tabela. |
| `height` | `number \| undefined` | `260` |  |
| `reference` | `ChartReference \| undefined` |  | Meta ou caso em análise, como linha dourada tracejada. |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-distribuicao`):

```tsx
<DensityChart label="Dias até fechar por canal" groups={[{ label: "Indicação", values: […] }, { label: "Inbound", values: […] }, { label: "Outbound", values: […] }]} format={dias} />
```

## DistributionGroup (type)

Um grupo de valores brutos (um por item), sem resumo prévio.

```ts
type DistributionGroup = { label: string; values: number[] }
```

## RidgelineChart

Cristas: uma curva de distribuição por período ou grupo, empilhadas na mesma escala, para ver o centro andar e a forma abrir ou fechar.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `groups` * | `DistributionGroup[]` |  |  |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` | Formato dos valores no eixo, no tooltip e na tabela. |
| `height` | `number \| undefined` |  |  |
| `highlight` | `string \| undefined` |  | Nome do grupo em destaque; os outros ficam em cinza. |
| `reference` | `ChartReference \| undefined` |  | Meta ou caso em análise, como linha dourada tracejada. |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-distribuicao`):

```tsx
<RidgelineChart
  label="Ticket por mês, julho a dezembro"
  groups={[{ label: "jul", values: […] }, { label: "ago", values: […] }, …]}
  format={(n) => formatCurrency(n, { compact: true })}
  highlight="dez"
/>
```

## SwarmPlot

Enxame: um ponto por item, no valor exato, sem sobrepor.

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `groups` * | `DistributionGroup[]` |  |  |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` | Formato dos valores no eixo, no tooltip e na tabela. |
| `height` | `number \| undefined` |  |  |
| `highlight` | `string \| undefined` |  | Nome do grupo em destaque; os outros ficam em cinza. |
| `reference` | `ChartReference \| undefined` |  | Meta ou caso em análise, como linha dourada tracejada. |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-distribuicao`):

```tsx
<SwarmPlot label="Ticket por negócio e região" groups={[{ label: "Sul", values: [12, 14, 15, …, 64, 71] }, …]} format={(n) => formatCurrency(n * 1000, { compact: true })} reference={{ value: 30, label: "Meta" }} />
```

## ViolinPlot

Violino: a forma da distribuição de cada grupo, com a mediana (ponto) e a metade central (barra).

| Prop | Tipo | Padrão | Descrição |
| --- | --- | --- | --- |
| `groups` * | `DistributionGroup[]` |  |  |
| `label` * | `string` |  | Descrição do gráfico para leitor de tela. |
| `className` | `string \| undefined` |  |  |
| `format` | `((n: number) => string) \| undefined` | `num` | Formato dos valores no eixo, no tooltip e na tabela. |
| `height` | `number \| undefined` |  |  |
| `highlight` | `string \| undefined` |  | Nome do grupo em destaque; os outros ficam em cinza. |
| `reference` | `ChartReference \| undefined` |  | Meta ou caso em análise, como linha dourada tracejada. |

`*` obrigatória. Atributos HTML nativos repassados não são listados.

Exemplo (showcase `#/p/graficos-distribuicao`):

```tsx
<ViolinPlot label="Ticket por time" groups={[{ label: "Time Sul", values: […] }, …]} format={(n) => formatCurrency(n * 1000, { compact: true })} />
```
