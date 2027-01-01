import { ChartCard, DensityChart, RidgelineChart, SwarmPlot, ViolinPlot, formatCurrency } from "@g4ai/ds";
import { Demo, DocPage, DocSection, PropsTable, Rules, type PageMeta } from "../kit";

export const meta: PageMeta = {
  title: "Curvas de distribuição",
  group: "Gráficos",
  order: 21,
  description: "Onde os resultados se concentram e qual a amplitude. DensityChart, RidgelineChart, ViolinPlot e SwarmPlot recebem os valores brutos de cada grupo, como o BoxPlot.",
};

/* Dados determinísticos (sem Math.random) para prints estáveis. */
const spread = (n: number, center: number, width: number, tail = 0) =>
  Array.from({ length: n }, (_, i) => {
    const p = (i + 0.5) / n;
    const z = Math.log(p / (1 - p)) * 0.55;
    return Math.round((center + z * width + (z > 0 ? z * z * tail : 0)) * 10) / 10;
  });

const dias = spread(90, 32, 11, 6).map((v) => Math.max(4, Math.round(v)));
const canais = [
  { label: "Indicação", values: spread(60, 22, 6, 1) },
  { label: "Inbound", values: spread(80, 38, 8, 2) },
  { label: "Outbound", values: spread(70, 62, 14, 2) },
];
const ticket = ["jul", "ago", "set", "out", "nov", "dez"].map((label, i) => ({ label, values: spread(50, 11000 + i * 1700, 1900 + i * 700, 300 + i * 180) }));
const times = [
  { label: "Time Sul", values: spread(40, 27, 5) },
  { label: "Time Sudeste", values: [...spread(26, 13, 4), ...spread(24, 43, 4)] },
  { label: "Time Nordeste", values: spread(36, 34, 8, 2) },
];
const negocios = [
  { label: "Sul", values: [12, 14, 15, 15, 16, 16, 18, 19, 20, 20, 22, 23, 64, 71] },
  { label: "Sudeste", values: spread(70, 31, 7, 2) },
  { label: "Nordeste", values: [18, 20, 21, 23, 24, 24, 24, 25, 26, 26, 28, 30] },
];

const d = (n: number) => `${Math.round(n)} d`;
const mil = (n: number) => formatCurrency(n * 1000, { compact: true });
const brl = (n: number) => formatCurrency(n, { compact: true });

export default function Page() {
  return (
    <DocPage title={meta.title} kicker="Gráficos" description={meta.description}>
      <DocSection title="Curva de densidade" rule="Um grupo: mediana e a faixa com 8 em cada 10 casos. Dois ou três: curvas sobrepostas, com o nome no topo. O tooltip responde quantos ficam até aquele valor.">
        <div className="grid gap-5 lg:grid-cols-2">
          <Demo
            bare
            code={`// values = um número por item, sem resumir
<DensityChart
  label="Dias até fechar, 90 negócios do trimestre"
  groups={[{ label: "Negócios", values: diasAteFechar }]}
  format={(n) => \`\${Math.round(n)} d\`}
  reference={{ value: 45, label: "Meta" }}
/>`}
          >
            <ChartCard title="Em quanto tempo fechamos?" description="Dias até fechar · 90 negócios do trimestre">
              <DensityChart label="Dias até fechar, 90 negócios do trimestre" groups={[{ label: "Negócios", values: dias }]} format={d} reference={{ value: 45, label: "Meta" }} />
            </ChartCard>
          </Demo>
          <Demo bare code={`<DensityChart label="Dias até fechar por canal" groups={[{ label: "Indicação", values: […] }, { label: "Inbound", values: […] }, { label: "Outbound", values: […] }]} format={dias} />`}>
            <ChartCard title="O canal muda o prazo?" description="Dias até fechar, por canal · 210 negócios">
              <DensityChart label="Dias até fechar por canal" groups={canais} format={d} />
            </ChartCard>
          </Demo>
        </div>
      </DocSection>

      <DocSection title="Cristas" rule="Uma curva por período na mesma escala: o centro anda e a forma abre ou fecha. O traço é a mediana.">
        <Demo
          bare
          code={`<RidgelineChart
  label="Ticket por mês, julho a dezembro"
  groups={[{ label: "jul", values: […] }, { label: "ago", values: […] }, …]}
  format={(n) => formatCurrency(n, { compact: true })}
  highlight="dez"
/>`}
        >
          <ChartCard title="O ticket subiu para todos ou só para alguns?" description="Ticket por negócio · jul a dez · R$">
            <RidgelineChart label="Ticket por mês, julho a dezembro" groups={ticket} format={brl} highlight="dez" />
          </ChartCard>
        </Demo>
      </DocSection>

      <DocSection title="Violino e enxame" rule="Violino compara a forma de grupos grandes. Enxame mostra cada item: use quando alguns poucos puxam a média.">
        <div className="grid gap-5 lg:grid-cols-2">
          <Demo bare code={`<ViolinPlot label="Ticket por time" groups={[{ label: "Time Sul", values: […] }, …]} format={(n) => formatCurrency(n * 1000, { compact: true })} />`}>
            <ChartCard title="O Sudeste tem dois perfis de cliente?" description="Ticket por time · R$ mil">
              <ViolinPlot label="Ticket por time" groups={times} format={mil} />
            </ChartCard>
          </Demo>
          <Demo bare code={`<SwarmPlot label="Ticket por negócio e região" groups={[{ label: "Sul", values: [12, 14, 15, …, 64, 71] }, …]} format={(n) => formatCurrency(n * 1000, { compact: true })} reference={{ value: 30, label: "Meta" }} />`}>
            <ChartCard title="Quem puxa a média do Sul?" description="Um ponto por negócio · R$ mil">
              <SwarmPlot label="Ticket por negócio e região" groups={negocios} format={mil} reference={{ value: 30, label: "Meta" }} />
            </ChartCard>
          </Demo>
        </div>
      </DocSection>

      <DocSection title="Props">
        <PropsTable
          rows={[
            ["groups", "{ label, values: number[] }[]", "—", "Valores brutos, um por item. Grupo vazio não é desenhado."],
            ["format", "(n) => string", "formatNumber", "Eixo, tooltip e tabela de leitor de tela."],
            ["reference", "{ value, label }", "—", "Meta ou caso em análise, em dourado tracejado."],
            ["highlight", "string", "—", "Cristas, violino e enxame: um grupo em tinta e os outros em cinza."],
            ["height", "number", "pelo nº de grupos", "DensityChart usa 260."],
            ["label", "string", "—", "Obrigatório: descrição do gráfico para leitor de tela."],
          ]}
        />
      </DocSection>

      <DocSection title="Regras">
        <Rules
          items={[
            { do: "Pelo menos 20 valores por grupo para curva e violino. Com menos, use SwarmPlot.", dont: "Curva suave desenhada sobre 5 casos: sugere uma certeza que não existe." },
            { do: "Diga na descrição quantos itens entraram (“90 negócios”).", dont: "Passar médias já calculadas em `values`." },
            { do: "BoxPlot quando bastam os quartis; ViolinPlot quando pode haver dois picos.", dont: "Comparar a área de dois violinos: cada um usa a própria largura máxima." },
            { do: "Mais de 3 grupos: RidgelineChart.", dont: "Seis densidades sobrepostas." },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
