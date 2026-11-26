# Fase 1: catálogo completo do GSM Global Server + painel admin

A imagem (FRP Brasil) serve só como referência do menu por categorias; o visual atual da loja não muda. Checkout e pagamento não serão tocados.

## Ajustes ao pedido (por segurança e pela plataforma)
- A chave já está guardada com segurança na conexão GSM Global Server; não preciso pedir de novo. Recomendo gerar uma chave nova no fornecedor, pois a antiga apareceu no chat.
- As chamadas ao fornecedor rodam no servidor do próprio site (equivalente às Edge Functions). O público lê só do banco.

## 1. Amostra real antes de modelar
- Buscar 3 serviços brutos de `imeiservicelist` e 3 de `getserverservicelist` e mostrar o JSON para você, junto com o saldo (`accountinfo`).

## 2. Importar IMEI + Server
- Hoje só a lista IMEI é lida (3.677 serviços). Incluir também os serviços de servidor.
- Serviços novos entram **inativos** e marcados "novo". Removidos do fornecedor ficam ocultos, nunca apagados.
- Os 3.677 já importados ficam ativos como estão (posso desativá-los se preferir).

## 3. Tradução PT-BR
- Traduzir só títulos/descrições novos ou alterados na sincronização, com IA, mantendo FRP, MDM, IMEI, KG, ECID. Original fica salvo.
- Edições manuais (título, descrição, categoria, preço, campos) ficam travadas e nunca são sobrescritas.

## 4. Categorias
- Tabela de categorias com subcategorias, ordem e ícone: FRP/Google Lock, MDM, iCloud/ECID, Conta Mi/Xiaomi, Samsung KG/Knox, Operadora, Consulta IMEI/Blacklist, Créditos e ativação de ferramentas, Aluguel de ferramenta, Outros, Não categorizado.
- Classificação automática por palavras-chave; o que não casar vai para "Não categorizado".

## 5. Preço
- preço = custo × cotação × (1 + margem). Margem do serviço vence a da categoria, que vence a global. Opção de arredondamento (ex.: ,90) e preço manual por serviço.

## 6. Sincronização
- Botão "Sincronizar agora" e automática a cada 6h (4 vezes por dia).
- Log de cada sincronização: novos, alterados, removidos.

## 7. Painel /admin
- Serviços: busca, filtros (categoria, status, novo), edição direta de título, categoria, margem, ativo; ações em massa (ativar, desativar, mover categoria).
- Categorias: criar, editar, ordenar.
- Configurações: margem global, cotação, arredondamento, saldo do fornecedor, sincronizar.
- Campos exigidos editáveis por serviço.

## Detalhes técnicos
- Reaproveitar a tabela `services` (adicionar `original_title`, `original_description`, `is_new`, `locked_fields`, `category_id`, `manual_price_cents`, `source_hash`) em vez de criar `supplier_services`; manter checkout intacto.
- Novas tabelas: `categories` (com `parent_id`, `margin_pct`), `sync_runs`; `store_settings` ganha `rounding`. RLS + grants; escrita só admin via `has_role`.
- `admin_sync_services` reescrito: inserção inativa, respeitar campos travados, contar alterações por hash.
- Tradução via Lovable AI em lotes, só para itens novos/alterados; respeitar limite de 60 req/min do fornecedor (2 chamadas por sincronização).
- Rota cron em `/api/public/cron/sync` validando o segredo do cron.
- Testes: regra de margem (serviço > categoria > global), arredondamento, edição manual não sobrescrita, novo entra inativo.
