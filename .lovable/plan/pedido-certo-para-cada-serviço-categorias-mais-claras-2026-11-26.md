# Pedido certo para cada serviço + categorias mais claras

## O que descobri
O fornecedor (GSM Global Server) não informa quais dados cada serviço pede: tanto a lista quanto a ficha de cada serviço trazem só nome, preço, prazo, grupo e quantidade. Por isso hoje todo serviço de IMEI pede "IMEI", até o aluguel de ferramenta. O pedido sempre vai ao fornecedor por um campo único (o mesmo campo usado para o IMEI).

## O que vai mudar

1. **O formulário de compra pede o dado certo para cada tipo**
   - Aluguel de ferramenta: "Seu e-mail ou WhatsApp para receber o acesso" (o login chega na tela do pedido quando o fornecedor entregar). Sem IMEI.
   - Créditos / ativação de ferramenta: "Usuário ou e-mail da sua conta na ferramenta".
   - Serviços de aparelho: IMEI com 15 dígitos (com dica "disque *#06#"); "ECID" para serviços de ECID; "IMEI ou número de série" quando o serviço aceitar série.
   - O aviso "Confirmo que o aparelho é meu" só aparece em serviços de aparelho.
   - Quantidade aparece só quando o fornecedor permite mais de 1.
2. **Sincronizado com o fornecedor**: ao abrir a compra, o preço, o prazo e se o serviço ainda está ativo são conferidos na hora com o fornecedor. Se mudou ou saiu do ar, a pessoa é avisada antes de pagar.
3. **Quadro "Confira antes de comprar" mais claro**: mostra a categoria (Aluguel / Créditos / IMEI) e a ferramenta ou marca; tira "Tipo: Outros" e "Região: Global" quando não ajudam; explica o que a pessoa recebe (ex.: "Você recebe login e senha por 6 horas").
4. **Categorias mais dinâmicas na loja**
   - No topo, 3 abas grandes: Aluguel de ferramentas, Créditos de ferramentas, Serviços IMEI.
   - Dentro de cada uma, a lista lateral mostra só as ferramentas/marcas daquela aba, ordenadas pelas que têm mais serviços, com busca dentro da lista.
   - Filtros de tipo/região só aparecem em Serviços IMEI (onde fazem sentido).
   - "Outras ferramentas" é reduzido: serviços dessa sobra ganham a ferramenta reconhecida pelo nome sempre que possível.
5. **Painel admin**: na edição do serviço, um seletor "O que o cliente informa" (IMEI, série, ECID, conta da ferramenta, contato para acesso) para corrigir um serviço específico; a correção fica protegida contra a sincronização.
6. Reclassificar os 7.567 serviços já importados com as novas regras.

## Detalhes técnicos
- Nova função pura `inferFields(title, group, type)` em gsm-mapping.ts (com testes: aluguel não pede IMEI, créditos pede conta, ECID, série, IMEI 15 dígitos); usada em fetchImeiServices; respeita `locked_fields` (`required_fields`).
- Nova server fn pública `checkServiceLive(serviceId)` usando `GET /api/v1/services/{id}` via gateway (só IDs de IMEI; `srv-` usa a lista de servidor), comparando preço calculado e `is_active`; o preço cobrado continua vindo do banco (RPC place_order_v2).
- Dialog: campo de autorização condicional à categoria `servicos-imei`; QNT quando `max_qty > 1`.
- Loja (index.tsx): abas por categoria raiz, sidebar filtrada e com busca; filtros tipo/região condicionais.
- Rodar sincronização após o deploy para regravar campos e subcategorias.
