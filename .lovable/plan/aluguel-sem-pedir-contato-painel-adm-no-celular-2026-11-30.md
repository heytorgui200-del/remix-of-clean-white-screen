# Aluguel sem pedir contato + Painel ADM no celular

## 1. Entrega automática pela API (aluguel e demais serviços via API)
- Aluguel de ferramenta não pede nenhum dado ao cliente: paga com saldo, o pedido vai direto para a API e o acesso (login, senha, token ou link) aparece na tela do pedido.
- Exceção: recarga de conta já existente do cliente pede só o usuário/e-mail da conta na ferramenta.
- Remover de todo o site textos que falam em receber acesso por WhatsApp ou e-mail; WhatsApp fica só para os poucos serviços manuais.
- Limpar os serviços de aluguel já salvos que ainda pedem "Seu e-mail ou WhatsApp para receber o acesso".
- No ADM, tirar a opção pronta "contato"; ficam IMEI (15 dígitos), Número de série, ECID e Conta na ferramenta.

## 2. Painel ADM adaptado ao celular
- Abas em faixa deslizável numa linha só, botões tipo pílula com contagem.
- Serviços: no celular, cartões compactos (imagem, título, fornecedor, preço em destaque, liga/desliga e botão Editar que abre o formulário completo); no computador continua a tabela.
- Filtros em largura total; ações em lote numa barra recolhível que aparece ao marcar serviços.
- Pedidos, recargas e clientes: botões Aprovar/Recusar/Estornar/Salvar largos e fáceis de tocar; ajuste de saldo em linhas separadas.
- Formulários de duas colunas viram uma coluna no celular.
- Conferir no celular (375px) cada aba do ADM e uma compra de aluguel.

## Detalhes técnicos
- `inferFields` (gsm-mapping.ts): `aluguel-ferramentas` → `[]`, salvo títulos de recarga de conta própria → campo de conta.
- `serviceFields` (store.ts): em aluguel, descartar qualquer campo cujo rótulo indique contato/recebimento, mesmo vindo do banco.
- Limpeza de dados: UPDATE em `services.required_fields` removendo esses itens nos aluguéis (sem migração de esquema); a sincronização passa a não regravá-los.
- Revisar textos em order-dialog.tsx e pedido.$id.tsx.
- admin.tsx: remover preset `contato`; renderização condicional cartões/tabela por media query CSS (sem `useIsMobile` para evitar diferença no SSR); alvos de toque ≥ 44px em styles.css.
- Testes em order-fields.test.ts: aluguel sem contato, recarga pede conta, campos da API vencem.
