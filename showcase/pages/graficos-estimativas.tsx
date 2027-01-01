import { AnnotatedPlot, CandlestickChart, ChartCard, ForecastChart, IntervalChart, MarimekkoChart, TornadoChart, formatCurrency, formatPercent, type Candle } from "@g4ai/ds";
import { Demo, DocPage, DocSection, PropsTable, Rules, type PageMeta } from "../kit";

export const meta: PageMeta = {
  title: "Incerteza, mercado e curvas",
  group: "Gráficos",
  order: 22,
  description: "Projeção com faixa, margem de erro, sensibilidade, velas, Marimekko e curvas anotadas: para decidir com incerteza e explicar uma relação.",
};

const brl = (n: number) => formatCurrency(n, { cents: false });
const brlCompact = (n: number) => formatCurrency(n, { compact: true });
const pp = (n: number) => formatPercent(n);

const receita = [
  { label: "set", value: 390000 },
  { label: "out", value: 410000 },
  { label: "nov", value: 428000 },
  { label: "dez", value: 450000 },
  { label: "jan", value: 470000, bands: [[455000, 486000], [463000, 478000]] as [number, number][] },
  { label: "fev", value: 490000, bands: [[462000, 520000], [477000, 504000]] as [number, number][] },
  { label: "mar", value: 512000, bands: [[470000, 556000], [492000, 533000]] as [number, number][] },
];

/* Série determinística (sem Math.random) para prints estáveis. */
const velas: Candle[] = [];
for (let i = 0, close = 98; i < 32; i++) {
  const open = close;
  close = Math.round((open + Math.sin(i * 1.9) * 2.1 + Math.cos(i * 0.6) * 1.3 - 0.1) * 100) / 100;
  const wick = 0.6 + Math.abs(Math.sin(i * 2.7)) * 1.6;
  const day = new Date(2026, 9, 1 + i);
  velas.push({
    label: `${String(day.getDate()).padStart(2, "0")}/${String(day.getMonth() + 1).padStart(2, "0")}`,
    open,
    close,
    high: Math.round((Math.max(open, close) + wick) * 100) / 100,
    low: Math.round((Math.min(open, close) - wick * 0.8) * 100) / 100,
    volume: Math.round(1200 + Math.abs(Math.sin(i * 1.3)) * 1900),
  });
}

export default function Page() {
  return (
    <DocPage title={meta.title} kicker="Gráficos" description={meta.description}>
      <DocSection title="Projeção com faixa" rule="Realizado em linha cheia, projeção tracejada. As faixas abrem com o tempo: quanto mais longe, menos certo. Diga na descrição como a projeção foi feita.">
        <Demo
          bare
          code={`<ForecastChart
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
/>`}
        >
          <ChartCard title="Passamos de R$ 500 mil em março?" description="Receita mensal · projeção linear dos últimos quatro meses">
            <ForecastChart label="Receita mensal e projeção até março" valueLabel="Receita" bandLabels={["Faixa de 80 %", "Faixa de 50 %"]} data={receita} format={brl} formatAxis={brlCompact} reference={{ value: 500000, label: "Meta" }} />
          </ChartCard>
        </Demo>
      </DocSection>

      <DocSection title="Margem de erro e sensibilidade" rule="Intervalo que cruza a referência fica cinza: o efeito pode ser acaso. O tornado ordena as premissas pelo peso no resultado.">
        <div className="grid gap-5 lg:grid-cols-2">
          <Demo
            bare
            code={`<IntervalChart
  label="Efeito de cada ação na conversão"
  valueLabel="Efeito" intervalLabel="Intervalo de 95 %"
  rows={[{ label: "Lembrete", low: 0.018, value: 0.032, high: 0.046 }, { label: "Desconto", low: -0.006, value: 0.011, high: 0.028 }, …]}
  reference={{ value: 0, label: "Sem efeito" }}
  format={(n) => formatPercent(n)}
/>`}
          >
            <ChartCard title="Qual ação teve efeito claro?" description="Mudança na conversão · intervalo de 95 %">
              <IntervalChart
                label="Efeito de cada ação na conversão"
                valueLabel="Efeito"
                intervalLabel="Intervalo de 95 %"
                rows={[
                  { label: "Lembrete", low: 0.018, value: 0.032, high: 0.046 },
                  { label: "Prova social", low: 0.004, value: 0.019, high: 0.034 },
                  { label: "Desconto", low: -0.006, value: 0.011, high: 0.028 },
                  { label: "Novo texto", low: -0.021, value: -0.004, high: 0.013 },
                ]}
                reference={{ value: 0, label: "Sem efeito" }}
                format={pp}
              />
            </ChartCard>
          </Demo>
          <Demo
            bare
            code={`<TornadoChart
  label="Lucro quando cada premissa varia 10 %"
  base={{ value: 100, label: "Lucro base" }}
  lowLabel="Premissa 10 % menor" highLabel="Premissa 10 % maior"
  rows={[{ label: "Preço", low: 62, high: 138 }, { label: "Custo fixo", low: 108, high: 92 }, …]}
  format={(n) => formatCurrency(n * 1000, { compact: true })}
/>`}
          >
            <ChartCard title="Que premissa mais mexe no lucro?" description="Lucro mensal com cada premissa ±10 % · R$ mil">
              <TornadoChart
                label="Lucro quando cada premissa varia 10 %"
                base={{ value: 100, label: "Lucro base" }}
                lowLabel="Premissa 10 % menor"
                highLabel="Premissa 10 % maior"
                rows={[
                  { label: "Volume", low: 78, high: 122 },
                  { label: "Preço", low: 62, high: 138 },
                  { label: "Custo fixo", low: 108, high: 92 },
                  { label: "Frete", low: 104, high: 96 },
                ]}
                format={(n) => formatCurrency(n * 1000, { compact: true })}
              />
            </ChartCard>
          </Demo>
        </div>
      </DocSection>

      <DocSection title="Velas" rule="Corpo vazado fechou acima da abertura; cheio, abaixo. A leitura não depende da cor.">
        <Demo
          bare
          code={`<CandlestickChart
  label="Cotação diária do insumo, outubro de 2026"
  data={[{ label: "01/10", open: 98, high: 100.4, low: 97.2, close: 99.3, volume: 1200 }, …]}
  format={(n) => formatCurrency(n)}
  formatAxis={(n) => formatCurrency(n, { cents: false })}
/>`}
        >
          <ChartCard title="O preço do insumo está caindo?" description="Cotação diária por saca · 1º out a 1º nov">
            <CandlestickChart label="Cotação diária do insumo, outubro de 2026" data={velas} format={(n) => formatCurrency(n)} formatAxis={brl} />
          </ChartCard>
        </Demo>
      </DocSection>

      <DocSection title="Marimekko" rule="Largura = tamanho do grupo; altura = parte de cada série. Ordene as colunas da maior para a menor.">
        <Demo
          bare
          code={`<MarimekkoChart
  label="Clientes por região e canal"
  series={["Indicação", "Pago", "Orgânico"]}
  columns={[{ label: "Sudeste", values: [420, 260, 120] }, { label: "Sul", values: [90, 140, 70] }, { label: "Nordeste", values: [60, 50, 40] }]}
/>`}
        >
          <ChartCard title="Onde estão os clientes e de onde vêm?" description="Clientes ativos por região e canal · dezembro">
            <MarimekkoChart
              label="Clientes por região e canal"
              series={["Indicação", "Pago", "Orgânico"]}
              columns={[
                { label: "Sudeste", values: [420, 260, 120] },
                { label: "Sul", values: [90, 140, 70] },
                { label: "Nordeste", values: [60, 50, 40] },
              ]}
            />
          </ChartCard>
        </Demo>
      </DocSection>

      <DocSection title="Curvas anotadas" rule="Explica uma relação, como a figura de um artigo. Os rótulos desviam das curvas e uns dos outros. Curva ilustrativa diz isso na descrição.">
        <div className="grid gap-5 lg:grid-cols-2">
          <Demo
            bare
            code={`<AnnotatedPlot
  label="Oferta fixa e demanda por especialistas"
  x={{ label: "Quantidade", min: 0, max: 10, ticks: [{ at: 3, label: "N" }] }}
  y={{ label: "Salário", min: 0, max: 10, ticks: [{ at: 7, label: "w" }] }}
  curves={[{ key: "demanda", label: "Demanda", fn: (q) => 10 - q }]}
  rules={[{ x: 3, label: "Oferta fixa" }]}
  points={[{ x: 3, y: 7, label: "Equilíbrio", guides: true }]}
  areas={[{ label: "Renda de escassez", points: [[0, 2], [3, 2], [3, 7], [0, 7]] }]}
/>`}
          >
            <ChartCard title="Por que o especialista custa mais?" description="Ilustrativo: oferta fixa e demanda">
              <AnnotatedPlot
                label="Oferta fixa e demanda por especialistas"
                x={{ label: "Quantidade", min: 0, max: 10, ticks: [{ at: 3, label: "N" }] }}
                y={{ label: "Salário", min: 0, max: 10, ticks: [{ at: 7, label: "w" }] }}
                curves={[{ key: "demanda", label: "Demanda", fn: (q) => 10 - q }]}
                rules={[{ x: 3, label: "Oferta fixa" }]}
                points={[{ x: 3, y: 7, label: "Equilíbrio", guides: true }]}
                areas={[{ label: "Renda de escassez", points: [[0, 2], [3, 2], [3, 7], [0, 7]] }]}
              />
            </ChartCard>
          </Demo>
          <Demo
            bare
            code={`<AnnotatedPlot
  label="Produção por pessoa conforme o tamanho do time"
  x={{ label: "Pessoas no time (escala log)", scale: "log", min: 1, max: 100 }}
  y={{ label: "Produção por pessoa", min: 0, max: 24 }}
  curves={[
    { key: "mais", label: "Mais coordenação", fn: (n) => 20 * Math.exp(-((Math.log(n) - 2.8) ** 2) / 8) },
    { key: "atual", label: "Time atual", fn: (n) => 14 * Math.exp(-((Math.log(n) - 1.8) ** 2) / 8), dashed: true },
  ]}
  points={[{ x: 16.4, y: 20, label: "Melhor tamanho" }]}
  notes={[{ x: 4, y: 3, text: "Coordenar custa mais", to: [30, 10.1] }]}
/>`}
          >
            <ChartCard title="Qual o melhor tamanho de time?" description="Ilustrativo: produção por pessoa">
              <AnnotatedPlot
                label="Produção por pessoa conforme o tamanho do time"
                x={{ label: "Pessoas no time (escala log)", scale: "log", min: 1, max: 100 }}
                y={{ label: "Produção por pessoa", min: 0, max: 24 }}
                curves={[
                  { key: "mais", label: "Mais coordenação", fn: (n) => 20 * Math.exp(-((Math.log(n) - 2.8) ** 2) / 8) },
                  { key: "atual", label: "Time atual", fn: (n) => 14 * Math.exp(-((Math.log(n) - 1.8) ** 2) / 8), dashed: true },
                ]}
                points={[{ x: 16.4, y: 20, label: "Melhor tamanho" }]}
                notes={[{ x: 4, y: 3, text: "Coordenar custa mais", to: [30, 10.1] }]}
              />
            </ChartCard>
          </Demo>
        </div>
          <Demo
            bare
            code={`<AnnotatedPlot
  label="Leads conforme o investimento em mídia"
  x={{ label: "Investimento por mês", format: brlCompact }}
  y={{ label: "Leads por mês" }}
  curves={[
    { key: "leads", label: "Leads medidos", points: [[5000, 90], [10000, 170], [20000, 290], …], smooth: true },
    { key: "linear", label: "Se não saturasse", fn: (v) => v * 0.0175, to: 32000, dashed: true, tone: "muted" },
  ]}
  areas={[{ between: ["linear", "leads"], from: 12000, to: 30000, label: "Perda por saturação", tone: "warn" }]}
  points={[{ x: 30000, y: 360, label: "Hoje", guides: true }]}
/>`}
          >
            <ChartCard title="Até onde vale investir mais em mídia?" description="Leads por mês conforme o investimento · 2026">
              <AnnotatedPlot
                label="Leads conforme o investimento em mídia"
                x={{ label: "Investimento por mês", format: brlCompact }}
                y={{ label: "Leads por mês" }}
                curves={[
                  { key: "leads", label: "Leads medidos", points: [[5000, 90], [10000, 170], [20000, 290], [30000, 360], [40000, 395], [50000, 410]], smooth: true },
                  { key: "linear", label: "Se não saturasse", fn: (v) => v * 0.0175, from: 5000, to: 32000, dashed: true, tone: "muted" },
                ]}
                areas={[{ between: ["linear", "leads"], from: 12000, to: 30000, label: "Perda por saturação", tone: "warn" }]}
                points={[{ x: 30000, y: 360, label: "Hoje", guides: true }]}
              />
            </ChartCard>
          </Demo>
      </DocSection>

      <DocSection title="Props do AnnotatedPlot">
        <PropsTable
          rows={[
            ["x / y", "{ label?, scale?, min?, max?, ticks?, format? }", "—", "`scale: \"log\"` para ordens de grandeza; `ticks` com `label` quando o valor não importa."],
            ["curves", "{ key, label, fn? | points?, smooth?, from?, to?, dashed?, tone? }[]", "—", "`fn` é uma função de x e pede `min` e `max` no eixo. O nome vai ao lado da curva."],
            ["points", "{ x, y, label?, guides?, tone? }[]", "[]", "`guides` liga o ponto aos dois eixos."],
            ["rules", "{ x? | y?, label?, tone? }[]", "[]", "Linha de referência tracejada."],
            ["areas", "{ under? | between? | points?, from?, to?, label?, tone? }[]", "[]", "Sombreia sob uma curva, entre duas ou num polígono."],
            ["notes", "{ x, y, text, to?, tone? }[]", "[]", "Texto; `to` desenha a seta."],
            ["label", "string", "—", "Obrigatório em todos: descrição do gráfico para leitor de tela."],
          ]}
        />
      </DocSection>

      <DocSection title="Regras">
        <Rules
          items={[
            { do: "Mostre a faixa junto com a projeção e diga o método e o nível (80 %, 95 %).", dont: "Linha projetada sem faixa, com cara de dado realizado." },
            { do: "No tornado, varie todas as premissas na mesma proporção.", dont: "Comparar preço ±5 % com volume ±30 %." },
            { do: "Marimekko com 2 a 8 colunas e até 6 séries.", dont: "Marimekko quando só a composição importa: use BarChart empilhado 100 %." },
            { do: "“Ilustrativo” na descrição quando a curva não foi medida.", dont: "Curva teórica sem aviso ao lado de dados reais." },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
