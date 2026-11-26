# QuebrouFRP: sincronizar com a GSMServices + painel admin completo + visual minimalista

## Objetivo
Trocar o catálogo de demonstração pelos serviços reais da sua conta GSMServices, com preço convertido para reais, enviar pedidos pagos com saldo direto para a API e dar um painel de administração completo. Tudo simples, rápido e limpo.

## 1. Visual minimalista (inspirado nas suas imagens)
- Fundo claro e limpo, cabeçalho em cápsula (logo, busca, Loja, Meus pedidos, saldo, avatar), igual à referência.
- Faixa de marcas (Samsung, Xiaomi, Motorola, Honor...) clicável para filtrar.
- Cards de serviço: imagem/ícone do serviço (quando a API envia), grupo, nome, tempo de entrega, preço em R$ e botão de carrinho.
- Opção de modo escuro no cabeçalho (lua), usando as cores do seu documento (#0F172A, verde #10B981, azul #3B82F6).
- Compra em 1 tela: escolhe, preenche IMEI/usuário, paga com saldo ou PIX.

## 2. Sincronização com a API GSMServices
- Botão "Sincronizar serviços agora" no painel: busca todos os serviços (IMEI, servidor e ferramentas), com grupo, tempo de entrega, campos exigidos e custo em US$.
- Preço final = custo US$ x cotação x (1 + margem%). Início: cotação R$ 6,00 e margem 25% (editáveis).
- Margem própria por serviço (opcional), ativar/ocultar serviço, destacar serviço.
- "Recalcular todos os preços" com confirmação, e data da última sincronização.
- Serviços que sumirem da API são ocultados, não apagados (pedidos antigos continuam).
- Os serviços de demonstração saem da loja.

## 3. Pedidos automáticos
- Pago com saldo: o saldo é descontado e o pedido vai na hora para a GSMServices; o código/resultado volta e aparece em "Meus pedidos".
- Botão "Atualizar status" no pedido e no painel (consulta a API). Se a API recusar, o saldo volta automaticamente para o cliente.
- Pago por PIX: continua esperando você aprovar; ao aprovar, o pedido é enviado à API.
- Painel mostra o saldo da sua conta na GSMServices para evitar vender sem crédito.

## 4. Painel administrativo completo
- Resumo: vendas do dia/mês, lucro estimado, pedidos pendentes, recargas a aprovar, saldo na GSMServices.
- Pedidos: filtros por status/cliente, detalhes, reenviar, cancelar com estorno.
- Recargas: aprovar/recusar com comprovante.
- Clientes: lista, saldo, ajuste manual de saldo (com motivo), bloquear.
- Serviços: busca, margem, ativar/ocultar, sincronizar.
- Configurações: cotação, margem padrão, PIX, WhatsApp, Telegram, modo demonstração.
- Registro de alterações (quem mudou preço/saldo e quando).

## 5. Ajustes gerais
- Títulos e descrições de cada página revisados para Google (FRP, MDM, desbloqueio, IMEI).
- Testes para fórmula de preço, estorno e saldo.

## Detalhes técnicos
- Cliente DHRU Fusion em módulo só de servidor (`gsm-provider.server.ts`) usando os segredos já salvos (URL, usuário, chave); ações: accountinfo, imeiservicelist, placeimeiorder, getimeiorder (e equivalentes server/file quando existirem).
- Novas colunas em services: cost_usd, margin_pct (nulo = padrão), group_name, image_url, required_fields, provider_type, synced_at; store_settings: usd_rate, default_margin_pct, last_sync_at.
- Preço calculado no banco (função), nunca no navegador; sincronização e envio em server functions protegidas por papel admin; envio automático idempotente por orders.id e provider_order_id.
- Novas tabelas: customer flags (bloqueio), admin_audit_log; RPCs de ajuste de saldo e estorno atômicos.
- Pedido com campos dinâmicos conforme o serviço (IMEI, serial, usuário).
