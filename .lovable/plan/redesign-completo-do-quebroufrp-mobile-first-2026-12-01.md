# Redesign completo do QuebrouFRP (mobile-first)

As regras de negócio, as APIs, o webhook, a carteira e a segurança não mudam. Só a aparência e a forma de mostrar os dados mudam. O padrão visual da Carteira nova vale para o site todo.

## 1. Padrão visual único
- Cores, letras, espaços e cantos ficam definidos num só lugar: azul da marca, cantos bem arredondados e a logo atual.
- Peças reaproveitadas em todas as telas: botão, chip, cartão, selo, gaveta que sobe de baixo, esqueleto de carregamento e tela vazia ilustrada.
- Toques de no mínimo 44px, bom contraste e animações suaves que respeitam a opção de reduzir movimento.

## 2. Início
- Topo enxuto: busca grande e uma linha de categorias (Aluguel, Créditos, IMEI), com a escolhida bem marcada.
- Botão "Filtros" abre uma gaveta com Brasil, EUA, Global, Até R$ 50 e ordenação. Só os filtros ligados aparecem como chips com "x" para remover.
- Sem busca, o Início abre com três seções curtas: "Mais comprados", "Aluguéis rápidos" e "Novidades", cada uma com "Ver todos".
- A lista completa só aparece em "Ver todos", numa categoria ou ao buscar. Ela carrega mais itens sozinha ao rolar.
- O banner "Não é técnico? Assistente rápido" sai do Início. O Assistente fica acessível só por um link discreto dentro da gaveta de Filtros ("Não sei o que preciso"), já que a barra inferior passa a ter 4 itens.
- O aviso grande de demonstração sai e vira um selo discreto "Modo teste" no topo, só no modo teste.

## 3. Cartão de serviço
- Ordem: ícone da ferramenta ou marca, título limpo (máximo 2 linhas), tempo (Instantâneo ou minutos), país, preço em destaque e o botão "Comprar".
- A categoria não aparece mais no cartão.
- Títulos padronizados só na exibição: sem emojis, colchetes e sobras como "[NEW]". Aluguéis seguem o formato "Aluguel UnlockTool · 6 horas". O nome original continua nos detalhes do serviço.
- A troca entre grade e lista fica lembrada no aparelho. Os cartões mostram esqueleto enquanto carregam.

## 4. Compra
- Gaveta de compra mais limpa. Ela pede só o campo necessário (IMEI, usuário ou nenhum) e mostra o saldo, o valor e quanto sobra.
- Um único botão: "Liberar acesso · R$ X".
- Sem saldo, o botão vira "Adicionar R$ X via PIX", com o valor da diferença. O PIX abre ali mesmo e, quando o pagamento é confirmado, o pedido sai sozinho (isso já funciona hoje, só muda o visual).

## 5. Pedidos
- O saldo repetido sai da tela de pedidos.
- Cada pedido mostra uma linha de status: Enviado → Processando → Entregue (ou Estornado).
- Botões "Copiar acesso" e "Comprar de novo" no pedido.
- O botão "Painel" continua aparecendo só para o administrador.
- A tela do pedido ganha o mesmo visual.

## 6. Navegação
- Barra inferior com 4 itens: Início, Pedidos, Carteira e Suporte.
- O saldo no topo leva à Carteira.
- Saem os itens repetidos: Aluguéis, Buscar e Assistente.

## 7. Rodapé
- Rodapé compacto e alinhado, com as perguntas frequentes em sanfona.
- O link "Administração / Área administrativa" sai para clientes e aparece só para o administrador.

## 8. Acabamento
- Telas vazias ilustradas, mensagens de erro claras, esqueleto de carregamento e rolagem leve mesmo com milhares de serviços.

## Detalhes técnicos
- Tokens e classes em `src/styles.css`: `--radius-*`, `--space-*`, `.ui-chip`, `.ui-card`, `.ui-badge`, `.skel` (já existe), `.empty-art`. Estilos antigos sem uso são removidos com cuidado.
- `displayTitle(service)` puro em `src/lib/service-title.ts`, com testes. Ele remove emojis, `[...]` e `(...)` em inglês comuns, e formata aluguéis como "Aluguel <Ferramenta> · N horas" usando o `rentalHours` que já existe.
- "Mais comprados": nova função pública em `store.server.ts` que conta pedidos por `service_id` com o cliente privilegiado e devolve só ids e contagens, sem dados de clientes. Fica em cache curto e entra no `getCatalog`.
- "Novidades": serviços ativos ordenados por `created_at`.
- "Aluguéis rápidos": aluguéis em `cheapestFirst`.
- Lista completa: `cheapestFirst`, como já é hoje, carregando mais por `IntersectionObserver` em vez de "Mostrar mais". Com paginação por `limit` e no máximo 48 itens por vez, só os itens visíveis são renderizados.
- Filtros e busca continuam na URL (`validateSearch` atual). Filtros ganham chips removíveis. A gaveta usa `Sheet side="bottom"`.
- Grade/lista em `localStorage`, lida dentro de `useEffect` para não quebrar a primeira renderização.
- `shell.tsx`: dock com 4 itens, selo "Modo teste", rodapé com `Accordion` e link de admin só para `isAdmin`.
- `minha-conta.tsx` e `pedido.$id.tsx`: `OrderSteps` (status → etapa), sem bloco de saldo, com "Comprar de novo" para `/?service=<id>`.
- `order-dialog.tsx`: bloco de saldo, valor e quanto sobra, e textos dos botões. A lógica de compra e PIX não muda.
