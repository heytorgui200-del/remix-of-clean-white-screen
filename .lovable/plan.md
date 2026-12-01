# Voltar à navegação e compra anteriores

Restaurar o visual de antes do último redesenho (versão da nova Carteira, que continua como está).

## O que volta ao anterior
- Página inicial: layout anterior da Bancada (sem as seções "Mais comprados / Aluguéis rápidos / Novidades" e sem a nova gaveta de filtros).
- Menu de baixo e rodapé: como eram antes.
- Janela de compra: volta ao formato anterior (sem o bloco saldo/valor/sobra e o botão único novo).
- Telas de Pedidos e do pedido: voltam como eram.

## O que fica
- Nova Carteira, PIX automático, webhooks, segurança, fornecedores e regras de preço/ordenação — nada disso muda.

## Detalhes técnicos
- Restaurar do commit d76c416: src/routes/index.tsx, src/components/store/shell.tsx, src/components/store/order-dialog.tsx, src/routes/_authenticated/minha-conta.tsx, src/routes/_authenticated/pedido.$id.tsx, src/lib/store.functions.ts, src/styles.css (mantendo os estilos da Carteira, que já existiam nesse commit).
- Remover order-steps.tsx se ficar sem uso; manter service-title.ts e seus testes (inofensivos) ou remover se sem uso, e tirar a regra correspondente do AGENTS.md.
- Conferir build, testes e abrir o Início e a janela de compra no celular.
