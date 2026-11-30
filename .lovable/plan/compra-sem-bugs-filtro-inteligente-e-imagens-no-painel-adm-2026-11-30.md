# Compra sem bugs, filtro inteligente e imagens no painel ADM

## 1. Janela de compra (celular)
- Gaveta inferior de ponta a ponta, sem nenhum deslocamento lateral, em qualquer largura de tela.
- Campos certos por tipo de serviço:
  - Aluguel: nenhum campo; botão direto "Liberar acesso".
  - IMEI/Desbloqueio: só IMEI ou série, com validação.
  - Créditos: só usuário ou e-mail da conta.
  - Quando a nova API informa os campos exigidos, eles têm prioridade.
- Conferir no celular com aluguel, IMEI e créditos, logado.

## 2. Filtro inteligente na loja
- Chips rápidos no topo: Todos, Brasil, EUA, Global, Até R$ 50, Filtros.
- Botão Filtros abre gaveta com: Ordenação (mais baratos primeiro como padrão, mais caros), Faixa de preço, País/Região, Finalidade (Aluguel, FRP, MDM/PayJoy, Consultas IMEI), Marca/Ferramenta.
- Contagem ao vivo em cada opção (ex.: "FRP Brasil (84)") e botão "Limpar tudo".
- Filtros ficam no endereço da página, então dá para compartilhar uma busca pronta.
- Fornecedor não aparece para o cliente (só no ADM).

## 3. Imagens dos serviços no painel ADM
- Em cada serviço: enviar foto do aparelho/celular ou colar link; aparece na loja, na busca e na janela de compra. Botão para voltar ao logo automático.
- Aplicar em vários de uma vez ("combo"): marcar vários serviços na lista do ADM (ou todos do filtro atual, ex.: "UnlockTool") e aplicar uma única imagem a todos.

## Detalhes técnicos
- CSS `.sheet.dialog-scroll` no mobile: `left:0; right:0; bottom:0; translate:none; transform:none; width:100%`.
- `serviceFields`: modo `aluguel` retorna lista vazia; `required_fields` da API vence a inferência.
- Filtros via search params validados (`region`, `max`, `sort`, `purpose`, `brand`), aplicados antes de `cheapestFirst` e da paginação.
- Upload: workspace bloqueia bucket público. Proposta: bucket privado `service-images` com escrita só para admin; servidor gera links assinados longos ao salvar e grava em `services.image_url`. Alternativa: liberar buckets públicos nas configurações do workspace.
- Ação em lote: função admin `setImageForServices(ids[], url)` com checagem de papel; `image_url` entra em `locked_fields` para a sincronização não apagar.

## Optional ideas
- Galeria de imagens já usadas para reaproveitar em novos combos.
