// Gerado a partir da planilha catalogo_gsm_classificado (classificação técnica + glossário).
export type GuideProfile = { area: string; sub: string; what: string; check: string; problem: string; tech: boolean };
export const guideProfiles: GuideProfile[] = [
{
"area": "Rede e operadora",
"sub": "Código / desbloqueio de SIM / operadora",
"what": "Serviço ligado à liberação de rede, SIM, região ou elegibilidade de operadora. Pode ser código NCK/MCK, consulta ou processo remoto; não remove FRP/MDM.",
"check": "Operadora original; país; modelo/variante; estado clean/unpaid/blacklist; código ou serviço remoto; compatibilidade com a rede de destino.",
"problem": "operadora",
"tech": false
},
{
"area": "Apple",
"sub": "iCloud / ativação / código de tela",
"what": "Serviço anunciado para bloqueio de ativação, conta/Buscar, tela Hello ou código de tela em iPhone/iPad/Mac. Não é FRP Android; confirme exatamente o que fica funcional.",
"check": "Modelo e versão iOS/macOS; estado do iCloud/Buscar/MDM; com ou sem sinal; Wi‑Fi ou celular; permanência após reinicializar/atualizar; autorização do titular.",
"problem": "icloud",
"tech": false
},
{
"area": "Apple",
"sub": "MDM / gerenciamento empresarial",
"what": "Serviço ligado ao gerenciamento empresarial (MDM) em dispositivos Apple. O nome não confirma se é consulta, remoção ou contorno; exige autorização do administrador/proprietário.",
"check": "Confirmar administrador/empresa/financiadora; estado de pagamento; liberação oficial; se é consulta ou remoção; se a mudança é permanente.",
"problem": "mdm",
"tech": false
},
{
"area": "Apple",
"sub": "Outros serviços Apple",
"what": "Serviço específico do ecossistema Apple. O título sozinho não permite determinar o resultado ou os requisitos.",
"check": "Modelo e versão iOS/macOS; estado do iCloud/Buscar/MDM; com ou sem sinal; Wi‑Fi ou celular; permanência após reinicializar/atualizar; autorização do titular.",
"problem": "outros",
"tech": false
},
{
"area": "Ferramentas e créditos",
"sub": "Aluguel de ferramenta / acesso remoto",
"what": "Aluguel temporário de acesso a programa, box ou servidor. Conferir horas/dias, login, limite de sessões e método de acesso.",
"check": "Duração; quantidade de créditos; conta nova ou existente; compatibilidade; limite de sessões; acesso remoto; política de reembolso.",
"problem": "aluguel",
"tech": true
},
{
"area": "IMEI e consultas",
"sub": "Blacklist / status / identificação",
"what": "Consulta de IMEI, serial, ESN, MEID, garantia, origem ou status de bloqueio, conforme o serviço. 'Clean' não deve ser entendido como garantia permanente.",
"check": "Qual base é consultada; data da consulta; campos retornados; legitimidade do acesso a dados do titular; não presumir que uma consulta substitui a liberação da operadora.",
"problem": "consulta",
"tech": false
},
{
"area": "Android",
"sub": "Conta Xiaomi / Mi Account",
"what": "Serviço relacionado à Conta Mi/Mi Cloud ou bloqueio de ativação Xiaomi. Não confundir com FRP da Conta Google.",
"check": "Solicitar a descrição completa ao fornecedor: finalidade, modelos compatíveis, pré-requisitos, resultado esperado, prazo real e política de reembolso.",
"problem": "conta-mi",
"tech": false
},
{
"area": "Rede e operadora",
"sub": "Desbloqueio — tipo não especificado",
"what": "O nome informa apenas 'unlock' (desbloqueio), sem deixar claro se é rede, região, conta ou outro bloqueio. Confirmar antes de comprar.",
"check": "Solicitar a descrição completa ao fornecedor: finalidade, modelos compatíveis, pré-requisitos, resultado esperado, prazo real e política de reembolso.",
"problem": "operadora",
"tech": false
},
{
"area": "Revisar com fornecedor",
"sub": "Nome insuficiente para classificar",
"what": "O título não revela com segurança a operação. Não vou adivinhar: pedir descrição oficial, compatibilidade, requisitos e resultado esperado ao fornecedor.",
"check": "Solicitar a descrição completa ao fornecedor: finalidade, modelos compatíveis, pré-requisitos, resultado esperado, prazo real e política de reembolso.",
"problem": "outros",
"tech": false
},
{
"area": "Apple",
"sub": "Consulta / relatório / status",
"what": "Consulta de informações do aparelho Apple, como IMEI/serial, operadora, garantia, histórico ou status de conta, conforme o nome. Relatórios podem conter dados pessoais.",
"check": "Modelo e versão iOS/macOS; estado do iCloud/Buscar/MDM; com ou sem sinal; Wi‑Fi ou celular; permanência após reinicializar/atualizar; autorização do titular.",
"problem": "consulta",
"tech": false
},
{
"area": "Apple",
"sub": "Dados de proprietário / associação",
"what": "Consulta que promete associar identificadores do dispositivo Apple a informações de titular. Pode envolver dados pessoais; use somente com base legal e autorização.",
"check": "Modelo e versão iOS/macOS; estado do iCloud/Buscar/MDM; com ou sem sinal; Wi‑Fi ou celular; permanência após reinicializar/atualizar; autorização do titular.",
"problem": "consulta",
"tech": false
},
{
"area": "Software e manutenção",
"sub": "Arquivos / firmware",
"what": "Download ou fornecimento de arquivos de software, firmware, ROM, dump ou root conforme a descrição. Verificar variante e procedência.",
"check": "Solicitar a descrição completa ao fornecedor: finalidade, modelos compatíveis, pré-requisitos, resultado esperado, prazo real e política de reembolso.",
"problem": "software",
"tech": true
},
{
"area": "Software e manutenção",
"sub": "Firmware / ROM / dump / root",
"what": "Arquivo ou serviço relacionado a reinstalação, leitura, gravação ou modificação do software do aparelho. Exige modelo/variante e build corretos.",
"check": "Código exato do modelo/variante; região; build; chipset; tipo de arquivo; autenticação exigida; risco de apagar dados ou inutilizar o aparelho.",
"problem": "software",
"tech": true
},
{
"area": "IMEI e consultas",
"sub": "Dados de titular / associação (sensível)",
"what": "Consulta que promete associar IMEI, número ou conta a dados de titular. Envolve dados pessoais; somente use com finalidade legítima, autorização e base legal.",
"check": "Qual base é consultada; data da consulta; campos retornados; legitimidade do acesso a dados do titular; não presumir que uma consulta substitui a liberação da operadora.",
"problem": "consulta",
"tech": false
},
{
"area": "Apple",
"sub": "Desbloqueio de operadora/região",
"what": "Serviço anunciado para liberar restrição de operadora ou região em dispositivo Apple; não significa remover iCloud.",
"check": "Operadora original; país; modelo/variante; estado clean/unpaid/blacklist; código ou serviço remoto; compatibilidade com a rede de destino.",
"problem": "operadora",
"tech": false
},
{
"area": "Android",
"sub": "Bloqueio financeiro / app de pagamento",
"what": "Serviço ligado a bloqueio de aparelho financiado ou aplicativo de pagamento. Não é o mesmo que FRP nem desbloqueio de operadora; requer comprovação de quitação/liberação.",
"check": "Confirmar administrador/empresa/financiadora; estado de pagamento; liberação oficial; se é consulta ou remoção; se a mudança é permanente.",
"problem": "mdm",
"tech": false
},
{
"area": "Ferramentas e créditos",
"sub": "Ferramenta Apple / licença",
"what": "Acesso, licença ou crédito de ferramenta voltada a dispositivos Apple; não é necessariamente uma execução de desbloqueio.",
"check": "Duração; quantidade de créditos; conta nova ou existente; compatibilidade; limite de sessões; acesso remoto; política de reembolso.",
"problem": "creditos",
"tech": true
},
{
"area": "Software e manutenção",
"sub": "Modos de serviço / reparo de software",
"what": "Serviço ligado a modo de comunicação, chipset ou manutenção de baixo nível (ex.: ADB, Fastboot, EDL, BROM/Preloader). O título não garante compatibilidade.",
"check": "Código exato do modelo/variante; região; build; chipset; tipo de arquivo; autenticação exigida; risco de apagar dados ou inutilizar o aparelho.",
"problem": "software",
"tech": true
},
{
"area": "Android",
"sub": "MDM / gerenciamento empresarial",
"what": "Serviço anunciado para consultar, remover ou contornar gerenciamento empresarial. Só deve ser tratado com autorização da organização ou administrador responsável.",
"check": "Confirmar administrador/empresa/financiadora; estado de pagamento; liberação oficial; se é consulta ou remoção; se a mudança é permanente.",
"problem": "mdm",
"tech": false
},
{
"area": "Serviços digitais",
"sub": "Assinaturas / cartões / recargas",
"what": "Produto digital, assinatura, crédito ou recarga não relacionado diretamente a desbloqueio de celular.",
"check": "País/região da conta; validade; quantidade de dispositivos; forma de ativação; política de troca/reembolso.",
"problem": "digitais",
"tech": false
},
{
"area": "Outros serviços",
"sub": "Consultas / documentos / serviços externos",
"what": "Serviço externo ao reparo comum de celular. A descrição é insuficiente para validar finalidade, legitimidade ou procedência.",
"check": "Solicitar a descrição completa ao fornecedor: finalidade, modelos compatíveis, pré-requisitos, resultado esperado, prazo real e política de reembolso.",
"problem": "consulta",
"tech": false
},
{
"area": "Ferramentas e créditos",
"sub": "Créditos / licença / ativação",
"what": "Crédito, licença ou ativação para usar uma ferramenta ou serviço. Não é necessariamente um desbloqueio executado diretamente.",
"check": "Duração; quantidade de créditos; conta nova ou existente; compatibilidade; limite de sessões; acesso remoto; política de reembolso.",
"problem": "creditos",
"tech": true
},
{
"area": "Android",
"sub": "MDM / KG / bloqueio financeiro — consulta",
"what": "Consulta de estado de gerenciamento corporativo ou bloqueio financeiro (ex.: Knox Guard). O resultado depende da base consultada.",
"check": "Confirmar administrador/empresa/financiadora; estado de pagamento; liberação oficial; se é consulta ou remoção; se a mudança é permanente.",
"problem": "mdm",
"tech": false
},
{
"area": "Android",
"sub": "FRP / verificação da Conta Google",
"what": "Serviço anunciado para tratar a proteção FRP (verificação da Conta Google após reset). Confirmar marca, modelo, versão do Android e autorização do dono.",
"check": "Marca/modelo exatos; versão Android e patch de segurança; chipset; conexão USB ou remota; o que funciona depois do serviço; autorização do proprietário.",
"problem": "conta-google",
"tech": false
},
{
"area": "IMEI e consultas",
"sub": "Reparo de identificador / IMEI",
"what": "O catálogo anuncia uma operação de reparo de identificador. O nome não explica o método; não é uma simples consulta de blacklist e exige avaliação de conformidade legal.",
"check": "Qual base é consultada; data da consulta; campos retornados; legitimidade do acesso a dados do titular; não presumir que uma consulta substitui a liberação da operadora.",
"problem": "software",
"tech": true
},
{
"area": "Software e manutenção",
"sub": "Ferramentas / créditos de reparo",
"what": "Crédito, licença ou acesso a ferramenta voltada a flash, reparo ou manutenção de software. Verifique duração, saldo e plataforma suportada.",
"check": "Duração; quantidade de créditos; conta nova ou existente; compatibilidade; limite de sessões; acesso remoto; política de reembolso.",
"problem": "creditos",
"tech": true
},
{
"area": "Android",
"sub": "FRP / consulta de status",
"what": "Consulta relacionada à proteção FRP ou ao estado de cadastro Google. Não é necessariamente remoção do bloqueio.",
"check": "Marca/modelo exatos; versão Android e patch de segurança; chipset; conexão USB ou remota; o que funciona depois do serviço; autorização do proprietário.",
"problem": "conta-google",
"tech": false
}
];
export type GlossaryTerm = { term: string; pt: string; what: string; not_: string };
export const glossary: GlossaryTerm[] = [
{
"term": "Bypass",
"pt": "Contorno de uma etapa/restrição",
"what": "Termo de oficina para uma solução que contorna uma tela, verificação ou restrição. Não prova que o bloqueio original foi removido, que a solução é permanente ou que todas as funções continuarão ativas.",
"not_": "Remoção definitiva / desbloqueio oficial"
},
{
"term": "FRP",
"pt": "Factory Reset Protection — Proteção contra restauração não autorizada",
"what": "Proteção Android vinculada a uma Conta Google previamente sincronizada. Após certos resets, o aparelho exige validação de uma conta autorizada para concluir a configuração.",
"not_": "Senha da tela; MDM; bloqueio de operadora"
},
{
"term": "MDM",
"pt": "Mobile Device Management — Gerenciamento de dispositivos móveis",
"what": "Sistema usado por empresas/organizações para aplicar políticas, controlar apps, bloquear, localizar ou apagar dispositivos administrados.",
"not_": "FRP; Knox Guard; bloqueio SIM"
},
{
"term": "Knox Guard / KG",
"pt": "Proteção/gestão Samsung Knox",
"what": "Serviço Samsung de gestão e proteção de aparelhos, usado por operadoras, revendedores e parceiros financeiros; pode aplicar restrições e bloqueio remoto.",
"not_": "FRP Google; MDM genérico; SIM Lock"
},
{
"term": "PayJoy / MacroPay",
"pt": "Bloqueio associado a financiamento/pagamento",
"what": "Nomes de soluções de financiamento/pagamento que aparecem no catálogo ligados a restrições de aparelho. Confirmar a empresa, quitação e procedimento oficial de liberação.",
"not_": "FRP; MDM corporativo; bloqueio de operadora"
},
{
"term": "Mi Account / Mi Cloud",
"pt": "Conta Xiaomi / nuvem Xiaomi",
"what": "Conta e serviço de ativação/segurança do ecossistema Xiaomi. Não é a Conta Google usada pelo FRP.",
"not_": "FRP; bloqueio SIM"
},
{
"term": "ADB",
"pt": "Android Debug Bridge",
"what": "Ferramenta oficial de comunicação entre computador e Android para depuração, instalação de apps e comandos. A conexão depende do estado do aparelho e das autorizações/configurações.",
"not_": "Fastboot; EDL"
},
{
"term": "Fastboot",
"pt": "Modo/protocolo do bootloader",
"what": "Interface de comunicação com o bootloader, normalmente usada para consultar variáveis e gravar imagens/partições compatíveis.",
"not_": "ADB; EDL; modo Download Samsung"
},
{
"term": "Bootloader",
"pt": "Carregador de inicialização",
"what": "Programa de baixo nível que inicia o sistema. Quando bloqueado, restringe a gravação de determinadas imagens; desbloqueá-lo pode apagar dados e reduzir proteções.",
"not_": "FRP; senha de tela"
},
{
"term": "EDL",
"pt": "Emergency Download Mode — Modo de download de emergência",
"what": "Modo de serviço em aparelhos com chipset Qualcomm, usado em recuperação/gravação de firmware em baixo nível. A disponibilidade e a autorização variam conforme o modelo.",
"not_": "Fastboot; Recovery; ADB"
},
{
"term": "BROM",
"pt": "Boot ROM — ROM de inicialização",
"what": "Código inicial gravado no chipset MediaTek, usado em uma etapa muito baixa da inicialização e em protocolos de serviço.",
"not_": "Firmware Android; Fastboot"
},
{
"term": "DA / Download Agent",
"pt": "Agente de download",
"what": "Código carregado no fluxo de serviço MediaTek para habilitar operações de leitura/gravação e comunicação com a memória do aparelho. A aceitação depende da segurança do modelo.",
"not_": "Firmware; driver USB"
},
{
"term": "FDL",
"pt": "First Download Loader (termo Unisoc)",
"what": "Em serviços Unisoc/Spreadtrum, normalmente designa estágios de carregador usados no modo de download. O fornecedor pode usar a sigla de forma específica; confirme o modelo e o pacote.",
"not_": "DA MediaTek; EDL Qualcomm"
},
{
"term": "Qualcomm / QCOM",
"pt": "Família de chipsets Qualcomm",
"what": "Indica que o serviço foi desenhado para aparelhos com plataforma Qualcomm/Snapdragon. Não significa que funcione em todas as marcas/modelos Qualcomm.",
"not_": "MediaTek / MTK; Unisoc / SPD"
},
{
"term": "MediaTek / MTK",
"pt": "Família de chipsets MediaTek",
"what": "Indica plataforma MediaTek. Alguns títulos ainda especificam BROM, Preloader, DA ou Auth porque o caminho de serviço muda por geração e segurança.",
"not_": "Qualcomm / QCOM; Unisoc / SPD"
},
{
"term": "Unisoc / Spreadtrum / SPD",
"pt": "Família de chipsets Unisoc",
"what": "Família de processadores encontrada em diversos modelos de entrada; no catálogo, SPD/Spreadtrum pode aparecer em serviços de flash/download.",
"not_": "MediaTek; Qualcomm"
},
{
"term": "Auth / Auth Flash",
"pt": "Autorização de serviço / gravação autenticada",
"what": "Indica que a operação pode depender de uma credencial, sessão, arquivo autorizado ou servidor do fabricante/ferramenta para executar operações protegidas.",
"not_": "Crédito de ferramenta; firmware comum"
},
{
"term": "Firmware",
"pt": "Software de fábrica do aparelho",
"what": "Pacote de software destinado a uma variante específica: sistema, componentes e imagens do dispositivo. A versão/região/modelo precisam corresponder.",
"not_": "App; backup pessoal; ROM customizada"
},
{
"term": "ROM",
"pt": "Imagem/pacote do sistema",
"what": "No uso de assistência, costuma significar o pacote do sistema Android que será instalado ou analisado. O nome sozinho não mostra se é stock, customizada ou de engenharia.",
"not_": "Memória ROM física; firmware completo"
},
{
"term": "Flash / Flashing",
"pt": "Gravação de software na memória",
"what": "Processo de gravar firmware ou partições no armazenamento do aparelho. Pode apagar dados e, com arquivo incorreto, causar falha de inicialização.",
"not_": "Reset de fábrica; atualização OTA"
},
{
"term": "Dump",
"pt": "Extração/cópia de dados ou partições",
"what": "Arquivo obtido pela leitura de uma memória ou de partições. É necessário saber exatamente o que foi extraído e de qual variante.",
"not_": "Firmware completo; backup completo garantido"
},
{
"term": "Root",
"pt": "Acesso de superusuário",
"what": "Permissão administrativa elevada no Android. Não é sinônimo de desbloquear bootloader, remover FRP ou liberar rede.",
"not_": "Bootloader unlock; FRP bypass"
},
{
"term": "EFS",
"pt": "Área/partição de dados de rádio (em alguns modelos)",
"what": "Em certas plataformas, é uma área sensível com dados de configuração e identidade de rádio. Operações de leitura/gravação precisam de backup e compatibilidade específica.",
"not_": "Pasta comum; firmware genérico"
},
{
"term": "IMEI",
"pt": "Identificador internacional de equipamento móvel",
"what": "Identificador do aparelho celular usado pelas redes. A consulta pode retornar status de bloqueio; não é a mesma coisa que número de série ou número da linha.",
"not_": "Número de telefone; serial"
},
{
"term": "Blacklist",
"pt": "Lista de bloqueio de identificadores",
"what": "Lista em que IMEI/MEID/ESN podem ser sinalizados como perdidos, roubados ou inelegíveis para uso em redes, conforme a base consultada. Um resultado limpo não prova status em todas as operadoras.",
"not_": "FRP; MDM; SIM Lock"
},
{
"term": "NCK",
"pt": "Network Control Key — Código de desbloqueio de rede",
"what": "Código usado para remover a restrição de rede/SIM de uma operadora, quando o aparelho aceita desbloqueio por código.",
"not_": "FRP; MDM; senha da tela"
},
{
"term": "MCK",
"pt": "Master/Defreeze Code — Código de desbloqueio de emergência",
"what": "Em alguns aparelhos, código de desbloqueio/descongelamento usado quando o contador de tentativas do NCK foi esgotado ou o aparelho ficou bloqueado para novas tentativas. A nomenclatura varia entre fabricantes.",
"not_": "NCK normal; código PIN do SIM"
},
{
"term": "SIM Lock / Network Lock",
"pt": "Bloqueio de operadora",
"what": "Restrição que impede o aparelho de funcionar com SIM de determinadas redes. A liberação oficial costuma depender da operadora e das condições do contrato.",
"not_": "Blacklist de IMEI; FRP"
},
{
"term": "Region Lock",
"pt": "Bloqueio regional",
"what": "Restrição associada a região/mercado ou política regional do aparelho. Não é automaticamente o mesmo que SIM Lock ou conta Google.",
"not_": "FRP; MDM; bloqueio financeiro"
},
{
"term": "Hello Screen",
"pt": "Tela inicial de ativação Apple",
"what": "Nome comum para a tela de boas-vindas/configuração de iPhone/iPad. No contexto de serviços Apple, pode estar associada ao Activation Lock.",
"not_": "FRP Android; senha de tela"
},
{
"term": "Passcode",
"pt": "Código de desbloqueio da tela Apple",
"what": "Senha/PIN que protege a tela do iPhone/iPad. Não é a senha do Apple Account/iCloud.",
"not_": "Apple ID; FRP; SIM PIN"
},
{
"term": "FMI",
"pt": "Find My iPhone — Buscar",
"what": "Referência ao recurso Buscar/Find My e ao status relacionado à proteção de ativação Apple. 'FMI ON/OFF' indica estado do recurso conforme a consulta do fornecedor.",
"not_": "FRP Android; MDM Apple"
},
{
"term": "Ramdisk",
"pt": "Disco temporário carregado na memória RAM",
"what": "Ambiente temporário em memória utilizado por certas ferramentas e fluxos técnicos. No catálogo, aparece principalmente em serviços Apple para modelos/versões específicos.",
"not_": "Firmware completo; ROM instalada"
},
{
"term": "With Signal / Full Signal",
"pt": "Com sinal de rede celular",
"what": "No contexto do catálogo Apple, indica que o fornecedor afirma incluir funcionalidade celular. Confirme chamadas, SMS, dados, SIM/eSIM e compatibilidade real.",
"not_": "Wi‑Fi only; no signal"
},
{
"term": "No Signal / Wi‑Fi Only",
"pt": "Sem serviço celular / somente Wi‑Fi",
"what": "Indica limitação de rede celular em alguns serviços Apple; pode permitir uso por Wi‑Fi sem chamadas/dados móveis. Confirmar detalhes antes da compra.",
"not_": "Desbloqueio de operadora"
},
{
"term": "Owner Info",
"pt": "Informações do titular",
"what": "Nome de serviço para consultas que prometem dados associados ao proprietário/conta/linha. Pode envolver informações pessoais e exige base legal e autorização.",
"not_": "Consulta básica de IMEI"
},
{
"term": "Tool Rent / Access Rent",
"pt": "Aluguel de ferramenta",
"what": "Acesso temporário a um programa, box ou servidor, normalmente por horas ou dias; pode exigir login remoto ou usuário já cadastrado.",
"not_": "Compra permanente de licença"
},
{
"term": "Credits",
"pt": "Créditos de uso",
"what": "Saldo consumido por uma ferramenta/serviço. Comprar crédito não significa que o procedimento já foi executado.",
"not_": "Serviço concluído; licença ilimitada"
},
{
"term": "Direct Source / Semi Premium / Premium",
"pt": "Rótulos comerciais do fornecedor",
"what": "Classificações internas de origem, velocidade ou nível do serviço. Não são padrões técnicos universais e não comprovam taxa de sucesso ou reembolso.",
"not_": "Garantia oficial; sucesso 100%"
},
{
"term": "Instant",
"pt": "Prazo indicado pela API",
"what": "É o prazo que o PDF mostra na coluna de entrega. Alguns nomes de serviço mencionam prazos próprios em horas/dias; confirme o SLA real com o fornecedor.",
"not_": "Garantia de resolução instantânea"
},
{
"term": "CPID",
"pt": "Sigla não explicada no catálogo",
"what": "A lista usa CPID em serviços de Samsung/Xiaomi ligados a reparo ou desbloqueio, mas não explica a sigla nem o método. Deve ficar como termo do fornecedor até haver documentação.",
"not_": "Não expandir a sigla por suposição"
},
{
"term": "Open Menu",
"pt": "Acesso ao menu/interface do aparelho",
"what": "Rótulo comercial comum em serviços Apple. Pode indicar acesso à interface após uma etapa de ativação, mas não significa automaticamente que o Buscar/Activation Lock foi desativado ou que o serviço é permanente.",
"not_": "FMI OFF / remoção completa do Activation Lock"
},
{
"term": "Checker / Check",
"pt": "Consulta / verificação",
"what": "Normalmente indica que o serviço consulta uma condição (FRP, MDM, blacklist, garantia, operadora etc.). Não presumir que ele remove o bloqueio.",
"not_": "Remove / Unlock / Bypass"
},
{
"term": "SN / Serial Number",
"pt": "Número de série",
"what": "Identificador de fabricação do aparelho. Algumas consultas aceitam IMEI ou número de série, mas eles não são o mesmo identificador.",
"not_": "IMEI; número de telefone"
},
{
"term": "Via USB / USB Redirector",
"pt": "Conexão USB local ou redirecionada",
"what": "Indica que a ferramenta precisa se comunicar com o aparelho por USB. 'USB Redirector' pode indicar compartilhamento da conexão USB com uma sessão remota; confirmar como será o atendimento.",
"not_": "Serviço por IMEI; serviço totalmente remoto sem conexão física"
},
{
"term": "Jailbreak",
"pt": "Modificação do ambiente iOS",
"what": "Termo Apple para modificar restrições do sistema e permitir operações que normalmente não são permitidas. Não é sinônimo de FRP, MDM ou desbloqueio de operadora.",
"not_": "Root Android; iCloud OFF"
},
{
"term": "No Jailbreak / Without JB",
"pt": "Sem necessidade de jailbreak",
"what": "Indica que o fornecedor afirma executar o serviço sem exigir jailbreak. Isso não informa, por si só, se o serviço é permanente ou quais funções permanecem.",
"not_": "Sem computador; sem conexão USB; FMI OFF"
},
{
"term": "Reset / Factory Reset",
"pt": "Restauração de fábrica",
"what": "Apaga os dados e restaura configurações de fábrica. Não garante a remoção de FRP, MDM, KG ou bloqueios de conta; alguns deles continuam após o reset.",
"not_": "Desbloqueio de conta; flash de firmware"
}
];
