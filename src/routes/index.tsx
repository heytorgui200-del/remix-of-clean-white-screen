import { useMemo, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ShoppingCart, Search, LayoutGrid, Compass, Wrench, BookOpen, List, X, ChevronRight, Smartphone, UnlockKeyhole, Clock3, KeyRound, SearchCheck, BadgeCheck, PackageSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StoreShell } from '@/components/store/shell';
import { catalogQuery } from '@/lib/store.queries';
import { serviceTypes, regions } from '@/lib/gsm-mapping';
import { filterServices, money, pageHead, serviceMonogram, type Service } from '@/lib/store';
import { OrderDialog } from '@/components/store/order-dialog';
import { problems, assistantBrands, matchesBrand, problemOf, profileOf, glossaryFor } from '@/lib/catalog-guide';

type StoreSearch = { category?: string; service?: string; q?: string; brand?: string; tipo?: string; regiao?: string; modo?: string; marca?: string; problema?: string };
const groupIcons: Record<string, typeof Smartphone> = { 'Aluguel de ferramentas': Clock3, 'Créditos de ferramentas': KeyRound, 'Serviços IMEI': Smartphone, FRP: Smartphone, Desbloqueio: UnlockKeyhole, Aluguel: Clock3, 'Licenças': KeyRound, Consultas: SearchCheck };
const tones: Record<string, string> = { 'Aluguel de ferramentas': 'tone-amber', 'Créditos de ferramentas': 'tone-green', 'Serviços IMEI': 'tone-blue', FRP: 'tone-blue', Desbloqueio: 'tone-slate', Aluguel: 'tone-amber', 'Licenças': 'tone-green', Consultas: 'tone-blue' };

export const Route = createFileRoute('/')({
  validateSearch: (input: Record<string, unknown>): StoreSearch => {
    const out: StoreSearch = {};
    for (const key of ['category', 'service', 'q', 'brand', 'tipo', 'regiao', 'modo', 'marca', 'problema'] as const) { const v = input[key]; if (typeof v === 'string' && v) out[key] = v; }
    return out;
  },
  head: () => pageHead('Remoção FRP, desbloqueio MDM e serviços GSM', 'Milhares de serviços GSM: remoção FRP, desbloqueio MDM e Mi Account, aluguel de ferramentas, licenças e consultas IMEI. Pague com PIX ou saldo e receba rápido.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: StoreHome,
});

function StoreHome() {
  const { data: { services, settings, categories: catRows } } = useSuspenseQuery(catalogQuery);
  const categories = useMemo(() => ['Todos', ...catRows.map(c => c.name).filter(n => services.some(s => s.category === n))], [catRows, services]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const category = categories.some(c => c === search.category) ? search.category || 'Todos' : 'Todos';
  const brand = search.brand ?? '';
  const tipo = search.tipo ?? '';
  const regiao = search.regiao ?? '';
  const [query, setQuery] = useState(search.q ?? '');
  const [sort, setSort] = useState('featured');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [limit, setLimit] = useState(48);
  const [sideQ, setSideQ] = useState('');
  const [lastQ, setLastQ] = useState(search.q);
  if (search.q !== lastQ) { setLastQ(search.q); setQuery(search.q ?? ''); }

  // Agrupa marcas por categoria para a lateral, com a contagem de serviços.
  const groups = useMemo(() => categories.filter(c => c !== 'Todos').map(c => {
    const counts = new Map<string, number>();
    services.filter(s => s.category === c).forEach(s => { const k = s.subcategory || s.brand; counts.set(k, (counts.get(k) ?? 0) + 1); });
    return { category: c, brands: [...counts.entries()].sort((a, b) => b[1] - a[1]) };
  }).filter(g => g.brands.length), [services, categories]);

  // Brasil sempre primeiro; depois a ordenação escolhida.
  const tech = search.modo === 'tecnico';
  const marca = search.marca ?? '';
  const problema = search.problema ?? '';
  const base = tech ? services : services.filter(s => (!marca || matchesBrand(s, marca)) && (!problema || problemOf(s) === problema));
  const list = filterServices(base, tech ? category : 'Todos', query, tech ? brand : '').filter(s => category !== 'Serviços IMEI' || ((!tipo || s.service_type === tipo) && (!regiao || s.region === regiao))).sort((a, b) =>
    Number(b.region === 'Brasil') - Number(a.region === 'Brasil') || (sort === 'price-asc' ? a.price_cents - b.price_cents : sort === 'price-desc' ? b.price_cents - a.price_cents : Number(b.featured) - Number(a.featured)));
  const topBrands = useMemo(() => { const m = new Map<string, number>(); services.forEach(s => { if (s.brand !== 'Multimarcas') m.set(s.brand, (m.get(s.brand) ?? 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([b]) => b); }, [services]);
  const shown = list.slice(0, limit);
  const selected = services.find(s => s.id === search.service);
  const setFilter = (next: StoreSearch) => void navigate({ search: search.modo === 'tecnico' && !('modo' in next) ? { ...next, modo: 'tecnico' } : next });
  const hasFilters = tech ? (category !== 'Todos' || brand || query || tipo || regiao) : !!(query || marca || problema);
  const modeKeep = tech ? { modo: 'tecnico' } : {};
  const term = glossaryFor(query);
  const brandCounts = assistantBrands.map(b => [b, services.filter(s => matchesBrand(s, b)).length] as const).filter(([, n]) => n > 0);
  const problemCounts = problems.map(p => ({ ...p, n: services.filter(s => (!marca || matchesBrand(s, marca)) && problemOf(s) === p.key).length })).filter(p => p.n > 0);
  const keep = { ...(tipo ? { tipo } : {}), ...(regiao ? { regiao } : {}) };

  return <StoreShell>
    <section className="site-container store-top">
      <div className="store-breadcrumb"><Link to="/">Início</Link><ChevronRight size={12} /><span>Loja</span></div>
      <h1 className="store-title">Serviços GSM, FRP e MDM</h1>
      <div className="catalog-layout">
        <aside className="catalog-sidebar" aria-label="Categorias">
          <h2 className="sidebar-heading">Categorias</h2>
          <button type="button" className="sidebar-all" data-active={category === 'Todos' && !brand} onClick={() => setFilter({})}><span className="flex items-center gap-2"><LayoutGrid size={15} />Todas</span><span className="sidebar-count">{services.length}</span></button>
          {groups.map(g => { const Icon = groupIcons[g.category] ?? Smartphone; const open = category === g.category; const items = g.brands.filter(([b]) => !sideQ || b.toLowerCase().includes(sideQ.toLowerCase())); return <div className="sidebar-group" key={g.category}>
            <button type="button" className="sidebar-group-title" data-active={open && !brand} onClick={() => { setSideQ(''); setFilter({ category: g.category }); }}><Icon size={13} />{g.category}<span className="sidebar-count ml-auto">{g.brands.reduce((n, [, c]) => n + c, 0)}</span></button>
            {open && <>{g.brands.length > 8 && <input aria-label="Filtrar ferramentas ou marcas" value={sideQ} onChange={e => setSideQ(e.target.value)} placeholder={g.category === 'Serviços IMEI' ? 'Filtrar marca…' : 'Filtrar ferramenta…'} className="text-xs my-1 w-full" />}
            {items.map(([b, n]) => <button type="button" key={b} className="sidebar-item" data-active={brand === b} onClick={() => setFilter({ ...(g.category === 'Serviços IMEI' ? keep : {}), category: g.category, brand: b })}><span>{b}</span><span className="sidebar-count">{n}</span></button>)}</>}
          </div>; })}
        </aside>

        <div className="catalog-main">
          <form className="search-bar-box" role="search" onSubmit={e => { e.preventDefault(); setFilter(tech ? { ...(category !== 'Todos' ? { category } : {}), ...(brand ? { brand } : {}), ...(query.trim() ? { q: query.trim() } : {}) } : { modo: 'facil', ...(marca ? { marca } : {}), ...(problema ? { problema } : {}), ...(query.trim() ? { q: query.trim() } : {}) }); }}>
            <Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar serviços, marcas, ferramentas..." aria-label="Buscar serviços" />
            <Button type="submit" size="sm">Buscar</Button>
          </form>
          <div className="mode-switch" role="tablist" aria-label="Como você quer procurar">
            <button type="button" role="tab" aria-selected={!tech} data-active={!tech} onClick={() => setFilter({ modo: 'facil' })}><Compass size={16} />Descomplicado<small>Pelo problema do aparelho</small></button>
            <button type="button" role="tab" aria-selected={tech} data-active={tech} onClick={() => setFilter({ modo: 'tecnico' })}><Wrench size={16} />Modo técnico<small>Categorias e ferramentas</small></button>
          </div>
          {term && <div className="glossary-card" aria-label="O que significa"><BookOpen size={16} /><div><strong>{term.term} — {term.pt}</strong><p>{term.what}</p>{term.not_ && <small>Não confundir com: {term.not_}</small>}</div></div>}
          {!tech && <div className="assistant" aria-label="Assistente">
            <div className="assistant-step"><span className="assistant-num">1</span><strong>Qual é o aparelho?</strong></div>
            <div className="brand-strip">{brandCounts.map(([b, n]) => <button type="button" key={b} className="brand-chip" data-active={marca === b} onClick={() => setFilter({ modo: 'facil', ...(marca === b ? {} : { marca: b }), ...(problema ? { problema } : {}) })}>{b} <small>({n})</small></button>)}</div>
            <div className="assistant-step"><span className="assistant-num">2</span><strong>O que está acontecendo?</strong></div>
            <div className="problem-grid">{problemCounts.map(p => <button type="button" key={p.key} className="problem-card" data-active={problema === p.key} onClick={() => setFilter({ modo: 'facil', ...(marca ? { marca } : {}), ...(problema === p.key ? {} : { problema: p.key }) })}><span>{p.label}</span><small>{p.hint} · {p.n}</small></button>)}</div>
          </div>}
          {tech && <><div className="quick-cats" aria-label="Acesso rápido">{groups.map(g => { const Icon = groupIcons[g.category] ?? Smartphone; return <button type="button" key={g.category} className="quick-cat" data-active={category === g.category} onClick={() => setFilter({ category: g.category })}><Icon size={18} /><span>{g.category}</span><small>{g.brands.reduce((n, [, c]) => n + c, 0)} serviços</small></button>; })}</div>
          {category !== 'Todos' && <div className="brand-strip" aria-label="Ferramentas ou marcas">{(groups.find(g => g.category === category)?.brands ?? []).slice(0, 24).map(([b, n]) => <button type="button" key={b} className="brand-chip" data-active={brand === b} onClick={() => setFilter(brand === b ? { category } : { ...keep, category, brand: b })}>{b} ({n})</button>)}</div>}
          {category === 'Todos' && topBrands.length > 0 && <div className="brand-strip" aria-label="Marcas">{topBrands.map(b => <button type="button" key={b} className="brand-chip" data-active={brand === b} onClick={() => setFilter(brand === b ? {} : { brand: b })}>{b}</button>)}</div>}</>}
          <div className="filter-bar">
            <div className="filter-bar-left"><strong>Loja</strong><span className="text-xs text-muted-foreground">({list.length} resultados)</span></div>
            <div className="filter-bar-right">
              {tech && <div className="segment-tabs">{categories.map(c => <button type="button" key={c} className="segment-tab" data-active={category === c} onClick={() => setFilter(c === 'Todos' ? {} : { category: c })}>{c}</button>)}</div>}
              {tech && category === 'Serviços IMEI' && <select aria-label="Tipo de serviço" value={tipo} onChange={e => { const { service: _s, tipo: _t, ...rest } = search; setFilter({ ...rest, ...(e.target.value ? { tipo: e.target.value } : {}) }); }} className="text-xs w-auto py-2"><option value="">Todos os tipos</option>{Object.entries(serviceTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
              {tech && category === 'Serviços IMEI' && <select aria-label="Região" value={regiao} onChange={e => { const { service: _s, regiao: _r, ...rest } = search; setFilter({ ...rest, ...(e.target.value ? { regiao: e.target.value } : {}) }); }} className="text-xs w-auto py-2"><option value="">Todas as regiões</option>{regions.map(r => <option key={r} value={r}>{r}</option>)}</select>}
              <select aria-label="Ordenar serviços" value={sort} onChange={e => setSort(e.target.value)} className="text-xs w-auto py-2"><option value="featured">Recomendados</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option></select>
              <div className="view-toggle"><button type="button" aria-label="Grade" data-active={view === 'grid'} onClick={() => setView('grid')}><LayoutGrid size={15} /></button><button type="button" aria-label="Lista" data-active={view === 'list'} onClick={() => setView('list')}><List size={15} /></button></div>
            </div>
          </div>
          {hasFilters && <div className="active-filters">
            {marca && !tech && <span className="filter-chip">{marca}</span>}
            {problema && !tech && <span className="filter-chip">{problems.find(p => p.key === problema)?.label}</span>}
            {tech && category !== 'Todos' && <span className="filter-chip">{category}</span>}
            {brand && <span className="filter-chip">{brand}</span>}
            {query && <span className="filter-chip">“{query}”</span>}
            {tipo && <span className="filter-chip">{serviceTypes[tipo] ?? tipo}</span>}
            {regiao && <span className="filter-chip">{regiao}</span>}
            <button type="button" className="filter-chip clear" onClick={() => { setQuery(''); setFilter({ ...modeKeep }); }}><X size={12} />Remover filtros</button>
          </div>}

          {!list.length ? <div className="empty-state"><PackageSearch /><h2>Nenhum serviço encontrado</h2><p>Tente outra marca ou categoria.</p></div>
            : view === 'grid' ? <div className="catalog-grid">{shown.map(s => <CatalogCard key={s.id} service={s} onOpen={() => setFilter({ ...search, service: s.id })} />)}</div>
            : <div className="catalog-list">{shown.map(s => <button type="button" key={s.id} className="catalog-list-row" onClick={() => setFilter({ ...search, service: s.id })}><span className="flex items-center gap-3 min-w-0"><span className={`catalog-list-thumb ${tones[s.category] ?? ''}`}>{serviceMonogram(s.title, s.brand)}</span><span className="min-w-0"><span className="block text-sm font-bold truncate">{s.title}</span><span className="block text-xs text-muted-foreground">{s.category} · {s.delivery_time}</span></span></span><strong className="whitespace-nowrap">{money(s.price_cents)}</strong></button>)}</div>}

          {list.length > limit && <div className="load-more"><Button variant="outline" onClick={() => setLimit(limit + 48)}>Mostrar mais ({list.length - limit})</Button></div>}
          {settings.demo_mode && <div className="info-note warning-note mt-6">Loja em demonstração: preços e chave PIX são de teste. Nenhum valor é cobrado de verdade.</div>}
        </div>
      </div>
    </section>
    {selected && <OrderDialog service={selected} open onOpenChange={open => { if (!open) { const { service: _s, ...rest } = search; setFilter(rest); } }} />}
  </StoreShell>;
}

function CatalogCard({ service, onOpen }: { service: Service; onOpen: () => void }) {
  return <button type="button" className="catalog-card" onClick={onOpen} aria-label={`${service.title} — ${money(service.price_cents)}`}>
    <span className={`catalog-thumb ${tones[service.category] ?? ''}`}><span className="catalog-monogram">{serviceMonogram(service.title, service.brand)}</span><span className="catalog-thumb-tag">{service.category}</span></span>
    <span className="catalog-card-body">
      <span className="catalog-card-group">{profileOf(service)?.sub ?? (service.subcategory || service.group_name || service.brand)}</span>
      <span className="catalog-card-title">{service.title}{service.featured && <BadgeCheck size={14} className="catalog-verified" />}</span>
      <span className="catalog-card-meta"><Clock3 size={11} />{service.delivery_time}{service.region === 'Brasil' && <span className="category-label">Brasil</span>}{profileOf(service) && <span className="level-tag" data-tech={profileOf(service)?.tech}>{profileOf(service)?.tech ? 'Técnico' : 'Fácil'}</span>}</span>
      <span className="catalog-card-foot"><span className="catalog-card-price">{money(service.price_cents)}</span><span className="cart-btn" aria-hidden><ShoppingCart size={15} /></span></span>
    </span>
  </button>;
}
