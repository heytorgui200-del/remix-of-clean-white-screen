import { Link } from '@tanstack/react-router';
import { PageHeading } from '@/components/store/shared';

type Section = { title: string; items: string[] };
const UPDATED = '30 de novembro de 2026';

function LegalBody({ sections, intro }: { sections: Section[]; intro: string }) {
  return <section className="site-container page-section"><article className="legal-doc">
    <p className="legal-meta">Última atualização: {UPDATED}</p>
    <p>{intro}</p>
    {sections.map((s, i) => <section key={s.title}><h2>{i + 1}. {s.title}</h2>{s.items.map((t, j) => <p key={j}>{t}</p>)}</section>)}
    <p className="legal-meta">Veja também: <Link to="/termos">Termos de Uso</Link> · <Link to="/privacidade">Política de Privacidade</Link> · <Link to="/suporte">Suporte</Link></p>
  </article></section>;
}

const terms: Section[] = [
  { title: 'Quem somos e o que fazemos', items: [
    'A QuebrouFRP é uma plataforma digital de intermediação e revenda de serviços GSM prestados por fornecedores terceiros, nacionais e internacionais, por meio de integrações automáticas (API).',
    'A QuebrouFRP não possui laboratório, não recebe, não manipula e não acessa fisicamente aparelhos, e não executa por conta própria intervenções de hardware ou software. Atuamos exclusivamente repassando o pedido ao fornecedor e entregando o resultado retornado por ele.',
  ] },
  { title: 'Público destinado (B2B)', items: [
    'A plataforma é voltada a técnicos de reparação, assistências técnicas, oficinas e profissionais autônomos do setor de telefonia. Ao se cadastrar, o usuário declara atuar profissionalmente na área ou ser o legítimo proprietário do aparelho, e conhecer os riscos técnicos de procedimentos de software e firmware.',
  ] },
  { title: 'Maioridade', items: [
    'O uso é permitido somente a pessoas com 18 anos ou mais, plenamente capazes nos termos do art. 5º do Código Civil. Ao criar a conta o usuário declara, sob sua responsabilidade, ser maior de idade. Contas de menores identificadas serão encerradas.',
  ] },
  { title: 'Origem lícita dos aparelhos', items: [
    'O usuário declara, a cada pedido, que o aparelho é de sua propriedade ou que possui autorização expressa do proprietário (nota fiscal, ordem de serviço assinada ou documento equivalente), e que guardará esse comprovante.',
    'É proibido solicitar serviços para aparelhos com registro de roubo, furto, perda ou bloqueio por ordem judicial ou policial (incluindo bases CEMI/Anatel e GSMA). A declaração falsa pode configurar crime (art. 299 do Código Penal) e o uso de aparelho de origem ilícita pode configurar receptação (art. 180 do Código Penal), sendo a responsabilidade civil e criminal exclusiva de quem fez o pedido.',
    'É proibido utilizar os serviços para alterar ou adulterar o IMEI de aparelhos (Lei 9.472/1997) ou para acessar dispositivo alheio sem autorização (art. 154-A do Código Penal).',
  ] },
  { title: 'Cooperação com autoridades', items: [
    'Mantemos registros de acesso e de pedidos (conta, e-mail, IP, data/hora e dados do aparelho informados) conforme o Marco Civil da Internet (Lei 12.965/2014) e os forneceremos às autoridades competentes mediante requisição legal.',
    'Contas envolvidas em uso ilícito poderão ser suspensas ou encerradas, e o saldo poderá ficar retido enquanto houver determinação ou investigação oficial.',
  ] },
  { title: 'Saldo, pagamento e pedidos', items: [
    'Os pedidos são pagos exclusivamente com saldo da carteira, recarregado via PIX. O preço é o exibido no momento da compra e é registrado no pedido.',
    'Após o pagamento, o pedido é enviado automaticamente ao fornecedor e o resultado (código, acesso, login ou status) é exibido na página do pedido.',
  ] },
  { title: 'Reembolsos e arrependimento', items: [
    'Se o fornecedor recusar o pedido ou informar que o serviço não está disponível para o aparelho (status "Rejeitado" ou "Não encontrado"), o valor volta automaticamente para a carteira.',
    'Não há reembolso quando o serviço foi entregue ou executado, ou quando o usuário informou dados incorretos (IMEI, número de série, modelo, região, usuário da ferramenta). Por se tratar de serviço digital executado sob demanda e imediatamente após a solicitação do cliente, o pedido enviado ao fornecedor não pode ser cancelado.',
  ] },
  { title: 'Limitação de responsabilidade técnica', items: [
    'Os resultados dependem de fatores fora do nosso controle, como versão de sistema e patch de segurança do fabricante, estado da memória e da placa, conexão e procedimento do técnico. A QuebrouFRP não se responsabiliza por travamentos, perda de dados, rebloqueio ou danos decorrentes de procedimentos realizados pelo usuário.',
    'Prazos exibidos são estimativas informadas pelos fornecedores.',
  ] },
  { title: 'Conta e segurança', items: [
    'O usuário é responsável pela guarda da sua senha e por todos os pedidos feitos na sua conta. Acessos e credenciais entregues (como logins de ferramentas alugadas) são de uso pessoal e não podem ser revendidos ou compartilhados fora das regras do fornecedor.',
  ] },
  { title: 'Alterações e foro', items: [
    'Estes termos podem ser atualizados; a versão vigente fica sempre nesta página. Aplica-se a legislação brasileira.',
  ] },
];

const privacy: Section[] = [
  { title: 'Dados que coletamos', items: [
    'Cadastro: nome ou apelido, e-mail e senha (guardada de forma criptografada; nunca temos acesso a ela em texto). Se você entrar com o Google, recebemos seu nome e e-mail dessa conta.',
    'Pedidos: o serviço escolhido, os dados que você informa para executá-lo (IMEI, número de série, modelo, usuário da ferramenta), observações e o resultado entregue.',
    'Carteira: recargas, valores, comprovantes PIX enviados por você e movimentações de saldo. Não guardamos dados de cartão nem senhas bancárias.',
    'Registros de acesso: endereço IP, data e hora, guardados por no mínimo 6 meses, como exige o Marco Civil da Internet (Lei 12.965/2014).',
  ] },
  { title: 'Para que usamos', items: [
    'Executar e entregar os serviços contratados, manter seu saldo, prevenir fraudes, cumprir obrigações legais e atender o suporte (art. 7º, incisos II, V e VI da LGPD — Lei 13.709/2018).',
  ] },
  { title: 'Com quem compartilhamos', items: [
    'Os dados do aparelho necessários ao pedido são enviados ao fornecedor que executa o serviço, que pode estar fora do Brasil. Enviamos apenas o mínimo necessário para a execução.',
    'Usamos provedores de hospedagem e banco de dados para operar o site. Compartilhamos dados com autoridades somente mediante requisição legal.',
    'Não vendemos seus dados.',
  ] },
  { title: 'Estatísticas de visita e cookies', items: [
    'Usamos as estatísticas de visita da Lovable, nossa plataforma de hospedagem. Elas não usam cookies, não guardam nada no seu aparelho, não mantêm endereços IP e não identificam visitantes. A Lovable coleta esses dados para nós; a política de privacidade da Lovable (https://lovable.dev/privacy) explica como ela os trata.',
    'São registrados: páginas visitadas, de onde o visitante veio, país, navegador, sistema operacional e tipo de aparelho, tempo de permanência, velocidade de carregamento, erros e cliques. Os dados detalhados ficam guardados por 90 dias e os resumos diários por um ano.',
    'Registramos cliques e outras ações de todos os visitantes, exceto quando o navegador envia o sinal Global Privacy Control. Contamos estatísticas básicas de visita para todos os visitantes: páginas visitadas, tempo na página, velocidade e erros, sem cookies e sem identificar você.',
    'Nosso provedor de hospedagem define um cookie estritamente necessário, que garante que todas as páginas carregadas venham da mesma versão do site. Ele não contém informações sobre você e expira em até 7 dias.',
    'Ao entrar na sua conta, guardamos no seu navegador as informações de sessão que mantêm você conectado.',
  ] },
  { title: 'Seus direitos', items: [
    'Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados pelo suporte. Registros que a lei nos obriga a manter (como registros de acesso e de transações) serão guardados pelo prazo legal mesmo após a exclusão da conta.',
  ] },
  { title: 'Segurança', items: [
    'Comprovantes ficam em armazenamento privado, acessível apenas a você e à administração. Chaves de fornecedores ficam somente no servidor e nunca no navegador.',
  ] },
];

export function TermsPage() {
  return <><PageHeading eyebrow="Documento legal" title="Termos de Uso" description="Regras de uso da plataforma de intermediação de serviços GSM QuebrouFRP."/><LegalBody intro="Ao criar uma conta ou fazer um pedido você concorda com estes Termos. Leia com atenção." sections={terms}/></>;
}
export function PrivacyPage() {
  return <><PageHeading eyebrow="LGPD" title="Política de Privacidade" description="Quais dados tratamos, por quê, com quem compartilhamos e como exercer seus direitos."/><LegalBody intro="Esta política explica como a QuebrouFRP trata seus dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018)." sections={privacy}/></>;
}
