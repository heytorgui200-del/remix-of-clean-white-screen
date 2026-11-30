# Dois fornecedores, imagens e pedido sob medida

## Objetivo
A loja passa a vender serviços do GSM Global Server e da nova API juntos, com o mesmo preço (custo × câmbio × 1,30), imagem em cada serviço, formulário de compra que pede exatamente o que cada fornecedor exige, e painel admin dividido por fornecedor.

## Etapa 0 — Conferir a nova API (primeiro passo, sem mexer na loja)
- Ler saldo e uma amostra do catálogo com as credenciais guardadas.
- Descobrir o formato: nome dos serviços, preço, prazo, e quais dados cada serviço pede (IMEI, série, usuário, e-mail, etc.).
- Se a API não informar os campos, usar a mesma detecção por tipo já usada hoje (aluguel, créditos, IMEI, série).

## Etapa 1 — Separar fornecedores
- Cada serviço e pedido guarda de qual fornecedor veio.
- Identificador com prefixo (`gsm:10`, `p2:10`) para que um fornecedor nunca apague ou misture os serviços do outro.

## Etapa 2 — Preço único (30%)
- Mesma fórmula para os dois; mudar margem ou câmbio no admin recalcula ambos.
- Preço manual, margem do serviço e da categoria continuam com prioridade.

## Etapa 3 — Imagens
- Automático: logo da ferramenta/marca detectado pelo nome (UnlockTool, Chimera, Griffin, Samsung, Apple, Motorola, Xiaomi…).
- Manual: campo de imagem por serviço no admin (link ou envio), com prioridade sobre o automático.
- Exibir na lista, na grade e no topo da janela de compra, sem esticar no celular.

## Etapa 4 — Compra sob medida
- Na sincronização, salvar os dados exigidos por serviço de cada API.
- A janela de compra mostra só esses campos, com validação (ex.: IMEI inválido bloqueia).
- O envio monta o pedido no formato exato do fornecedor de origem.

## Etapa 5 — Painel admin dividido
- Saldo de cada fornecedor lado a lado, alerta abaixo de US$ 5.
- Abas: Todos | GSM Global | Nova API.
- Botões: sincronizar cada um ou ambos; histórico mostra qual fornecedor.

## Etapa 6 — Envio automático
- Pedido pago com saldo vai para o fornecedor do serviço; status e resultado aparecem na tela do pedido; falha devolve o saldo.
- Modo demonstração continua impedindo envio real.

## Detalhes técnicos
- Migração: `services.provider text default 'gsm_global'`, `services.image_url text`, `orders.provider text`; backfill dos existentes como `gsm_global` e prefixo `gsm:` em `provider_service_id` (ajustando `catalog-guide-map` e `admin_sync_services` para aceitar prefixo).
- Novo driver `provider2.server.ts` com a mesma interface do `gsm-provider.server.ts` (`getAccountInfo`, `fetchServiceList`, `submitProviderOrder`, `getProviderOrderStatus`); `store.dispatch.server.ts` escolhe o driver por `provider`.
- `catalog-sync.server.ts` recebe o fornecedor como parâmetro; cron sincroniza ambos.
- Imagens: bucket público `service-images`; mapa de logos em `service-logos.ts`.
- Testes: prefixo não colide, preço 30% igual nos dois, despacho escolhe o driver certo.
