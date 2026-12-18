---
"@g4ai/ds": patch
---

`HeatmapMatrix`, `Treemap` e `DivergingBarChart`: a leitura de contraste das células (`useReadableFills`) guarda cada cor já convertida e pula o fundo transparente. Numa matriz de 1.473 células, o carregamento caiu de 16.203 leituras de canvas para algumas dezenas; o texto das células continua com o mesmo tom.
