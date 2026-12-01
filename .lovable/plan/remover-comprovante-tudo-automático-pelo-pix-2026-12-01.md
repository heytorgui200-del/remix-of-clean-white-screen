# Remover comprovante — tudo automático pelo PIX

O site ainda pede comprovante em vários lugares, mas a recarga já é confirmada sozinha pela AbacatePay e os pedidos são pagos com saldo. Vamos tirar tudo isso.

## O que muda para o cliente
- **Carteira**: some o "Pagar com comprovante (manual)" e o envio de arquivo. Fica só o PIX automático (QR Code / copia e cola); o saldo entra sozinho quando o pagamento é confirmado.
- **Página do pedido**: sai o bloco "1 · Pague / 2 · Envie o comprovante". Pedido pago com saldo mostra direto o andamento e a entrega.
- **Textos do site** (Como funciona, Perguntas frequentes, Suporte, tela de entrar, Privacidade): trocam "envie o comprovante" por "pague o PIX e o saldo entra na hora".
- O texto dos Termos sobre o cliente guardar prova de que o aparelho é dele **fica** (isso é proteção jurídica, não comprovante de pagamento).

## Registro na conta do cliente
- Cada recarga PIX e cada compra ficam registradas automaticamente no histórico da conta: número da compra (código QFRP), data, valor, serviço e status.
- Nenhuma ação do cliente é necessária para confirmar: a AbacatePay avisa o sistema e o saldo entra sozinho.

## O que muda no painel ADM
- Sai o atalho "Comprovantes de pedido" e o botão "Ver comprovante".
- Aba Recargas vira só consulta (histórico das recargas PIX automáticas), sem botão de liberar saldo na mão.
- Texto da aba Pedidos atualizado: pedidos com saldo vão sozinhos ao fornecedor.

## Segurança
- O caminho manual de recarga é desligado também no servidor, não só escondido: ninguém consegue criar recarga manual nem anexar comprovante chamando o sistema direto.
- O saldo continua entrando só pela confirmação da AbacatePay.

## Detalhes técnicos
- Remover formulários de upload em `carteira.tsx` e `pedido.$id.tsx`; remover `openReceipt`/atalhos em `admin.tsx`.
- Server functions de recarga manual e `attach_*_receipt`: passam a recusar; migração revoga EXECUTE das RPCs de anexar comprovante para `authenticated`.
- Colunas `receipt_path` e o bucket privado ficam no banco (histórico antigo), sem uso novo.
- Atualizar textos em `shared.tsx`, `suporte.tsx`, `como-funciona.tsx`, `auth.tsx`, `legal.tsx`; ajustar `store-rules.test.ts`; atualizar regras de comprovante no `AGENTS.md`.
