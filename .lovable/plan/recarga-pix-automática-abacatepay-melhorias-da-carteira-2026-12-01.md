# Recarga PIX automática (AbacatePay) + melhorias da carteira

## O que muda para o cliente
1. **Recarga sem sair da compra:** se faltar saldo, a janela do serviço mostra o QR Code PIX e o copia-e-cola do valor que falta. Quando o pagamento é confirmado, o saldo cai e o pedido é enviado sozinho, sem trocar de tela.
2. **Recarga automática na Carteira:** o cliente escolhe o valor e recebe o QR Code. O saldo cai em segundos, sem comprovante e sem aprovação manual.
3. **Saldo em acessos:** ao lado do saldo aparece algo como "~15 aluguéis", calculado pelo preço do aluguel mais barato.
4. **Copiar acesso em 1 toque:** a lista de pedidos mostra o login, a senha ou a chave entregue, com um botão de copiar.
5. **Bônus por recarga alta:** R$ 100 ganha +3% e R$ 200 ganha +5%. O administrador pode mudar esses valores.
6. **Painel de cobertura no ADM:** compara o total de saldo dos clientes com o saldo das duas APIs e mostra um alerta vermelho quando falta crédito.

O PIX com centavos únicos sai do plano, porque a confirmação automática já identifica cada pagamento.

## Segurança (dinheiro)
- O valor é criado no servidor. O navegador nunca define quanto é creditado.
- O crédito só entra pelo aviso automático da AbacatePay, com assinatura conferida. Depois, o servidor consulta a cobrança na AbacatePay para confirmar que ela está paga.
- Cada cobrança credita uma única vez, mesmo que o aviso chegue repetido.
- O modo demonstração continua bloqueando cobranças reais.

## Detalhes técnicos
- Tabela `pix_charges` (id da AbacatePay, user_id, valor em centavos, bônus, status, credited_at e um order_intent opcional com service_id e campos). RLS: cada dono lê as suas cobranças e o admin lê todas. Ninguém escreve pelo navegador.
- `abacatepay.server.ts`: `POST /v1/pixQrCode/create` (valor em centavos, expiresIn, metadata.externalId) e `GET /v1/pixQrCode/check`. A chave fica no segredo `ABACATEPAY_API_KEY`.
- Rota pública `src/routes/api/public/webhooks/abacatepay.ts`: confere `X-Webhook-Secret` / `?webhookSecret=` contra `ABACATEPAY_WEBHOOK_SECRET` (comparação segura) e a assinatura `X-Webhook-Signature` do corpo bruto (HMAC com a chave pública da AbacatePay, conforme a página Segurança dos webhooks), consulta `/check` e chama a RPC `credit_pix_charge`. Essa RPC usa `FOR UPDATE`, é idempotente, credita a carteira com o bônus e, se houver order_intent, cria o pedido pela RPC de pedido que já existe e dispara o envio.
- Depois que o cliente paga, a janela consulta a própria cobrança a cada 3 segundos.
- Bônus em `store_settings.topup_bonus` (JSON com faixas). A regra vai para uma função pura com testes.
- Cobertura: função de admin que soma as carteiras e busca o saldo nas duas APIs, convertendo pela cotação já configurada.
- O fluxo manual de comprovante continua como reserva.

## Depende de você
- A chave da API e o segredo do webhook, pedidos em um campo seguro depois que a URL do webhook estiver pronta. Você cadastra essa URL e o secret no painel da AbacatePay.
