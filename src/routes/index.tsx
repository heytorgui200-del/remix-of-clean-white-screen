import { useEffect, useMemo, useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ShoppingCart, Search, LayoutGrid, Flame, Sparkles, Zap, MapPin, BookOpen, List, X, ChevronRight, Smartphone, UnlockKeyhole, Clock3, KeyRound, SearchCheck, BadgeCheck, PackageSearch, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { catalogQuery } from '@/lib/store.queries';
import { serviceTypes, regions } from '@/lib/gsm-mapping';
import { ServiceThumb } from '@/components/store/service-thumb';
import { smartFilter, filterServices, money, pageHead, type Service } from '@/lib/store';
import { displayTitle } from '@/lib/service-title';
import { cheapestFirst } from '@/lib/store';
import { OrderDialog } from '@/components/store/order-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { problems, assistantBrands, matchesBrand, problemOf, glossaryFor } from '@/lib/catalog-guide';

type StoreSearch = { category?: string; service?: string; q?: string; brand?: string; tipo?: string; regiao?: string; modo?: string; marca?: string; problema?: string; max?: string; ordem?: string; ver?: string };
const CONSULTAS = 'Consultas & checagens';
const groupIcons: Record<string, typeof Smartphone> = { 'Aluguel de ferramentas': Clock3, 'Créditos de ferramentas': KeyRound, 'Serviços IMEI': Smartphone, FRP: Smartphone, Desbloqueio: UnlockKeyhole, Aluguel: Clock3, 'Licenças': KeyRound, Consultas: SearchCheck, [CONSULTAS]: SearchCheck };
const tones: Record<string, string> = { 'Aluguel de ferramentas': 'tone-amber', 'Créditos de ferramentas': 'tone-green', 'Serviços IMEI': 'tone-blue', FRP: 'tone-blue', Desbloqueio: 'tone-slate', Aluguel: 'tone-amber', 'Licenças': 'tone-green', Consultas: 'tone-blue', [CONSULTAS]: 'tone-blue' };

export const Route = createFileRoute('/')({
  validateSearch: (input: Record<string, unknown>): StoreSearch => {
    const out: StoreSearch = {};
    for (const key of ['category', 'service', 'q', 'brand', 'tipo', 'regiao', 'modo', 'marca', 'problema', 'max', 'ordem', 'ver'] as const) { const v = input[key]; if (typeof v === 'string' && v) out[key] = v; }
    return out;
  },
  head: () => pageHead('Remoção FRP, desbloqueio MDM e serviços GSM', 'Aluguel de ferramentas, serviços FRP e MDM e consultas IMEI. Recarregue via PIX, compre com saldo e acompanhe a entrega na QuebrouFRP.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: StoreHome,
});

function StoreHome() {
  const { data: { services, categories: catRows, popular } } = useSuspenseQuery(catalogQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  // Nível 1: blocos da bancada (categorias reais + Consultas, que vem da classificação).
  const blocks = useMemo(() => {
    const real = catRows.map(c => c.name).filter(n => services.some(s => s.category === n));
    const consultas = services.filter(s => problemOf(s) === 'consulta').length;
    return [...real.map(n => ({ name: n, n: services.filter(s => s.category === n).length })), ...(consultas ? [{ name: CONSULTAS, n: consultas }] : [])];
  }, [catRows, services]);
  const inBlock = (s: Service, b: string) => b === CONSULTAS ? problemOf(s) === 'consulta' : s.category === b;
  const category = blocks.some(b => b.name === search.category) ? search.category ?? '' : '';
  const brand = search.brand ?? '';
  const tipo = search.tipo ?? '';
  const regiao = search.regiao ?? '';
  const marca = search.marca ?? '';
  const problema = search.problema ?? '';
  const [query, setQuery] = useState(search.q ?? '');
  const [view, setViewState] = useState<'grid' | 'list'>('list');
  useEffect(() => { try { const v = localStorage.getItem('qfrp-view'); if (v === 'grid' || v === 'list') setViewState(v); } catch { /* sem armazenamento */ } }, []);
  const setView = (v: 'grid' | 'list') => { setViewState(v); try { localStorage.setItem('qfrp-view', v); } catch { /* sem armazenamento */ } };
  const [limit, setLimit] = useState(48);
  const [chipQ, setChipQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [lastQ, setLastQ] = useState(search.q);
  if (search.q !== lastQ) { setLastQ(search.q); setQuery(search.q ?? ''); }

  // Nível 2: ferramentas ou marcas do bloco escolhido.
  const chips = useMemo(() => {
    if (!category) return [];
    const counts = new Map<string, number>();
    services.filter(s => inBlock(s, category)).forEach(s => { const k = s.subcategory || s.brand; counts.set(k, (counts.get(k) ?? 0) + 1); });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services, category]);
  const visibleChips = chips.filter(([b]) => !chipQ || b.toLowerCase().includes(chipQ.toLowerCase()));

  const maxCents = Math.max(0, Math.round(Number(search.max ?? '') || 0)) * 100;
  const ordem = search.ordem ?? '';
  const [filtersOpen, setFiltersOpen] = useState(false);
  const list = smartFilter(filterServices(services.filter(s => (!category || inBlock(s, category)) && (!marca || matchesBrand(s, marca)) && (!problema || problemOf(s) === problema)), 'Todos', query, '')
    .filter(s => (!brand || (s.subcategory || s.brand) === brand) && (!regiao || s.region === regiao) && (category !== 'Serviços IMEI' || !tipo || s.service_type === tipo)), { maxCents, ordem });
  const shown = list.slice(0, limit);
  const selected = services.find(s => s.id === search.service);
  const setFilter = (next: StoreSearch) => { setLimit(48); void navigate({ search: next, resetScroll: false }); };
  const hasFilters = !!(category || brand || query || tipo || regiao || marca || problema || maxCents || ordem);
  const curated = !hasFilters && !search.ver;
  const byId = useMemo(() => new Map<string, Service>(services.map(s => [s.id, s as Service])), [services]);
  const sections = useMemo(() => {
    const top = (popular ?? []).map(id => byId.get(id)).filter((s): s is Service => !!s).slice(0, 8);
    const rentals: Service[] = cheapestFirst((services as Service[]).filter(s => s.category === 'Aluguel de ferramentas')).slice(0, 8);
    const fresh: Service[] = [...(services as Service[])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);
    return [
      ...(top.length ? [{ key: 'top', title: 'Mais comprados', icon: Flame, items: top, go: { ver: 'todos' } }] : []),
      { key: 'rent', title: 'Aluguéis rápidos', icon: Zap, items: rentals, go: { category: 'Aluguel de ferramentas' } },
      { key: 'new', title: 'Novidades', icon: Sparkles, items: fresh, go: { ver: 'todos' } },
    ].filter(x => x.items.length);
  }, [popular, byId, services]);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current; if (!el || curated) return;
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) setLimit(l => l + 48); }, { rootMargin: '600px' });
    io.observe(el); return () => io.disconnect();
  }, [curated, list.length]);
  const patch = (k: 'regiao' | 'max' | 'ordem' | 'marca' | 'problema', v: string) => { const { service: _s, modo: _mm, [k]: _old, ...rest } = search; setFilter({ ...rest, ...(v ? { [k]: v } : {}) }); };
  const regionCounts = regions.map(r => [r, services.filter(s => s.region === r).length] as const).filter(([, n]) => n > 0);
  const term = glossaryFor(query);
  const liveOpen = query.trim().length >= 2;
  const assistantOpen = search.modo === 'facil';
  const brandCounts = assistantBrands.map(b => [b, services.filter(s => matchesBrand(s, b)).length] as const).filter(([, n]) => n > 0);
  const problemCounts = problems.map(p => ({ ...p, n: services.filter(s => (!marca || matchesBrand(s, marca)) && problemOf(s) === p.key).length })).filter(p => p.n > 0);
  const assistantCount = services.filter(s => (!marca || matchesBrand(s, marca)) && (!problema || problemOf(s) === problema)).length;
  const keep = { ...(tipo ? { tipo } : {}), ...(regiao ? { regiao } : {}) };
  const { modo: _m, ...noModo } = search;

  return <>
    <section className="site-container store-top">
      <h1 className="store-title">Bancada de serviços GSM</h1>
      <form className="search-bar-box" role="search" onSubmit={e => { e.preventDefault(); const { q: _q, service: _s, ...rest } = noModo; setFilter({ ...rest, ...(query.trim() ? { q: query.trim() } : {}) }); }}>
        <Search /><input value={query} onChange={e => { setQuery(e.target.value); setLimit(48); }} onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 150)} onKeyDown={e => { if (e.key === 'Escape') setFocused(false); }} placeholder="Buscar UnlockTool, FRP, MDM…" aria-label="Buscar serviços" autoComplete="off" />
        {query && <Button variant="ghost" size="icon" type="button" className="search-clear" aria-label="Limpar busca" onClick={() => { setQuery(''); const { q: _q, ...rest } = noModo; setFilter(rest); }}><X size={16} /></Button>}
        <Button type="submit" size="icon" aria-label="Pesquisar" title="Pesquisar"><Search /></Button>
        {focused && liveOpen && <div className="live-results" role="listbox" aria-label="Sugestões de serviços">
          {list.length === 0 ? <p className="live-empty">Nenhum serviço encontrado para “{query.trim()}”.</p> : <>
            {list.slice(0, 8).map(s => <button type="button" role="option" aria-selected={false} key={s.id} className="live-row" onMouseDown={e => e.preventDefault()} onClick={() => { setFocused(false); setFilter({ ...noModo, q: query.trim(), service: s.id }); }}>
              <span className="min-w-0"><span className="live-title">{displayTitle(s)}</span><span className="live-meta">{s.category}{s.delivery_time ? ` · ${s.delivery_time}` : ''}</span></span>
              <strong>{money(s.price_cents)}</strong>
            </button>)}
            {list.length > 8 && <Button variant="ghost" type="submit" className="live-all" onMouseDown={e => e.preventDefault()} onClick={() => setFocused(false)}>Ver todos os {list.length} resultados</Button>}
          </>}
        </div>}
      </form>
      {term && <div className="glossary-card" aria-label="O que significa"><BookOpen size={16} /><div><strong>{term.term} — {term.pt}</strong><p>{term.what}</p>{term.not_ && <small>Não confundir com: {term.not_}</small>}</div></div>}

      {!liveOpen && <>
      <div className="bench-blocks" aria-label="Tipos de serviço">
        {blocks.map(b => { const Icon = groupIcons[b.name] ?? Smartphone; const active = category === b.name; return <Button variant="ghost" type="button" key={b.name} className="bench-block" data-active={active} aria-pressed={active} onClick={() => { setChipQ(''); setFilter(active ? {} : { category: b.name }); }}><Icon size={18} /><span>{b.name === 'Aluguel de ferramentas' ? 'Aluguel' : b.name === 'Serviços IMEI' ? 'IMEI' : b.name === 'Créditos de ferramentas' ? 'Créditos' : b.name === CONSULTAS ? 'Consultas' : b.name}</span><small>{b.n}</small></Button>; })}
      </div></>}

      {category && chips.length > 1 && <div className="sub-level">
        <div className="sub-level-head"><p className="level-label">2. {category === 'Serviços IMEI' || category === CONSULTAS ? 'Marca' : 'Ferramenta'} <span>em {category}</span></p>{chips.length > 12 && <input aria-label="Filtrar ferramentas ou marcas" value={chipQ} onChange={e => setChipQ(e.target.value)} placeholder="Filtrar…" className="text-xs w-40 py-1.5" />}</div>
        <div className="brand-strip" aria-label="Ferramentas ou marcas">
          <button type="button" className="brand-chip" data-active={!brand} onClick={() => setFilter({ ...keep, category })}>Todas</button>
          {visibleChips.slice(0, chipQ ? 60 : 24).map(([b, n]) => <button type="button" key={b} className="brand-chip" data-active={brand === b} onClick={() => setFilter(brand === b ? { ...keep, category } : { ...keep, category, brand: b })}>{b} <small>({n})</small></button>)}
        </div>
      </div>}

      <div className="smart-chips" aria-label="Filtros">
        <button type="button" className="brand-chip smart-more" onClick={() => setFiltersOpen(true)}><SlidersHorizontal size={14} />Filtros{[regiao, maxCents, ordem, marca, problema, tipo].filter(Boolean).length > 0 && <span className="filter-count">{[regiao, maxCents, ordem, marca, problema, tipo].filter(Boolean).length}</span>}</button>
        {marca && <button type="button" className="filter-chip" onClick={() => patch('marca', '')} aria-label={`Remover ${marca}`}>{marca}<X size={13} /></button>}
        {problema && <button type="button" className="filter-chip" onClick={() => patch('problema', '')}>{problems.find(p => p.key === problema)?.label}<X size={13} /></button>}
        {regiao && <button type="button" className="filter-chip" onClick={() => patch('regiao', '')} aria-label={`Remover ${regiao}`}>{regiao}<X size={13} /></button>}
        {maxCents > 0 && <button type="button" className="filter-chip" onClick={() => patch('max', '')}>Até {money(maxCents)}<X size={13} /></button>}
        {ordem && <button type="button" className="filter-chip" onClick={() => patch('ordem', '')}>{ordem === 'caro' ? 'Mais caros' : 'Mais baratos'}<X size={13} /></button>}
        {query && <button type="button" className="filter-chip" onClick={() => { setQuery(''); const { q: _q, ...rest } = noModo; setFilter(rest); }}>“{query}”<X size={13} /></button>}
        {hasFilters && <button type="button" className="filter-chip clear" onClick={() => { setQuery(''); setFilter({}); }}>Limpar tudo</button>}
      </div>
      <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}><DialogContent className="dialog-scroll sheet max-sm:left-0 max-sm:right-0 max-sm:top-auto max-sm:bottom-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom">
        <div className="sheet-grip" aria-hidden="true"/>
        <DialogHeader className="text-left"><DialogTitle>Filtros</DialogTitle><DialogDescription>Combine como quiser. {list.length} serviços agora.</DialogDescription></DialogHeader>
        <div className="smart-group"><p className="level-label">Ordenar</p><div className="brand-strip">{([['', 'Recomendado'], ['preco', 'Mais baratos'], ['caro', 'Mais caros']] as const).map(([k, l]) => <button type="button" key={k} className="brand-chip" data-active={ordem === k} onClick={() => patch('ordem', k)}>{l}</button>)}</div></div>
        <div className="smart-group"><p className="level-label">Preço até</p><div className="brand-strip">{([['', 'Qualquer'], ['20', 'R$ 20'], ['50', 'R$ 50'], ['100', 'R$ 100'], ['300', 'R$ 300']] as const).map(([k, l]) => <button type="button" key={k} className="brand-chip" data-active={(maxCents ? String(maxCents / 100) : '') === k} onClick={() => patch('max', k)}>{l}</button>)}</div></div>
        <div className="smart-group"><p className="level-label">País / região</p><div className="brand-strip"><button type="button" className="brand-chip" data-active={!regiao} onClick={() => patch('regiao', '')}>Todos</button>{regionCounts.map(([r, n]) => <button type="button" key={r} className="brand-chip" data-active={regiao === r} onClick={() => patch('regiao', r)}>{r} <small>({n})</small></button>)}</div></div>
        <div className="smart-group"><p className="level-label">Finalidade</p><div className="brand-strip"><button type="button" className="brand-chip" data-active={!problema} onClick={() => patch('problema', '')}>Todas</button>{problemCounts.map(p => <button type="button" key={p.key} className="brand-chip" data-active={problema === p.key} onClick={() => patch('problema', p.key)}>{p.label} <small>({p.n})</small></button>)}</div></div>
        <div className="smart-group"><p className="level-label">Marca</p><div className="brand-strip"><button type="button" className="brand-chip" data-active={!marca} onClick={() => patch('marca', '')}>Todas</button>{brandCounts.map(([b, n]) => <button type="button" key={b} className="brand-chip" data-active={marca === b} onClick={() => patch('marca', b)}>{b} <small>({n})</small></button>)}</div></div>
        <Button variant="link" type="button" className="assistant-link" onClick={() => { setFiltersOpen(false); setFilter({ ...noModo, modo: 'facil' }); }}>Não sei o que preciso → Assistente</Button>
        <div className="sheet-row"><Button variant="outline" type="button" onClick={() => { setQuery(''); setFilter({}); }}>Limpar tudo</Button><Button type="button" onClick={() => setFiltersOpen(false)}>Ver {list.length} serviços</Button></div>
      </DialogContent></Dialog>

      {curated ? <div className="home-sections">{sections.map(sec => { const Icon = sec.icon; return <section key={sec.key} className="home-section" aria-labelledby={`sec-${sec.key}`}><div className="home-section-head"><h2 id={`sec-${sec.key}`}><Icon size={17} />{sec.title}</h2><Button variant="link" size="sm" onClick={() => setFilter(sec.go)}>Ver todos<ChevronRight size={14} /></Button></div><div className="home-rail">{sec.items.map(s => <CatalogCard key={s.id} service={s} onOpen={() => setFilter({ service: s.id })} />)}</div></section>; })}<div className="load-more"><Button variant="outline" size="lg" onClick={() => setFilter({ ver: "todos" })}>Ver todos os {services.length} serviços</Button></div></div> : <>
      <div className="filter-bar">
        <div className="filter-bar-left"><strong>{brand || category || 'Todos os serviços'}</strong><span className="text-xs text-muted-foreground">({list.length})</span></div>
        <div className="filter-bar-right">
          {category === 'Serviços IMEI' && <select aria-label="Tipo de serviço" value={tipo} onChange={e => { const { service: _s, tipo: _t, ...rest } = noModo; setFilter({ ...rest, ...(e.target.value ? { tipo: e.target.value } : {}) }); }} className="text-xs w-auto py-2"><option value="">Todos os tipos</option>{Object.entries(serviceTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
          <div className="view-toggle"><Button variant="ghost" size="icon" type="button" aria-label="Grade" title="Grade" aria-pressed={view === 'grid'} data-active={view === 'grid'} onClick={() => setView('grid')}><LayoutGrid size={17} /></Button><Button variant="ghost" size="icon" type="button" aria-label="Lista" title="Lista" aria-pressed={view === 'list'} data-active={view === 'list'} onClick={() => setView('list')}><List size={17} /></Button></div>
        </div>
      </div>
      {!list.length ? <div className="empty-state"><span className="empty-art"><PackageSearch /></span><h2>Nenhum serviço encontrado</h2><p>Tente outra ferramenta, marca ou sigla.</p><Button variant="outline" onClick={() => { setQuery(""); setFilter({}); }}>Limpar busca e filtros</Button></div>
        : view === 'grid' ? <div className="catalog-grid">{shown.map(s => <CatalogCard key={s.id} service={s} onOpen={() => setFilter({ ...noModo, q: query, service: s.id })} />)}</div>
        : <div className="catalog-list">{shown.map(s => <Button variant="ghost" type="button" key={s.id} className="catalog-list-row" onClick={() => setFilter({ ...noModo, q: query, service: s.id })}><span className="catalog-list-thumb" aria-hidden><ServiceThumb service={s} /></span><span className="catalog-list-content"><span className="catalog-list-title">{displayTitle(s)}</span><span className="catalog-list-meta">{speed(s.delivery_time)}{s.region && s.region !== 'Global' ? ` · ${s.region}` : ''}</span></span><span className="catalog-list-price"><strong>{money(s.price_cents)}</strong><ChevronRight size={16} /></span></Button>)}</div>}
      {list.length > limit && <div ref={sentinel} className="load-sentinel" aria-hidden><div className="skel skel-row" /></div>}
      </>}
    </section>

    <Dialog open={assistantOpen} onOpenChange={open => { if (!open) setFilter(noModo); }}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Assistente rápido</DialogTitle><DialogDescription>Responda duas perguntas e mostramos só os serviços certos.</DialogDescription></DialogHeader>
        <div className="assistant-step"><span className="assistant-num">1</span><strong>Qual é o aparelho?</strong></div>
        <div className="brand-strip">{brandCounts.map(([b, n]) => <button type="button" key={b} className="brand-chip" data-active={marca === b} onClick={() => { const { marca: _x, ...rest } = search; setFilter({ ...rest, ...(marca === b ? {} : { marca: b }) }); }}>{b} <small>({n})</small></button>)}</div>
        <div className="assistant-step"><span className="assistant-num">2</span><strong>O que está acontecendo?</strong></div>
        <div className="problem-grid">{problemCounts.map(p => <button type="button" key={p.key} className="problem-card" data-active={problema === p.key} onClick={() => { const { problema: _x, ...rest } = search; setFilter({ ...rest, ...(problema === p.key ? {} : { problema: p.key }) }); }}><span>{p.label}</span><small>{p.hint} · {p.n}</small></button>)}</div>
        <Button className="mt-2 w-full" onClick={() => { const { category: _c, brand: _b, ...rest } = noModo; setFilter(rest); }}>Ver {assistantCount} serviços</Button>
      </DialogContent>
    </Dialog>
    {selected && <OrderDialog service={selected} open onOpenChange={open => { if (!open) { const { service: _s, ...rest } = search; setFilter(rest); } }} />}
  </>;
}

function speed(t: string | null | undefined) {
  if (!t) return 'Instantâneo';
  return /instant|imediat|0\s*-?\s*5?\s*min|^1-?5 ?min/i.test(t) ? 'Instantâneo' : t;
}

function CatalogCard({ service, onOpen }: { service: Service; onOpen: () => void }) {
  const title = displayTitle(service);
  return <Button variant="ghost" type="button" className="catalog-card" onClick={onOpen} aria-label={`${title} — ${money(service.price_cents)}`}>
    <span className={`catalog-thumb ${tones[service.category] ?? ''}`}><ServiceThumb service={service} /></span>
    <span className="catalog-card-body">
      <span className="catalog-card-title">{title}{service.featured && <BadgeCheck size={14} className="catalog-verified" />}</span>
      <span className="catalog-card-meta"><Clock3 size={11} />{speed(service.delivery_time)}{service.region && <><MapPin size={11} />{service.region}</>}</span>
      <span className="catalog-card-foot"><span className="catalog-card-price">{money(service.price_cents)}</span><span className="cart-btn" aria-hidden><ShoppingCart size={14} />Comprar</span></span>
    </span>
  </Button>;
}
