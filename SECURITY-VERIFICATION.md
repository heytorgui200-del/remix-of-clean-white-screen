# Verificação das correções financeiras

## Aplicado
- Consultas de papel vinculadas ao próprio usuário ou ao serviço interno, sem checagem recursiva.
- Reserva atômica por conta antes de gerar PIX: cobrança pendente do mesmo valor reaproveitada por até 15 minutos, se não expirada; até 3 novas tentativas em 10 minutos. Falhas também consomem tentativa. Não substitui proteção volumétrica de borda.
- Despacho condicionado a pedido de carteira, não estornado, não demonstrativo e nunca submetido. A atualização condicional decide qual requisição pode enviar.
- Rejeições reconhecidas como não aceitação permitem estorno; timeout, resposta desconhecida e falha ao salvar confirmação não permitem estorno ou reenvio automático.
- Pedido sem confirmação por mais de dois minutos passa a exigir conferência quando o cliente consulta a situação. Sem número do fornecedor, não é possível buscar o resultado pela interface existente: exige confirmação do fornecedor. Não há promessa de resolução automática por prazo.
- Bloqueio no banco de reabertura de pedidos estornados e estornos durante envio incerto.
- Índice único para compra/estorno por pedido e extrato protegido contra alterações e exclusões.
- Comparações de assinatura/segredo com digests fixos; erros brutos de fornecedor não são exibidos nem gravados nos logs desses fluxos.

## Evidência
- 101 testes passaram, incluindo 15 novos testes de timeout, rejeição, pedido já enviado/estornado/demonstrativo, confirmação não persistida, PIX não pago, repetição após crédito e assinatura inválida.
- Conta comum autenticada na carteira: dados de outra conta ocultos em pedidos, carteira, extrato e PIX; alteração de saldo, ajuste administrativo e reserva interna de PIX negados; custo/margem ocultos e papel de outra conta não revelado.
- Painel apresentou “Acesso restrito” para a conta comum.
- Webhook sem segredo respondeu 401.
- Funções novas confirmadas no banco; scanner básico sem apontamentos. Achado profundo sobre enumeração de papéis corrigido e encerrado.

## Não comprovado
- Testes com mocks não comprovam concorrência real no PostgreSQL. Crédito simultâneo, duas compras simultâneas e estorno simultâneo precisam de teste transacional em ambiente isolado; não foram executados com dinheiro real.
- Geração e pagamento PIX de produção e entrega real dos dois fornecedores não foram exercitados. A loja continua em demonstração.
- Reconciliação automatizada sem referência exige recurso de busca/idempotência documentado pelos fornecedores, não disponível no contrato atual.
- Este trabalho aplica o plano aprovado; não certifica auditoria exaustiva OWASP/ASVS, criptografia de credenciais em repouso, histórico completo de segredos, URLs antigas de storage ou proteção volumétrica de borda.