# Loja GSM e FRP

- [x] Connect GSM Global Server freshly in the new workspace and verify app account access without placing orders.

- [x] Aplicar nome QuebrouFRP, perfis com nome e PIX demonstrativo sem cobrança real.
- [x] Criar identidade escura azul e verde e páginas Início, Loja, Como Funciona e Suporte.
- [x] Ativar armazenamento, acesso de clientes e administração protegida.
- [x] Criar catálogo editável, pedidos com observações e instruções de PIX.
- [x] Mostrar histórico e status; permitir envio e análise de comprovante.
- [x] Preparar ponto de integração comentado para GSM Services, sem chamar a API.
- [x] Validar fluxo de compra e visual em celular e desktop.
- [x] Manter PIX de teste e contatos sem dados reais, conforme solicitado.
- [x] Liberar administrador para heytor.gui200@gmail.com após confirmar o e-mail.
- [x] Visual claro igual à foto (fundo branco, catálogo denso com lateral de categorias) e carteira com saldo, recarga via PIX e pagamento com saldo.
- [x] Responder ao usuário qual é um bom próximo passo após o remix.
- [x] Sincronizar 294 serviços da GSMServices com cotação e margem; painel admin completo; envio automático de pedidos pagos com saldo.
- [ ] Envio real ao GSM Global Server: aguarda chave PIX real, desligar o modo demonstração e crédito no fornecedor (saldo consultado: US$ 0,00).
- [x] Conectar GSM Global Server com credencial segura e adaptar chamadas à documentação enviada.
- [x] Validar consulta de saldo e sincronização do catálogo sem realizar pedidos pagos; 3.677 serviços importados e listagem completa conferida.
- [x] Fase 1: importar IMEI + Servidor, tradução PT-BR, categorias, margens, sincronização a cada 6h e painel de revisão.
- [ ] Pedidos de serviços de servidor (fora da fase 1; checkout não alterado).
- [x] Analisar e importar a organização da planilha; hierarquia da bancada e assistente integrados.

# Revisão de navegação e design
- [x] Menu único em todas as telas e retorno claro nos pedidos e login.
- [x] Loja compacta, cards legíveis, busca e filtros consistentes.
- [x] Conta e pedido limpos, entrega copiável e atualização acessível.
- [x] Contraste dos temas, áreas de toque e camadas no celular.
- [x] Verificar navegação autenticada, celular e computador; executar testes.

Validação desta revisão: navegação e compra aberta com conta temporária, cinco larguras de tela, zero erros de execução e 55 testes aprovados. Não houve pagamento real, envio ao fornecedor nem validação de entrega real; as pendências de integração acima permanecem fora desta revisão visual.
- [x] Segunda API (Nova API) ligada: saldo, catálogo (274 serviços), campos por serviço, envio e status; margem 30% para ambas; imagens/logos; painel dividido.
- [ ] Primeira importação da Nova API: aguarda o admin tocar em "Sincronizar Nova API" (serviços entram inativos para revisão).
- [ ] Envio real pela Nova API: aguarda crédito no fornecedor (saldo atual US$ 0,00) e desligar o modo demonstração.
