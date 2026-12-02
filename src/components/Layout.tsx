import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Droplets,
  Factory,
  Flame,
  LayoutDashboard,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  Waypoints,
  Waves,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { FACTORIES } from '../data/factories';
import SegThumb from './SegThumb';

interface NavEntry {
  to: string;
  label: string;
  icon: LucideIcon;
}

interface NavGroup {
  title?: string;
  items: NavEntry[];
}

const NAV: NavGroup[] = [
  { items: [{ to: '/', label: '总控大盘', icon: LayoutDashboard }] },
  {
    title: '工厂与车间',
    items: [
      ...Object.entries(FACTORIES).map(([id, factory]) => ({
        to: `/unit/${id}`,
        label: factory.name,
        icon: id === 'gas' ? Flame : id === 'water' ? Droplets : Factory,
      })),
      { to: '/unit/ctrl', label: '电控车间', icon: Cpu },
      { to: '/unit/quality', label: '品质管理部', icon: Award },
      { to: '/logistics', label: '智能物流仓储', icon: Truck },
    ],
  },
  { title: '公用工程', items: [{ to: '/wastewater', label: '污水站', icon: Waves }] },
  {
    title: '改善与 EHS',
    items: [
      { to: '/module/ehs', label: 'EHS 模块', icon: ShieldCheck },
      { to: '/module/lcia', label: 'LCIA 模块', icon: Wrench },
      { to: '/module/kaizen', label: '改善周模块', icon: Sparkles },
    ],
  },
  {
    title: '硬件标准',
    items: [
      { to: '/standard/vision', label: '工业视觉标准', icon: Camera },
      { to: '/standard/plc', label: '工业 PLC 标准', icon: Cpu },
    ],
  },
];

const THEME_KEY = 'fotile_liquid_v5';

const isActive = (to: string, path: string) => (to === '/' ? path === '/' : path.startsWith(to));

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now.toLocaleTimeString('zh-CN', { hour12: false });
}

export default function Layout() {
  const location = useLocation();
  const waterStation = isActive('/wastewater', location.pathname);
  const navigate = useNavigate();
  const clock = useClock();

  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // ── Sidebar search: ⌘K focuses, Enter opens the first match, Esc clears
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV;
    return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.label.toLowerCase().includes(q)) })).filter(
      (g) => g.items.length > 0,
    );
  }, [query]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setQuery('');
      e.currentTarget.blur();
    }
    if (e.key === 'Enter') {
      const first = groups[0]?.items[0];
      if (first) {
        navigate(first.to, { viewTransition: true });
        setQuery('');
        e.currentTarget.blur();
      }
    }
  };

  // ── Sliding selection highlight behind the active sidebar item
  const navRef = useRef<HTMLElement>(null);
  const hlRef = useRef<HTMLDivElement>(null);
  const placedRef = useRef(false);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const hl = hlRef.current;
    if (!nav || !hl) return;
    const place = () => {
      const el = nav.querySelector<HTMLElement>('.sb-item.is-active');
      if (!el) {
        hl.style.opacity = '0';
        return;
      }
      if (!placedRef.current) hl.style.transition = 'none';
      hl.style.opacity = '1';
      hl.style.height = `${el.offsetHeight}px`;
      hl.style.transform = `translateY(${el.offsetTop}px)`;
      if (!placedRef.current) {
        void hl.offsetWidth; // commit first position without animating
        hl.style.transition = '';
        placedRef.current = true;
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [location.pathname, groups]);

  // ── Toolbar hairline appears once content scrolls beneath it
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const flat = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
  const current = flat.find((e) => isActive(e.to, location.pathname)) ?? flat[0];

  return (
    <div className="app">
      <aside className="sidebar" aria-label="方太供应链 AIoT 模块导航">
        <Link to="/" viewTransition className="sb-brand">
          <span className="app-icon" aria-hidden="true">
            <Waypoints size={17} strokeWidth={2.2} />
          </span>
          <span>
            <div className="brand-title">方太供应链 AIoT</div>
            <div className="brand-caption">Smart Supply Chain</div>
          </span>
        </Link>

        <label className="sb-search">
          <Search size={14} />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKey}
            placeholder="搜索"
            aria-label="搜索模块"
          />
          {!query && <kbd className="sb-kbd">⌘K</kbd>}
        </label>

        <nav className="sb-nav" ref={navRef}>
          <div className="sb-highlight" ref={hlRef} />
          {groups.length === 0 && <div className="sb-empty">没有匹配“{query}”的模块</div>}
          {groups.map((g) => (
            <div key={g.title ?? 'root'}>
              {g.title && <div className="sb-group-title">{g.title}</div>}
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to, location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    viewTransition
                    className={`sb-item ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={16} strokeWidth={1.9} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sb-foot">
          <div className="sb-status">
            {waterStation ? <Waves size={13} /> : <span className="pulse-green" />}
            <span>{waterStation ? '污水站 · 本地演示' : 'MES / WMS 实时同步中'}</span>
          </div>
          <div className="seg-bar" role="radiogroup" aria-label="外观" style={{ width: '100%' }}>
            <SegThumb />
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'light'}
              className={`seg-btn ${theme === 'light' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setTheme('light')}
            >
              <Sun size={13} /> 浅色
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'dark'}
              className={`seg-btn ${theme === 'dark' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setTheme('dark')}
            >
              <Moon size={13} /> 深色
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className={`toolbar ${scrolled ? 'is-scrolled' : ''}`}>
          <div className="tb-navs">
            <button type="button" className="tb-btn" aria-label="后退" onClick={() => navigate(-1)}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="tb-btn" aria-label="前进" onClick={() => navigate(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="tb-title">
            <strong>{current.label}</strong>
            <span>{current.group ?? '方太供应链 AIoT'}</span>
          </div>
          <div className="tb-right">
            <span className="tb-clock">{clock}</span>
            <span className="live-capsule">
              {waterStation ? <Waves size={13} /> : <span className="pulse-green" />}
              <span className="num">{waterStation ? '污水站 · 只读演示' : '数据总线在线 · 28,460 节点'}</span>
            </span>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
