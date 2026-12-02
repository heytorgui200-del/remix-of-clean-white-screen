import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { MessageCircle, Plus, Send, ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { listTickets, getTicketMessages, openTicket, replyTicket, setTicketStatus } from '@/lib/support.functions';

const statusText: Record<string, string> = { aberto: 'Aguardando resposta', respondido: 'Respondido', fechado: 'Fechado' };
const fmt = (d: string) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function SupportTickets({ admin = false }: { admin?: boolean }) {
  const qc = useQueryClient();
  const list = useServerFn(listTickets);
  const { data, isLoading, error } = useQuery({ queryKey: ['tickets'], queryFn: () => list(), refetchInterval: 30_000 });
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<'abertos' | 'todos'>('abertos');
  const tickets = (data?.tickets ?? []).filter(t => !admin || filter === 'todos' || t.status !== 'fechado');
  const current = data?.tickets.find(t => t.id === selected);
  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando chamados…</p>;
  if (error) return <p role="alert" className="form-error">Não foi possível carregar os chamados.</p>;
  if (current) return <TicketThread ticket={current} admin={!!data?.isAdmin && admin} onBack={() => setSelected(null)} />;
  if (creating) return <NewTicket onDone={id => { setCreating(false); void qc.invalidateQueries({ queryKey: ['tickets'] }); setSelected(id); }} onCancel={() => setCreating(false)} />;
  return <div className="grid gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold m-0">{admin ? 'Chamados de clientes' : 'Meus chamados'}</h2>
      {admin ? <select aria-label="Filtrar chamados" className="text-xs w-auto" value={filter} onChange={e => setFilter(e.target.value as 'abertos' | 'todos')}><option value="abertos">Em aberto</option><option value="todos">Todos</option></select>
        : <Button onClick={() => setCreating(true)}><Plus />Abrir chamado</Button>}
    </div>
    {tickets.length ? tickets.map(t => <button key={t.id} type="button" onClick={() => setSelected(t.id)} className="order-item text-left w-full grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
      <div className="min-w-0"><span className="order-code">{t.code}</span><h3 className="truncate">{t.subject}</h3><p>{fmt(t.updated_at)}{t.order_code ? ` · Pedido ${t.order_code}` : ''}{admin && t.whatsapp ? ` · WhatsApp ${t.whatsapp}` : ''}</p></div>
      <span className={`order-status ${t.status === 'fechado' ? 'concluido' : t.status === 'respondido' ? 'em_andamento' : 'aguardando_pagamento'}`}>{admin && t.status === 'aberto' ? 'Precisa responder' : statusText[t.status]}</span>
    </button>) : <div className="empty-state"><MessageCircle /><h2>Nenhum chamado</h2><p>{admin ? 'Quando um cliente abrir um chamado, ele aparece aqui.' : 'Abra um chamado e responderemos por aqui.'}</p></div>}
  </div>;
}

function NewTicket({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const open = useServerFn(openTicket);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr('');
    try { const t = await open({ data: { subject: String(f.get('subject')), body: String(f.get('body')), whatsapp: String(f.get('whatsapp') || '') || undefined, orderCode: String(f.get('order') || '') || undefined } }); onDone(t.id); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Não foi possível abrir o chamado.'); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="grid gap-3">
    <Button type="button" variant="link" className="back-link justify-self-start" onClick={onCancel}><ArrowLeft />Voltar</Button>
    <div className="form-field"><label htmlFor="t-subject">Assunto</label><input id="t-subject" name="subject" required minLength={3} maxLength={120} placeholder="Ex.: Meu pedido não chegou" /></div>
    <div className="form-field"><label htmlFor="t-order">Código do pedido (opcional)</label><input id="t-order" name="order" maxLength={40} placeholder="QFRP-..." /></div>
    <div className="form-field"><label htmlFor="t-body">Descreva o problema</label><textarea id="t-body" name="body" required maxLength={4000} rows={5} /></div>
    <div className="form-field"><label htmlFor="t-wa">WhatsApp (opcional)</label><input id="t-wa" name="whatsapp" inputMode="tel" maxLength={25} placeholder="DDD + número" /><p className="text-xs text-muted-foreground mt-1">Só usamos se precisarmos falar com você fora daqui.</p></div>
    {err && <p role="alert" className="form-error">{err}</p>}
    <Button type="submit" disabled={busy}><Send />{busy ? 'Enviando…' : 'Enviar chamado'}</Button>
  </form>;
}

type Ticket = Awaited<ReturnType<typeof listTickets>>['tickets'][number];
function TicketThread({ ticket, admin, onBack }: { ticket: Ticket; admin: boolean; onBack: () => void }) {
  const qc = useQueryClient();
  const get = useServerFn(getTicketMessages); const reply = useServerFn(replyTicket); const setStatus = useServerFn(setTicketStatus);
  const { data: msgs = [] } = useQuery({ queryKey: ['ticket', ticket.id], queryFn: () => get({ data: { ticketId: ticket.id } }), refetchInterval: 15_000 });
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['ticket', ticket.id] }), qc.invalidateQueries({ queryKey: ['tickets'] })]);
  async function send(e: FormEvent) { e.preventDefault(); if (!text.trim()) return; setBusy(true); setErr('');
    try { await reply({ data: { ticketId: ticket.id, body: text } }); setText(''); await refresh(); } catch (x) { setErr(x instanceof Error ? x.message : 'Erro ao enviar.'); } finally { setBusy(false); } }
  async function status(s: 'fechado' | 'aberto') { setBusy(true); try { await setStatus({ data: { ticketId: ticket.id, status: s } }); await refresh(); } finally { setBusy(false); } }
  const closed = ticket.status === 'fechado';
  return <div className="grid gap-3">
    <Button variant="link" className="back-link justify-self-start" onClick={onBack}><ArrowLeft />Chamados</Button>
    <div><span className="order-code">{ticket.code}</span><h2 className="text-lg font-semibold mt-1 mb-0">{ticket.subject}</h2>
      <p className="text-xs text-muted-foreground">{statusText[ticket.status]}{ticket.order_code ? ` · Pedido ${ticket.order_code}` : ''}</p>
      {admin && ticket.whatsapp && <Button asChild variant="outline" size="sm"><a href={`https://wa.me/${ticket.whatsapp.length <= 11 ? '55' + ticket.whatsapp : ticket.whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle />Chamar no WhatsApp {ticket.whatsapp}</a></Button>}
    </div>
    <div className="grid gap-2">{msgs.map(m => <div key={m.id} className={`rounded-lg border p-3 text-sm max-w-[85%] ${m.is_admin ? 'justify-self-start bg-muted' : 'justify-self-end bg-background'}`}>
      <p className="text-[11px] text-muted-foreground m-0 mb-1">{m.is_admin ? 'Suporte QuebrouFRP' : admin ? 'Cliente' : 'Você'} · {fmt(m.created_at)}</p>
      <p className="m-0 whitespace-pre-wrap break-words">{m.body}</p></div>)}</div>
    {closed && !admin ? <p className="info-note">Este chamado foi encerrado. Abra um novo se precisar.</p> :
      <form onSubmit={send} className="grid gap-2"><textarea aria-label="Sua mensagem" rows={3} maxLength={4000} value={text} onChange={e => setText(e.target.value)} placeholder="Escreva sua mensagem…" />
        {err && <p role="alert" className="form-error">{err}</p>}
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || !text.trim()}><Send />Enviar</Button>
          {admin && (closed ? <Button type="button" variant="outline" disabled={busy} onClick={() => void status('aberto')}><RotateCcw />Reabrir</Button> : <Button type="button" variant="outline" disabled={busy} onClick={() => void status('fechado')}><CheckCircle2 />Encerrar chamado</Button>)}</div></form>}
  </div>;
}
