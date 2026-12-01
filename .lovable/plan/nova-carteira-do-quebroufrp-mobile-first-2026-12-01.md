# Nova Carteira do QuebrouFRP (mobile-first)

Só a experiência e a leitura dos dados mudam. O crédito, o webhook da AbacatePay e as regras de segurança continuam iguais.

## 1. Cartão de saldo
- Saldo grande no topo, com "≈ 12 aluguéis de Unlock Tool" logo abaixo. A conta usa o serviço que o cliente mais compra; sem histórico, usa o aluguel mais barato.
- Pedidos em processamento aparecem como "R$ 2,03 reservado".
- Botão "Recarregar" fixo na parte de baixo da tela do celular. Ele leva até a recarga.
- O saldo aparece uma vez na tela, nesse cartão. O topo do site continua mostrando o saldo como já mostra hoje.
- Selo pequeno "Modo teste" no cartão, só quando a loja estiver em demonstração. O aviso grande sai da tela.

## 2. Recarga em 2 toques
- Grade 2x2 de chips do mesmo tamanho (R$ 20, 50, 100, 200). O bônus aparece como selo verde no canto (+3%) e, abaixo, "Você recebe R$ 103,00".
- Selo "Sugerido para você" no chip mais próximo do que o cliente gastou nos últimos 7 dias.
- Chip "Outro" abre o campo de valor só quando é tocado.
- Um único botão principal: "Gerar PIX · R$ X".

## 3. Pagamento PIX em gaveta
- Gaveta que sobe de baixo com QR Code grande, botão "Copiar código PIX" com aviso de copiado, valor exato e contagem regressiva da validade.
- Status ao vivo (Aguardando → Confirmado), com animação de sucesso e saldo atualizado na hora.
- Se o PIX expirar, o botão "Gerar novo PIX" funciona com 1 toque.
- O comprovante manual fica escondido no link discreto "Problemas com o PIX?".

## 4. Recarga na compra
- A janela do serviço usa a mesma gaveta PIX, já preenchida com a diferença. Quando o pagamento é confirmado, o pedido sai sozinho e a tela vai para o status do pedido.

## 5. Histórico único
- Recargas e extrato viram uma linha do tempo só, com filtros: Tudo / Recargas / Compras / Estornos.
- Cores: verde para entrada, vermelho para compra, azul para estorno e amarelo para pendente, com o tempo restante.
- Cada compra mostra o serviço, o IMEI ou usuário, o status e o botão "Comprar de novo".
- Quando não há nada, aparece uma tela ilustrada com o botão "Faça sua primeira recarga".

## 6. Acabamento
- Esqueleto de carregamento, animações suaves que respeitam a opção de reduzir movimento, toques de no mínimo 44px, rótulos acessíveis e bom contraste.

## Detalhes técnicos
- `getMyWallet` passa a devolver também os pedidos recentes do cliente (id, serviço, campos, status, preço e data), lidos com a sessão dele. Isso alimenta "mais comprado", "reservado", "gasto em 7 dias" e "Comprar de novo". Não muda nada no banco.
- Regras puras novas em `wallet-rules.ts`, com testes: `favoriteService`, `reservedCents` (pedidos em_andamento), `suggestedPreset` (gasto em 7 dias, arredondado para o chip mais próximo) e `buildTimeline` (junta transações e recargas pendentes, com o tipo de cada item).
- `PixCharge` ganha contagem regressiva por `expiresAt` e passa a abrir dentro de uma gaveta (`Sheet`), usada na Carteira e no `order-dialog`. A confirmação continua pelo polling já existente.
- Depois da compra automática no `order-dialog`, a tela navega para `/pedido/$id`.
- "Comprar de novo" abre a loja com `?service=<id>`.
- Novos estilos ficam em `src/styles.css`: `.wallet-hero`, `.amount-grid`, `.timeline`, `.wallet-fab` e o esqueleto.
