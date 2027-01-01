# Dados e gráficos

Gráficos do DS são SVG puro (`src/components/charts.tsx` e, para os complexos, `charts-advanced.tsx`), sem Recharts nem D3. Mesmo acabamento, mesmo tooltip, mesma formatação, acessíveis por teclado e leitor de tela.

## Paleta de séries

| Token | Hex | Papel |
| --- | --- | --- |
| `chart-1` | `#202124` | **a série principal**: o número que importa (receita deste período, "nós") |
| `chart-2` | `#184560` | comparação: período anterior, meta, benchmark |
| `chart-3` | `#b9915b` | destaque de marca, terceira categoria |
| `chart-4` | `#842e20` | quarta categoria |
| `chart-5` | `#5f7f6f` | quinta categoria |
| `chart-6` | `#a3a7b0` | "Outros", sem dado, referência |
| `chart-grid` | `#eef0f2` | linhas de grade (mais claras que `line`) |
| `chart-pos` / `chart-neg` | `#2f6ea8` / `#c2621d` | escala **divergente**: acima × abaixo de uma base (horizon, crescimento no mapa). Não é bom × ruim |

Em código: `chartColor(i)` devolve `var(--color-chart-N)`; em TS fora do CSS, `tokens.chart[i]`.

**Escalas de intensidade** (mapa de calor, coorte, mapa por UF, pivô) saem de `src/lib/scale.ts`: `sequentialColor(t, tone)` (uma cor, de claro a forte), `divergingColor(t)` (de `chart-neg` a `chart-pos` passando por neutro), `quantizeScale(domain, steps)` (degraus com limites legíveis) e `onScaleInk(t)` (cor do texto sobre a célula, legível nos dois temas). A legenda é o `ScaleLegend` (degraus ou contínua).

**Ordem fixa.** A mesma categoria tem a mesma cor em todos os gráficos da tela (se "Orgânico" é chart-3 no donut, é chart-3 na barra ao lado). Passe `color` explícito quando a ordem dos dados variar.

**Até 6 séries.** Acima disso, agrupe as menores em "Outros" (chart-6) ou troque de gráfico (BarList, tabela).

**Cores semânticas dentro de gráfico** só quando o dado é semântico: entradas × saídas de caixa (`ok`/`rose`), dentro × fora da meta. Não pinte uma série de verde porque "é bom".

## Qual gráfico usar

| Pergunta | Gráfico | Componente |
| --- | --- | --- |
| Quanto? (um número) | número grande + delta | `KpiCard`, `Metric`, `StatCell` |
| Como evoluiu no tempo, com volume? | área | `AreaChart` |
| Como evoluiu uma taxa/preço? | linha | `LineChart` |
| Tendência ao lado de um número? | sparkline | `Sparkline` (dentro do `KpiCard`) |
| Qual categoria é maior? (≤ 16) | barras | `BarChart` |
| Ranking com nomes longos | barras horizontais | `BarList` |
| Composição de um todo (2–6 partes) | donut | `DonutChart` |
| Composição hierárquica / muitas partes | treemap | `Treemap` |
| Onde as pessoas desistem? | funil | `FunnelChart` (`bars` estreito, `columns` largo) |
| Como um valor inicial vira o final? | cascata | `WaterfallChart` |
| De onde vem e para onde vai o fluxo? | sankey | `SankeyChart` |
| Relação entre duas medidas | dispersão / bolhas | `ScatterChart` |
| Perfil em vários critérios (scorecard) | radar | `RadarChart` |
| Quanto da meta / capacidade? | medidor, anel, barra de meta | `GaugeChart`, `ProgressRing`, `GoalMeter` |
| Quando acontece? (dia × intensidade) | calendário de calor | `CalendarHeatmap` |
| Matriz (coorte, dia × hora) | mapa de calor | `HeatmapMatrix` |
| Real × meta em uma linha | bullet | `BulletChart` |
| Como o saldo mudou e por quê? (MRR, caixa) | cascata com eixo quebrado e detalhe | `WaterfallChart` com `axisBreak` + `selected`/`onSelect` |
| Quanto de cada safra continua? | coorte em triângulo + curvas | `HeatmapMatrix` com `rowMeta`, `summaryRow`, `scale`, `legend` + `RetentionCurves` |
| Por onde as pessoas passam até converter? | sankey com etapas e rastro | `SankeyChart` com `columnLabels`, `nodeLabels="above"`, `selected` |
| Como duas medidas andaram juntas no tempo? (CAC × LTV) | dispersão conectada | `ConnectedScatter` |
| Muitas séries (8–20) contra a própria base | horizon | `HorizonChart` + `HorizonLegend` |
| Onde os resultados se concentram e qual a amplitude? | curva de densidade | `DensityChart` (1 a 3 grupos) |
| Como a distribuição mudou a cada período? | cristas | `RidgelineChart` |
| Os grupos têm a mesma forma? (dois picos, caudas) | violino | `ViolinPlot` (só quartis: `BoxPlot`) |
| Quais itens puxam a média? | enxame | `SwarmPlot` |
| Para onde vai e com que certeza? | projeção com faixa | `ForecastChart` |
| O efeito é claro ou pode ser acaso? | intervalo | `IntervalChart` |
| Que premissa mais mexe no resultado? | tornado | `TornadoChart` |
| Como o preço oscilou em cada período? | velas | `CandlestickChart` |
| Onde está o volume e do que ele é feito? | Marimekko | `MarimekkoChart` |
| Como explicar uma relação ou teoria? (oferta e demanda, saturação, ótimo) | curvas anotadas | `AnnotatedPlot` |
| Onde no Brasil? (por UF) | mapa coroplético + lista ordenada | `ChoroplethMap` + `RankedRegionList` |
| Onde no mundo? (por país, com filtro de continente) | mapa coroplético + lista ordenada | `ChoroplethMap` com `loadWorldCountries()` + `RankedRegionList` |
| Onde dentro de um estado? (por município) | mapa coroplético + lista ordenada | `ChoroplethMap` com `loadBrMunicipios(uf)` + `RankedRegionList` |
| Onde, em regiões que o negócio define? (regiões de venda, grandes regiões, blocos de países) | mapa coroplético + lista ordenada | `ChoroplethMap` com `mergeGeoRegions(regiões, grupos)` + `RankedRegionList` |
| Análise livre (linhas × colunas × medidas) | tabela dinâmica | `PivotBuilder` / `PivotTable` |

Peças compartilhadas em `charts-kit.tsx`: `ScaleLegend` (escala em degraus ou contínua, com hover que destaca a faixa), `ChartScrubber` (controle de tempo acessível, com tocar), `AxisBreak` e `useLinkedHighlight` (realce ligado entre gráfico e lista: hover/foco destaca, clique fixa, Esc solta).

Também em `charts-advanced.tsx`: `ComboChart` (barras + linha no mesmo eixo), `ProportionBar` (barra 100 % com legenda) e `GanttChart` (cronograma). Todos no showcase em **Gráficos**.

As formas de distribuição recebem os **valores brutos** (`groups={[{ label, values }]}`) e pedem pelo menos 20 por grupo; com menos, `SwarmPlot`. `AnnotatedPlot` é a exceção à regra 3: desenha os dois eixos, porque explica uma relação entre medidas contínuas. Curva não medida leva "Ilustrativo" na descrição do card.

## Regras

1. **Um gráfico responde uma pergunta.** O título do `ChartCard` é a pergunta ("De onde vêm os leads?"), a descrição dá período e unidade ("Últimos 90 dias · em R$").
2. **Eixo Y começa em zero** em barras e áreas. `niceDomain` já faz isso; não "dê zoom" para exagerar variação. Linhas de taxa podem não começar em zero, e a escala diz isso. **Exceção única: cascata de saldo** (`WaterfallChart` com `axisBreak`), em que o início e o fim são grandes e os movimentos pequenos (ponte de MRR, de caixa). O eixo começa perto do menor valor e as barras de total levam a **marca de quebra** desenhada; a tabela de leitor de tela mantém os valores reais.
3. **Grade horizontal clara, sem eixo vertical desenhado**, sem borda de plotagem, sem 3D, sem sombra, sem gradiente além do da área.
4. **Valor exato sempre alcançável**: tooltip no hover e nas setas do teclado; tabela `sr-only` para leitor de tela (feito pelo componente, passe `label`).
5. **Rotule direto quando der**; legenda só com 2+ séries. Legenda acima do gráfico, alinhada à esquerda.
6. **Formate eixos compactos** (`formatAxis={(n) => formatCurrency(n, { compact: true })}`) e tooltips completos (`format={(n) => formatCurrency(n)}`).
7. **Comparação é tracejada** (`dashed: true`) quando é meta ou período anterior; cheia quando é outra categoria real.
8. **Meta é linha de referência** (`reference={{ value, label: "Meta" }}`), em dourado tracejado.
9. **Funil destaca a maior perda** em âmbar: é onde agir. Mostre conversão da etapa e conversão acumulada.
10. **Sem dado ≠ zero.** Use `null` no dado para lacunas; o tooltip mostra "—".
11. **Nada anima na entrada**; só transições quando o dado muda.
12. **Período sempre explícito** e seletor de período (`SegmentedControl` com 2–4 opções) no `action` do `ChartCard`.

## Números

- Moeda: `formatCurrency(1234.5)` → `R$ 1.234,50`; compacto `R$ 1,2 mil`.
- Negativo: `formatNumber(-20)` → `−20`, `formatCurrency(-20000, { compact: true })` → `−R$ 20 mil` (sinal de menos tipográfico, não hífen). Campos numéricos aceitam os dois ao digitar.
- Porcentagem recebe **fração**: `formatPercent(0.123)` → `12,3 %`, com espaço inseparável antes do sinal (norma brasileira). Texto escrito à mão segue a mesma forma: "12 %", nunca "12%". Nada de `Math.round(x * 100) + "%"`.
- Variação: `formatDelta(0.125)` → `+12,5 %`. Em `KpiCard`, passe `delta={0.125}` e `goodWhen` (`"down"` para custo, churn, tempo de resposta, inadimplência).
- Sempre `tabular-nums` em colunas e totais.

### Datas, fuso e forma curta

- `formatDate(data, { time: true, timeZone: "America/Sao_Paulo" })` mostra o instante no fuso da pessoa ou do registro, não no do navegador.
- `formatRelative(data, { short: true })` é a forma de coluna estreita: "agora", "5 min", "3 h", "2 d" e, depois de 30 dias, "30 set".
- Tamanho de arquivo: `formatBytes`. Duração de execução: `formatDuration`.

### Lacunas em linha

Em `LineChart`, um ponto `null` é uma lacuna: a linha se interrompe ali em vez de cair a zero, e um ponto isolado entre duas lacunas aparece como marca. Para alinhar gráficos empilhados, fixe a largura do eixo de valores com `axisWidth`.
