import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Award,
  Camera,
  Cpu,
  Droplets,
  Factory,
  Flame,
  LayoutDashboard,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  Wrench,
} from 'lucide-react';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof Factory;
  badge?: string;
  warmBadge?: boolean;
}

const UNIT_NAV: NavEntry[] = [
  { to: '/unit/elec1', label: '电器一厂', icon: Factory },
  { to: '/unit/elec2', label: '电器二厂', icon: Factory },
  { to: '/unit/elec3', label: '电器三厂', icon: Factory },
  { to: '/unit/gas', label: '燃气工厂', icon: Flame },
  { to: '/unit/water', label: '净水机工厂', icon: Droplets },
  { to: '/unit/ctrl', label: '电控车间', icon: Cpu, badge: 'SMT 孪生', warmBadge: true },
  { to: '/unit/quality', label: '品质管理部', icon: Award },
  { to: '/logistics', label: '智能物流仓储', icon: Truck, badge: '3D 仓库' },
];

const KAIZEN_EHS_NAV: NavEntry[] = [
  { to: '/module/ehs', label: 'EHS 模块', icon: ShieldCheck },
  { to: '/module/lcia', label: 'LCIA 模块', icon: Wrench },
  { to: '/module/kaizen', label: '改善周模块', icon: Sparkles },
];

const HARDWARE_STD_NAV: NavEntry[] = [
  { to: '/standard/vision', label: '工业视觉标准', icon: Camera },
  { to: '/standard/plc', label: '工业 PLC 标准', icon: Cpu },
];

const ALL_ENTRIES: NavEntry[] = [
  { to: '/', label: '集团总控大盘', icon: LayoutDashboard },
  ...UNIT_NAV,
  ...KAIZEN_EHS_NAV,
  ...HARDWARE_STD_NAV,
];

export default function Layout() {
  const location = useLocation();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('fotile_liquid_v5');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('fotile_liquid_v5', theme);
  }, [theme]);

  const current =
    ALL_ENTRIES.find((e) =>
      e.to === '/' ? location.pathname === '/' : location.pathname.startsWith(e.to),
    ) ?? ALL_ENTRIES[0];

  const renderGroup = (title: string, items: NavEntry[]) => (
    <div className="nav-section">
      <div className="nav-cat-title">{title}</div>
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.to === '/'
            ? location.pathname === '/'
            : location.pathname.startsWith(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`nav-item ${active ? 'active' : ''}`}
          >
            <span className="nav-item-left">
              <Icon size={15} style={{ opacity: active ? 1 : 0.72 }} />
              <span>{item.label}</span>
            </span>
            {item.badge && (
              <span className={`nav-badge ${item.warmBadge ? 'nav-badge-warm' : ''}`}>
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Subtle Apple Liquid Flow Ambient Mesh */}
      <div className="liquid-backdrop" aria-hidden="true">
        <div className="liquid-orb orb-a" />
        <div className="liquid-orb orb-b" />
        <div className="liquid-orb orb-c" />
      </div>

      <div className="shell">
        {/* Left Liquid-Glass Sidebar */}
        <aside className="sidebar" aria-label="方太供应链 AIoT 模块导航">
          <Link to="/" className="brand-header">
            <span className="brand-gem" aria-hidden="true" />
            <div>
              <div className="brand-title">方太供应链 AIoT</div>
              <div className="brand-caption">FOTILE Smart Supply Chain</div>
            </div>
          </Link>

          <div className="nav-section">
            <Link
              to="/"
              className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}
            >
              <span className="nav-item-left">
                <LayoutDashboard size={15} />
                <span>整体产量与总控首页</span>
              </span>
            </Link>
          </div>

          {renderGroup('工厂 · 车间 · 业务部门', UNIT_NAV)}
          {renderGroup('改善与 EHS 类', KAIZEN_EHS_NAV)}
          {renderGroup('硬件标准类', HARDWARE_STD_NAV)}

          <div className="sidebar-foot">
            <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }} className="num">
              MES / WMS 实时同步
            </span>
            <button
              type="button"
              className="theme-pill"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
              <span>{theme === 'light' ? '深色' : '浅色'}</span>
            </button>
          </div>
        </aside>

        {/* Right Main Stage */}
        <div className="main">
          <header className="topbar">
            <div className="topbar-crumb">
              <span>方太供应链 AIoT</span>
              <span style={{ opacity: 0.35 }}>/</span>
              <strong>{current.label}</strong>
            </div>

            <div className="topbar-right">
              <div className="live-capsule num">
                <span className="pulse-green" />
                <span>数据总线在线 · 28,460 节点</span>
              </div>
            </div>
          </header>

          <main className="content">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
