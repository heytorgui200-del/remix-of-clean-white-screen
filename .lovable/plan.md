# Tela de carregamento com logo e nome animados

Trocar o texto "Carregando a QuebrouFRP…" por uma tela de abertura com a marca.

## Como fica
- Centro da tela: o ícone do celular da QuebrouFRP pulsando suavemente, com um brilho azul girando em volta.
- Abaixo, o nome "Quebrou**FRP**" aparecendo letra por letra, com "FRP" em azul.
- Uma barrinha fina de progresso deslizando embaixo do nome.
- Some com um leve desbotar quando o site termina de carregar.
- Para quem prefere menos movimento no celular, mostra só o logo parado.

## Detalhes técnicos
- Novo componente BrandLoader em src/components/store/brand-loader.tsx, usado no fallback do Suspense em src/routes/__root.tsx.
- Animações só em CSS (keyframes em src/styles.css, tokens existentes), com prefers-reduced-motion.
- Conferir no celular (412px) com Playwright.
