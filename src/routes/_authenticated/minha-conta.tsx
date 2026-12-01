import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Package, ArrowUpRight, ShoppingBag, ShieldCheck, Wallet, ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/store/auth-provider';
import { CopyValue } from '@/components/store/copy-value';
import { myOrdersQuery } from '@/lib/store.queries';
import { money, pageHead, statusLabels } from '@/lib/store';
export const Route = createFileRoute('/_authenticated/minha-conta')({ head: () => pageHead('Minha conta e pedidos', 'Acompanhe o histórico, os pagamentos e o andamento dos seus pedidos na QuebrouFRP.'), loader: ({ context }) => context.queryClient.ensureQueryData(myOrdersQuery), component: Account });
function Account() {
  const { data: orders, refetch, isFetching, error } = useSuspenseQuery({ ...myOrdersQuery, refetchInterval: 30_000 });
  const { displayName, isAdmin, balanceCents } = useAuth();
  const active = orders.filter(o => o.status !== 'concluido' && o.status !== 'cancelado').length;
  return <section className="site-container page-section account-page">
    <Button variant="link" asChild className="back-link"><Link to="/"><ArrowLeft />Voltar à loja</Link></Button>
    <div className="page-title-row"><div><p className="eyebrow">Olá, {displayName || 'cliente'}</p><h1 className="store-title">Meus pedidos</h1></div>{isAdmin && <Button variant="outline" size="sm" asChild><Link to="/admin"><ShieldCheck />Painel</Link></Button>}</div>
    <div className="account-overview"><div><Package /><span>Em aberto<strong>{active}</strong></span></div><div><Wallet /><span>Saldo disponível<strong>{money(balanceCents)}</strong></span><Button variant="link" size="sm" asChild><Link to="/carteira">Recarregar<ArrowUpRight /></Link></Button></div></div>
    <div className="page-title-row order-list-heading"><h2>Histórico <span>({orders.length})</span></h2><div className="flex gap-2"><Button variant="ghost" size="icon" title="Atualizar pedidos" aria-label="Atualizar pedidos" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className={isFetching ? 'animate-spin' : ''} /></Button><Button variant="outline" size="sm" asChild><Link to="/"><ShoppingBag />Novo pedido</Link></Button></div></div>
    {error && <p role="alert" className="form-error">Não foi possível atualizar os pedidos. Tente novamente.</p>}
    {orders.length ? orders.map(order => <article className="order-item" key={order.id}><div><div className="flex flex-wrap items-center gap-3"><span className="order-code">{order.code}</span>{order.is_demo && <span className="category-label">Teste</span>}</div><h3>{order.service_title}</h3><p>{new Date(order.created_at).toLocaleDateString('pt-BR')} · {money(order.price_cents)}</p>{order.status === 'concluido' && order.provider_result && <div className="order-access"><code>{order.provider_result}</code><CopyValue value={order.provider_result} label="Copiar acesso" /></div>}</div><div className="order-item-actions"><span className={`order-status ${order.status}`}>{statusLabels[order.status] ?? order.status}</span><Button variant="link" size="sm" asChild><Link to="/pedido/$id" params={{ id: order.id }}>Abrir pedido<ArrowUpRight /></Link></Button></div></article>) : <div className="empty-state"><Package /><h2>Nenhum pedido ainda</h2><p>Seus pedidos e resultados aparecerão aqui.</p><Button asChild><Link to="/">Explorar serviços<ArrowUpRight /></Link></Button></div>}
  </section>;
}
