# Site começa direto na loja

## O que muda
- A página inicial de apresentação (foto grande, faixa de marcas, chamada de suporte, perguntas) sai.
- Ao abrir o site, o cliente já vê o sistema: barra de busca em destaque, botões de categoria e a grade de serviços com preço e botão Comprar em cada card (3 por linha no computador, 1 no celular).
- Abaixo da grade fica só um "Como funciona" curto: Escolha → Pague via PIX → Receba.
- O link "Loja" do menu passa a levar para essa mesma tela inicial (o endereço antigo /loja continua funcionando e redireciona para o início, com a categoria escolhida).
- Menu: "Início" e "Loja" viram um só item, "Serviços".

## Fica para os próximos passos (do arquivo que você enviou)
- Cores exatas do arquivo, cabeçalho com busca e saldo, categorias na lateral, área do cliente com saldo e recarga. Faço em seguida, depois de você aprovar este passo.

## Detalhes técnicos
- `src/routes/index.tsx`: passa a renderizar o catálogo (lógica atual de `loja.tsx`: busca, filtro por `category` na URL, ordenação, `OrderDialog` por `service`), com `validateSearch` e head próprio.
- `src/routes/loja.tsx`: vira redirect para `/` preservando `category`/`service`.
- `shell.tsx`: ajustar links do menu e rodapé.
- Atualizar `src/test/app-routing.test.tsx` se referenciar a página antiga.
