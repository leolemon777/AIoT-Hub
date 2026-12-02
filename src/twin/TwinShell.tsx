import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  Crosshair,
  Maximize2,
  Minimize2,
  Navigation,
  PanelLeft,
  Pause,
  Play,
  RotateCcw,
  X,
  type LucideIcon,
} from 'lucide-react';
import SegThumb from '../components/SegThumb';
import type { ViewPreset } from './engine';

export type Tone = 'ok' | 'warn' | 'info' | 'neutral';

export interface TwinLabel {
  id: string;
  code: string;
  text: string;
  tone?: Tone;
}

const PANEL_INSET = 296;

/* ── HUD state hook ───────────────────────────────────────── */

export function useTwinHud() {
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const labelEls = useRef<Record<string, HTMLDivElement | null>>({});
  const [panelOpen, setPanelOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [hint, setHint] = useState(false);
  const hintTimer = useRef(0);
  const hintShown = useRef(0);

  const showHint = useCallback(() => {
    const now = performance.now();
    if (now - hintShown.current < 2600 && hintTimer.current) return;
    hintShown.current = now;
    setHint(true);
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => {
      setHint(false);
      hintTimer.current = 0;
    }, 1700);
  }, []);

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      window.clearTimeout(hintTimer.current);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  }, []);

  return { stageRef, hostRef, labelEls, panelOpen, setPanelOpen, fullscreen, toggleFullscreen, hint, showHint };
}

export type TwinHud = ReturnType<typeof useTwinHud>;

/* ── Shell ────────────────────────────────────────────────── */

export interface TimelineProps {
  playing: boolean;
  onToggle: () => void;
  onReset: () => void;
  clock: string;
  minutes: number;
  max: number;
  onScrub: (v: number) => void;
  speed: number;
  speeds: readonly number[];
  onSpeed: (v: number) => void;
  ticks: string[];
}

interface TwinShellProps {
  hud: TwinHud;
  icon: LucideIcon;
  kicker: string;
  title: string;
  views: ViewPreset[];
  activeView: string | null;
  onView: (v: ViewPreset) => void;
  labels: TwinLabel[];
  tip: string | null;
  panel: ReactNode;
  status?: ReactNode;
  inspector: ReactNode | null;
  timeline: TimelineProps;
  onEscape?: () => void;
}

/** Keeps the last non-null node around briefly so panels can animate out. */
function useLatched<T>(value: T | null, ms = 260): T | null {
  const [latched, setLatched] = useState(value);
  useEffect(() => {
    if (value !== null) {
      setLatched(value);
      return;
    }
    const id = window.setTimeout(() => setLatched(null), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return value ?? latched;
}

export default function TwinShell(p: TwinShellProps) {
  const { hud } = p;
  const Icon = p.icon;
  const inspector = useLatched(p.inspector);
  const tipText = useLatched(p.tip, 200);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') {
      e.preventDefault();
      p.timeline.onToggle();
    } else if (/^[1-9]$/.test(e.key)) {
      const v = p.views[Number(e.key) - 1];
      if (v) p.onView(v);
    } else if (e.key === 'f' || e.key === 'F') {
      hud.toggleFullscreen();
    } else if (e.key === '\\') {
      hud.setPanelOpen((o) => !o);
    } else if (e.key === 'Escape') {
      p.onEscape?.();
    }
  };

  return (
    <div
      ref={hud.stageRef}
      className="tw-stage"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === 'CANVAS')
          e.currentTarget.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      }}
      data-panel={hud.panelOpen ? 'open' : 'closed'}
      data-inset-left={hud.panelOpen ? PANEL_INSET : 0}
      data-inset-right={p.inspector ? 308 : 0}
      data-inset-top={64}
      data-inset-bottom={84}
    >
      <div ref={hud.hostRef} className="tw-canvas" />

      <div className="tw-labels" aria-hidden="true">
        {p.labels.map((l) => (
          <div
            key={l.id}
            ref={(el) => {
              hud.labelEls.current[l.id] = el;
            }}
            className="tw-label"
            data-tone={l.tone ?? 'info'}
            data-hidden="1"
          >
            <div className="tw-label-inner">
              <span className="tw-label-pill">
                <i />
                <b>{l.code}</b>
                <span>{l.text}</span>
              </span>
              <span className="tw-label-stem" />
            </div>
          </div>
        ))}
        <div className="tw-label tw-tip" data-twin-tip="" data-hidden="1">
          <div className="tw-label-inner">
            <span className="tw-tip-pill">{tipText}</span>
          </div>
        </div>
      </div>

      <header className="tw-toolbar" data-occlude="">
        <div className="tw-title">
          <button
            type="button"
            className="tw-icon-btn"
            aria-label={hud.panelOpen ? '收起侧栏' : '展开侧栏'}
            aria-pressed={hud.panelOpen}
            title="侧栏 (\)"
            onClick={() => hud.setPanelOpen((o) => !o)}
          >
            <PanelLeft size={16} />
          </button>
          <span className="tw-app-icon" aria-hidden="true">
            <Icon size={15} strokeWidth={2.1} />
          </span>
          <div className="tw-title-copy">
            <div className="tw-kicker">
              <span className="pulse-green" />
              {p.kicker}
            </div>
            <div className="tw-title-text">{p.title}</div>
          </div>
        </div>

        <div className="seg-bar tw-views" role="tablist" aria-label="视角">
          <SegThumb />
          {p.views.map((v, i) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={p.activeView === v.key}
              className={`seg-btn ${p.activeView === v.key ? 'active' : ''}`}
              title={`${v.label}（${i + 1}）`}
              onClick={() => p.onView(v)}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="tw-tools">
          <button
            type="button"
            className="tw-icon-btn"
            aria-label={hud.fullscreen ? '退出全屏' : '全屏'}
            title="全屏 (F)"
            onClick={hud.toggleFullscreen}
          >
            {hud.fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </header>

      <aside className="tw-panel" data-occlude={hud.panelOpen ? '' : undefined} aria-hidden={!hud.panelOpen}>
        {p.panel}
      </aside>

      {p.status && (
        <div className="tw-status-wrap" data-occlude="">
          {p.status}
        </div>
      )}

      <div className={`tw-inspector ${p.inspector ? 'is-open' : ''}`} data-occlude={p.inspector ? '' : undefined}>
        {inspector}
      </div>

      <Timeline {...p.timeline} />

      <div className={`tw-hint ${hud.hint ? 'is-on' : ''}`} role="status">
        <kbd>⌘</kbd> + 滚动 或 双指捏合 缩放 · 拖动旋转 · 右键平移
      </div>
    </div>
  );
}

function Timeline(t: TimelineProps) {
  const pct = (t.minutes / t.max) * 100;
  return (
    <div className="tw-timeline" data-occlude="">
      <button
        type="button"
        className="tw-play"
        aria-label={t.playing ? '暂停仿真' : '播放仿真'}
        title="播放 / 暂停 (空格)"
        onClick={t.onToggle}
      >
        {t.playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </button>
      <button type="button" className="tw-icon-btn" aria-label="回到起点" title="回到起点" onClick={t.onReset}>
        <RotateCcw size={14} />
      </button>
      <span className="tw-clock">{t.clock}</span>
      <div className="tw-scrub">
        <input
          type="range"
          min={0}
          max={t.max}
          step={1}
          value={Math.round(t.minutes)}
          onChange={(e) => t.onScrub(Number(e.target.value))}
          className="tw-range"
          aria-label="回放时间轴"
          style={{ '--p': `${pct}%` } as CSSProperties}
        />
        <div className="tw-ticks">
          {t.ticks.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      </div>
      <div className="seg-bar tw-speed" role="radiogroup" aria-label="仿真倍速">
        <SegThumb />
        {t.speeds.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={t.speed === s}
            className={`seg-btn ${t.speed === s ? 'active' : ''}`}
            onClick={() => t.onSpeed(s)}
          >
            {s}×
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Panel building blocks ────────────────────────────────── */

export function HudSection({
  icon: SIcon,
  title,
  aside,
  children,
}: {
  icon: LucideIcon;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="tw-section">
      <header>
        <SIcon size={13} strokeWidth={2.1} />
        <span>{title}</span>
        {aside && <em>{aside}</em>}
      </header>
      {children}
    </section>
  );
}

export function HudStat({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="tw-stat">
      <div className="tw-stat-label">{label}</div>
      <div className="tw-stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
    </div>
  );
}

export function HudSeg<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { key: T; label: string; icon: LucideIcon }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg-bar tw-seg" role="radiogroup">
      <SegThumb />
      {options.map(({ key, label, icon: OIcon }) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          className={`seg-btn ${value === key ? 'active' : ''}`}
          onClick={() => onChange(key)}
        >
          <OIcon size={13} />
          {label}
        </button>
      ))}
    </div>
  );
}

export function HudRow({
  tone = 'ok',
  title,
  sub,
  value,
  onClick,
}: {
  tone?: Tone;
  title: string;
  sub?: string;
  value?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button type="button" className="tw-row" onClick={onClick}>
      <i className="tw-dot" data-tone={tone} />
      <span className="tw-row-copy">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {value !== undefined && <span className="tw-row-val">{value}</span>}
      <Navigation size={12} className="tw-row-go" />
    </button>
  );
}

export function HudBar({ label, pct, value, color }: { label: string; pct: number; value: string; color: string }) {
  return (
    <div className="tw-bar-row">
      <span>{label}</span>
      <div className="tw-bar">
        <i style={{ width: `${pct}%`, background: color }} />
      </div>
      <b>{value}</b>
    </div>
  );
}

/** Small column chart, e.g. the reflow oven zone profile. */
export function MiniBars({ values, max, colors, labels }: { values: number[]; max: number; colors: string[]; labels: string[] }) {
  return (
    <div className="tw-minibars">
      {values.map((v, i) => (
        <div key={labels[i]} className="tw-minibar" title={`${labels[i]} · ${v}°C`}>
          <i style={{ height: `${Math.max(8, (v / max) * 100)}%`, background: colors[i], animationDelay: `${i * 35}ms` }} />
          <span>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export interface InspectorProps {
  icon: LucideIcon;
  kicker: string;
  title: string;
  tone: Tone;
  status: string;
  rows: [string, ReactNode][];
  extra?: ReactNode;
  following?: boolean;
  onFollow?: () => void;
  onLocate: () => void;
  onClose: () => void;
}

export function InspectorCard(p: InspectorProps) {
  const IIcon = p.icon;
  return (
    <div className="tw-insp">
      <header className="tw-insp-head">
        <span className="tw-insp-icon" data-tone={p.tone}>
          <IIcon size={16} />
        </span>
        <div className="tw-insp-copy">
          <div className="tw-insp-kicker">{p.kicker}</div>
          <div className="tw-insp-title">{p.title}</div>
        </div>
        <button type="button" className="tw-icon-btn tw-insp-close" aria-label="关闭" onClick={p.onClose}>
          <X size={14} />
        </button>
      </header>
      <div className="tw-insp-status" data-tone={p.tone}>
        <i />
        {p.status}
      </div>
      <dl className="tw-insp-rows">
        {p.rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {p.extra}
      <div className="tw-insp-actions">
        <button type="button" className="tw-btn" onClick={p.onLocate}>
          <Crosshair size={13} /> 定位
        </button>
        {p.onFollow && (
          <button type="button" className={`tw-btn ${p.following ? 'is-on' : ''}`} onClick={p.onFollow}>
            <Navigation size={13} /> {p.following ? '跟随中' : '跟随'}
          </button>
        )}
      </div>
    </div>
  );
}

/** Formats minutes since shift start as a wall clock. */
export function wallClock(startHour: number, minutes: number) {
  const sec = Math.floor((startHour * 60 + minutes) * 60);
  const hh = Math.floor(sec / 3600) % 24;
  const mm = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
