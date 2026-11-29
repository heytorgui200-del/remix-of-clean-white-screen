# Menu GPS da QuebrouFRP

## Conceito escolhido
Criar um menu que funcione como um GPS da loja: o cliente informa o que quer fazer e o site reduz milhares de serviços a poucas opções claras. O visual será diferente, mas a prioridade é encontrar rápido sem conhecer siglas ou códigos.

## Experiência nova
- **Cabeçalho mais limpo:** logotipo, busca em destaque, saldo, pedidos e conta. Os atalhos secundários ficam em um menu organizado, sem disputar espaço.
- **“O que você precisa?” no início da loja:** atalhos grandes por objetivo, como Desbloquear aparelho, Consultar aparelho, Alugar ferramenta, Créditos e ativações e Redes sociais. Os nomes e a ordem definitivos seguirão o PDF que você enviar.
- **Gaveta de categorias e ferramentas:** botão visível em todas as telas; abre um painel com pesquisa própria, grupos sanfonados, marcas/ferramentas e quantidade de serviços. No celular ocupa quase toda a tela para facilitar o toque; no computador abre ao lado do catálogo.
- **Busca inteligente:** encontra nome traduzido, nome original, ferramenta, marca e siglas conhecidas. Também aceita termos do cliente, como “Google” para FRP e “Buscar iPhone” para FMI, mostrando resultados agrupados em vez de uma lista confusa.
- **Memória de navegação:** atalhos para categorias e ferramentas vistas recentemente; favoritos podem ser marcados sem alterar o catálogo nem os pedidos.
- **Caminho sempre visível:** mostra Categoria → Ferramenta/Marca → filtros escolhidos, com botão para voltar ou limpar. O cliente nunca fica sem saber onde está.
- **Barra fixa no celular:** Loja, Buscar, Categorias e Pedidos sempre acessíveis. Saldo e conta continuam no cabeçalho. Assim, a lateral de categorias, que hoje some no celular, terá uma substituta completa.

## Como o PDF entra
- Usar o PDF como fonte da hierarquia, dos nomes e da ordem dos menus.
- Encaixar os serviços atuais nessa estrutura sem apagar categorias, alterar preços ou mudar o checkout.
- Se algum grupo do PDF misturar serviços incompatíveis, sinalizar antes de aplicar e propor a divisão mais clara.

## Detalhes técnicos
- Atualizar `src/components/store/shell.tsx` para o novo cabeçalho, gaveta e navegação móvel.
- Reorganizar a navegação do catálogo em `src/routes/index.tsx`, preservando os parâmetros atuais de URL (`category`, `brand`, `q`, `tipo`, `regiao` e `service`) para links existentes continuarem funcionando.
- Criar um componente separado para a gaveta de categorias e manter a busca/filtragem reutilizável.
- Definir os novos estilos com os tokens existentes em `src/styles.css`, inclusive modo escuro, foco por teclado e movimento reduzido.
- Não alterar banco, fornecedor, margens, pagamento ou envio de pedidos nesta etapa.

## Conferência antes de entregar
- Testar no celular de 432 px e no computador: abrir categorias, pesquisar ferramenta, escolher serviço, voltar e limpar filtros.
- Conferir busca por nome original, sigla e termo comum; teclado, leitores de tela e modo escuro.
- Abrir um serviço pelo menu novo e confirmar que o diálogo de compra continua correto.
- Rodar os testes existentes e conferir o build antes de concluir.
