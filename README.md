# Projetos SPNL · Contrato Descentralizado

App web simples para gerenciar os projetos do contrato descentralizado da SPNL (Copasa).

## O que faz

- **Painel**: total de projetos, em andamento, prazos vencidos, vencendo em 7 dias, valor previsto e valor medido; gráficos por status e por município; lista de alertas de prazo.
- **Projetos**: cadastro, edição e exclusão; busca e filtros por status, município e prazo; ordenação clicando no título da coluna; no celular, a lista vira cartões.
- **Histórico**: cada mudança de status ou de prazo fica registrada no projeto.
- **Configurações**: listas de status, tipos de serviço e municípios editáveis; exportar para Excel (CSV), importar planilha CSV, backup e restauração em JSON.

## Como usar

Abra o `index.html` no navegador. Não precisa instalar nada.

Os dados ficam salvos **no navegador do aparelho** (localStorage). Eles não vão para o GitHub e não são compartilhados entre aparelhos. Use **Baixar backup** com frequência.

### Importar do Excel

1. Em Configurações, clique em **Exportar para Excel (CSV)** para ver o modelo de colunas.
2. Monte ou cole os dados nesse modelo e salve como **CSV (separado por ponto e vírgula)**.
3. Clique em **Importar planilha (CSV)**. Se uma OS já existir, ela é atualizada.
