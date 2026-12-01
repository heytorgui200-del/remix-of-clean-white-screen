# Organizar o final do site

Deixar o rodapé mais limpo e organizado, sem mexer no menu de baixo nem na compra.

## O que muda
- Logo e frase curta no topo do rodapé, com um botão "Falar com suporte".
- Links em 2 colunas com título: **Loja** (Início, Carteira, Como funciona, Suporte) e **Legal** (Termos de Uso, Privacidade). "Administração" só aparece para o administrador.
- Selos lado a lado em pequenos cartões: "PIX e Carteira", "Para técnicos +18", "Entrega no site".
- Linha final curta: © 2026 QuebrouFRP, e aviso de demonstração só como selo pequeno (some o texto repetido).
- Aviso amarelo de demonstração no fim da lista vira uma faixa mais discreta e o botão "Mostrar mais" fica com largura total e mais destaque.
- Espaço extra no fim para nada ficar escondido atrás do menu de baixo.

## Detalhes técnicos
- Editar o footer em src/components/store/shell.tsx e classes .site-footer/.footer-* em src/styles.css (tokens existentes).
- Conferir no celular (412px) com Playwright.
