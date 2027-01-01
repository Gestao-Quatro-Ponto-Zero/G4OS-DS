/**
 * @g4ai/ds — Design system para construir qualquer produto G4 OS (CRM, ATS, ERP, financeiro, portais).
 * Importe os estilos uma vez: `@import "@g4ai/ds/styles.css";` no seu CSS global.
 */
export * from "./components/primitives";
export * from "./components/overlays";
export * from "./components/forms";
export * from "./components/navigation";
export * from "./components/collections";
export * from "./components/feedback";
export * from "./components/status";
export * from "./components/date-picker";
export * from "./components/layout";
export * from "./components/charts";
export * from "./components/dashboard";
export * from "./components/data";
export * from "./components/pipeline";
export { cn } from "./lib/cn";
export { inertProps } from "./lib/inert";
export { usePortalContainer } from "./lib/portal";
export { breakpoints, useIsMobile, useMediaQuery, useScrollEdges } from "./lib/breakpoint";
export * from "./lib/text";
export * from "./lib/format";
export * from "./lib/theme";
export * from "./lib/color";
export * from "./components/theme";
export * as tokens from "./tokens";
export * from "./components/inputs";
export * from "./components/charts-advanced";
export * from "./components/states";
export * from "./components/overlays-extra";
export * from "./components/disclosure";
export * from "./components/media";
export * from "./components/ai";
export * from "./components/interactive";
export * from "./components/filters";
export * from "./components/search";
export * from "./components/charts-extra";
export * from "./components/charts-shapes";
export * from "./components/dates";
export * from "./lib/dates";
export * from "./components/data-grid";
export * from "./components/ai-workspace";
export * from "./components/ai-sessions";
export * from "./components/brand";
export * from "./components/g4os";
export * from "./components/connections";
export * from "./components/email-compose";
export * from "./components/tags";
export * from "./components/rich-text";
export * from "./components/agent-builder";
export * from "./components/tasks-ai";
// Resumo do período ("catch up"): fontes, quatro seções, linhas com oferta da IA e lido
export * from "./components/catch-up";
export * from "./components/record-panel";
export * from "./components/collab";
export * from "./components/ai-layout";
// front W: paridade com shadcn/ui (Separator, ScrollArea, Label, FieldSet, Item, Table, Prose, Toggle, ButtonGroup, InputGroup, ColorPicker, NavigationMenu, SortableList, Questionnaire; Menubar fica em overlays-extra)
export * from "./components/structure";
export * from "./components/controls";
export * from "./components/navigation-extra";
export * from "./components/sortable";
export * from "./components/questionnaire";
// front X: visão de dados (useDataView, useUrlState)
export * from "./components/data-view";
// front Y
export { Announcement, AudioPlayer, FormWizard, InlineSelect, NotificationCenter, SaveBar, Tour, useTour } from "./components/flow";
export type { AudioMarker, AudioPlayerHandle, InlineOption, NotificationItem, TourStep, WizardStep } from "./components/flow";
export { effectiveBackground, surfaceTone, useReadableFills } from "./lib/readable";
// front AA: paridade de recursos com shadcn/ui base (Attachment, Command componível, Bubble, Marker, MessageScroller)
export * from "./components/attachment";
export * from "./components/command";
export * from "./components/conversation";
// front AD: navegação com subitens (Sidebar items/flyout, WorkspaceMenu, menu da pessoa, SectionNav)
export * from "./components/nav-tree";
// front AE: histórico, progresso e presença (RevisionTimeline, ProjectProgressCard, StackedList, LocationTag)
export * from "./components/history";
export * from "./components/presence";
// Planilhas, documentos e apresentações: modelo em código e leitura de .xlsx/.docx/.pptx (WorkbookView, DocumentView, OfficeFileView)
export * from "./lib/office";
export * from "./lib/office-files";
export * from "./components/office";
// Reuniões: gravação com saúde, transcrição, notas aprimoradas com autoria e citação de momento
export * from "./components/meeting";
// Camada expressiva: palcos, vidro, cabeçalho de site, capítulos e movimento com contrato (tempo só quando visível)
export * from "./lib/motion";
export * from "./components/stage";
export * from "./components/agent-orb";
// Código e diff: bloco para copiar com realce mínimo, diff unificado com palavras marcadas
export * from "./components/code";
export { parseDiff, wordDiff } from "./lib/diff";
export type { DiffFile, DiffLine, DiffWord } from "./lib/diff";
// Análise: escalas de cor, legenda de escala, controle de tempo, realce ligado,
// coorte, dispersão conectada, horizon, mapa por UF, pivô
export * from "./lib/scale";
export * from "./components/charts-kit";
export * from "./components/charts-analytics";
// Distribuição, estimativa com incerteza, mercado e curvas anotadas
export * from "./components/charts-distribution";
export * from "./components/charts-estimates";
export * from "./components/charts-plot";
export type { ChartReference } from "./components/chart-stage";
export * from "./lib/geo-br";
export * from "./lib/geo-maps";
export * from "./lib/geo-merge";
export * from "./components/geo";
export * from "./lib/pivot";
export * from "./components/pivot";
// Agentes: execução ao vivo com aprovação de diff, suíte de avaliação, ilustração de onboarding
export * from "./components/agent-run";
export * from "./components/agent-evals";
export * from "./components/illustration";
// Capacidade (armazenamento com varredura e limpeza), tarefas delegadas a agentes, atividade de agente por fases
export * from "./components/capacity";
export * from "./components/agent-tasks";
export * from "./components/agent-activity";
