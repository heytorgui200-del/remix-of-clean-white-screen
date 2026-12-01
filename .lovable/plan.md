# Cards de serviço maiores e animados + compra minimalista

## Cards de serviço (Início)
- Imagem/logo do serviço maior (ocupa o topo do card, quadrada e arredondada).
- Animações leves: card sobe um pouco e a imagem dá um zoom suave ao tocar/passar o dedo; entrada suave dos cards ao rolar a lista.
- Menos texto: só nome, tempo de entrega e preço; selos (Brasil, Técnico/Fácil) viram um único selo pequeno.

## Janela de compra (minimalista)
- Topo: imagem maior do serviço, nome e preço grande — só isso.
- Uma linha pequena com tipo e tempo de entrega (some a linha de categoria e os selos "ao vivo").
- "Detalhes e requisitos" e "Adicionar observação" ficam recolhidos num único link "Mais detalhes".
- Só os campos que a API pede, e o botão único de pagar/liberar acesso.
- Rodapé de uma linha: saldo e quanto sobra.
- Avisos (serviço pausado, nome pouco claro) continuam aparecendo quando necessários.

## O que não muda
- Regras de campos por serviço, preço, saldo, PIX e envio para as APIs.

## Detalhes técnicos
- src/routes/index.tsx (ServiceCard), src/components/store/order-dialog.tsx (só marcação/exibição), classes .catalog-card* e .sheet-* em src/styles.css; animações em CSS com prefers-reduced-motion.
- Conferir no celular (412px) com Playwright, abrindo a janela de compra.
