import { Suspense, useEffect, useRef, useState } from "react";
import { LoadingState } from "../components/LoadingState";
import { RouteErrorBoundary } from "../components/RouteErrorBoundary";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ChevronDown, ChevronRight, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useMediaQuery } from "../hooks/useMediaQuery";
import type { ThemePreference } from "../hooks/useTheme";
import { usePrivateOverlay } from "../hooks/usePrivateOverlay";
import { useExplorerData } from "../hooks/useExplorerData";
import { ExplorerDataProvider } from "../hooks/ExplorerDataProvider";
import { BifrostLogo, BifrostMark } from "../components/brand/BifrostMark";
import { CommandPalette } from "../components/search/CommandPalette";
import { OPEN_SEARCH_EVENT } from "../components/search/openSearch";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Tooltip } from "../components/ui/Tooltip";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { formatIsoDate } from "../data/dates";
import { ALL_GROUPS, NAV_GROUPS, SETTINGS_ITEM, SETTINGS_ITEMS, groupFor, isItemActive, routeMeta } from "./navigation";
import { PlannerProvider } from "../planner/PlannerProvider";
import { BackupReminder } from "../components/planner/BackupReminder";
import type { NavGroup, NavItem } from "./navigation";

interface AppShellContext {
  privateOverlay: ReturnType<typeof usePrivateOverlay>;
}

const APP_NAME = "Bifrost";
const COLLAPSE_KEY = "ap-nav-collapsed";
/** Sidebar groups the visitor has folded (a UI preference only; never planner data). */
const FOLDED_KEY = "ap-nav-folded";

const THEME_OPTIONS = [
  { value: "light" as const, label: "Light theme", icon: <Sun size={16} />, iconOnly: true },
  { value: "dark" as const, label: "Dark theme", icon: <Moon size={16} />, iconOnly: true },
  { value: "system" as const, label: "Match system theme", icon: <Monitor size={16} />, iconOnly: true },
];

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "true";
  } catch {
    return false;
  }
}

function readFolded(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

/** A labelled sidebar group. Its heading folds the group on wide screens; in the icon rail the heading becomes a
 * hairline divider (the text stays for screen readers) and groups cannot fold. A folded group that holds the
 * current page marks its heading, so the visitor never loses where they are. */
function SideNavGroup({ group, collapsed, folded, onToggle, active }: { group: NavGroup; collapsed: boolean; folded: boolean; onToggle: () => void; active: boolean }) {
  const bodyId = `navgroup-${group.key}`;
  const isFolded = folded && !collapsed;
  return (
    <div className="ap-navgroup" data-folded={isFolded ? "true" : undefined}>
      <h2 className="ap-navgroup__label">
        {collapsed ? (
          group.label
        ) : (
          <button type="button" className="ap-navgroup__toggle" aria-expanded={!isFolded} aria-controls={bodyId} data-active={isFolded && active ? "true" : undefined} onClick={onToggle}>
            <span>{group.label}</span>
            {isFolded && active && <span className="visually-hidden"> (contains the current page)</span>}
            <ChevronDown className="ap-navgroup__chevron" size={14} aria-hidden="true" />
          </button>
        )}
      </h2>
      <div className="ap-navgroup__body" id={bodyId} inert={isFolded}>
        <ul role="list" className="ap-navgroup__list">
          {group.items.map((item) => (
            <SideNavLink key={item.to} item={item} collapsed={collapsed} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function SideNavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  const accessibleName = item.planned ? `${item.label} (planned)` : item.label;
  const link = (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      className="ap-navlink"
      aria-label={collapsed ? accessibleName : undefined}
      onClick={onNavigate}
    >
      <Icon className="ap-navlink__icon" size={18} aria-hidden="true" />
      <span className="ap-navlink__label">{item.label}</span>
      {item.planned && (
        <span className="ap-navlink__tag" aria-hidden={collapsed ? "true" : undefined}>
          Planned
        </span>
      )}
    </NavLink>
  );
  return (
    <li>
      <Tooltip content={accessibleName} side="right" enabled={collapsed}>
        {link}
      </Tooltip>
    </li>
  );
}

function SnapshotInfo() {
  const state = useExplorerData();
  if (state.status !== "ready") return null;
  return (
    <span className="ap-header__snapshot">
      Catalogue snapshot <time dateTime={state.data.snapshotDate}>{formatIsoDate(state.data.snapshotDate)}</time>
    </span>
  );
}

function ShellFrame() {
  const { preference, setPreference } = useTheme();
  const privateOverlay = usePrivateOverlay();
  const [collapsedPref, setCollapsed] = useState(readCollapsed);
  // 768-1023px always shows the icon rail (no room for labels); the stored preference applies from 1024px.
  const railOnly = useMediaQuery("(min-width: 768px) and (max-width: 1023px)");
  const collapsed = collapsedPref || railOnly;
  const [folded, setFolded] = useState(readFolded);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  const meta = routeMeta(location.pathname);
  const pageTitle = meta?.item.title ?? "Page not found";
  const hasPrivate = privateOverlay.result.status === "ready";

  // Route change: update the document title and, when the path actually changed, move focus to the main
  // region (keyboard and screen-reader users start at the new content). Comparing against the previous path
  // (not a first-render flag) keeps this correct under React StrictMode's double-invoked effects.
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    document.title = `${pageTitle} · ${APP_NAME}`;
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    mainRef.current?.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }, [location.pathname, pageTitle]);

  // Global search: Ctrl+K / Cmd+K anywhere, or "/" when focus is not in a text field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) && !e.altKey) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    const onOpen = () => setSearchOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  function toggleCollapsed() {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, String(!c));
      } catch {
        /* UI preference only */
      }
      return !c;
    });
  }

  function toggleFolded(key: string) {
    setFolded((f) => {
      const next = f.includes(key) ? f.filter((k) => k !== key) : [...f, key];
      try {
        localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
      } catch {
        /* UI preference only */
      }
      return next;
    });
  }

  const currentGroup = groupFor(location.pathname);

  // Phones: keep the current page visible in the group's scrollable sub-nav (e.g. "About Bifrost" is last in Settings).
  const subnavRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = subnavRef.current;
    const active = ul?.querySelector<HTMLElement>(".active");
    if (!ul || !active) return;
    ul.scrollLeft = Math.max(0, active.offsetLeft - (ul.clientWidth - active.offsetWidth) / 2);
  }, [location.pathname]);

  return (
    <div className="ap-shell" data-nav={collapsed ? "collapsed" : "expanded"}>
      <a className="skip-link" href="#main-content" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        Skip to main content
      </a>

      <aside className="ap-sidebar" aria-label="Sidebar">
        <div className="ap-sidebar__brand">
          <Link to="/" className="ap-brand" aria-label={`${APP_NAME} home`}>
            <BifrostLogo size={30} />
          </Link>
          {!collapsed && (
            <Tooltip content="Collapse sidebar" side="bottom">
              <button type="button" className="ap-iconbtn ap-sidebar__collapse ap-sidebar__collapse--top" aria-label="Collapse sidebar" aria-expanded={true} onClick={toggleCollapsed}>
                <PanelLeftClose size={18} aria-hidden="true" />
              </button>
            </Tooltip>
          )}
        </div>
        <nav className="ap-sidebar__nav" aria-label="Primary">
          {NAV_GROUPS.map((group) => (
            <SideNavGroup
              key={group.key}
              group={group}
              collapsed={collapsed}
              folded={folded.includes(group.key)}
              onToggle={() => toggleFolded(group.key)}
              active={currentGroup?.key === group.key}
            />
          ))}
        </nav>
        <div className="ap-sidebar__footer">
          <nav aria-label="Settings">
            <ul role="list" className="ap-navgroup__list">
              {SETTINGS_ITEMS.map((item) => (
                <SideNavLink key={item.to} item={item} collapsed={collapsed} />
              ))}
            </ul>
          </nav>
          {collapsed && (
            <Tooltip content="Expand sidebar" side="right">
              <button type="button" className="ap-navlink ap-sidebar__collapse" aria-label="Expand sidebar" aria-expanded={false} onClick={toggleCollapsed}>
                <PanelLeftOpen className="ap-navlink__icon" size={18} aria-hidden="true" />
              </button>
            </Tooltip>
          )}
        </div>
      </aside>

      <div className="ap-shell__body">
        <header className="ap-header">
          <Link to="/" className="ap-header__mark" aria-label={`${APP_NAME} home`}>
            <BifrostMark size={28} />
          </Link>
          <nav className="ap-breadcrumbs" aria-label="Breadcrumb">
            <ol role="list">
              <li className="ap-breadcrumbs__root">
                <Link to="/">{APP_NAME}</Link>
              </li>
              {meta?.group && meta.item.to !== "/" && (
                <li className="ap-breadcrumbs__group">
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>{meta.group}</span>
                </li>
              )}
              {meta?.parent && (
                <li className="ap-breadcrumbs__group">
                  <ChevronRight size={14} aria-hidden="true" />
                  <Link to={meta.parent.to}>{meta.parent.label}</Link>
                </li>
              )}
              <li className="ap-breadcrumbs__current">
                <ChevronRight size={14} aria-hidden="true" />
                <span aria-current="page">{meta?.item.label ?? "Not found"}</span>
              </li>
            </ol>
          </nav>
          <div className="ap-header__actions">
            <button type="button" className="ap-searchbtn" onClick={() => setSearchOpen(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K /">
              <Search size={16} aria-hidden="true" />
              <span className="ap-searchbtn__label">Search</span>
              <kbd className="ap-kbd ap-searchbtn__kbd" aria-hidden="true">Ctrl K</kbd>
            </button>
            {hasPrivate && (
              <Link to={SETTINGS_ITEM.to} className="ap-header__private">
                <StatusIndicator tone="accent">Personal file loaded</StatusIndicator>
              </Link>
            )}
            <SnapshotInfo />
            <div className="ap-header__theme">
              <SegmentedControl<ThemePreference> label="Colour theme" size="sm" value={preference} options={THEME_OPTIONS} onChange={setPreference} />
            </div>
          </div>
        </header>

        {/* Phones: the pages of the current group, one tap away (the bottom bar switches groups). */}
        {currentGroup && (
          <nav className="ap-subnav" aria-label={`${currentGroup.label} pages`}>
            <ul role="list" ref={subnavRef}>
              {currentGroup.items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.to === "/"} className={() => `ap-subnav__link${isItemActive(item.to, location.pathname) ? " active" : ""}`}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <main id="main-content" className="ap-main" ref={mainRef} tabIndex={-1}>
          <BackupReminder />
          <RouteErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<LoadingState label="Loading page" />}>
              <Outlet context={{ privateOverlay } satisfies AppShellContext} />
            </Suspense>
          </RouteErrorBoundary>
          {/* REL-01: the public build says what it is on every page. */}
          <footer className="ap-footnote">
            <p>
              Bifrost is a research snapshot, not an official source. Confirm every deadline, fee and requirement on the official page
              before you apply. Your planner is saved only in this browser.
            </p>
          </footer>
        </main>
      </div>

      <nav className="ap-tabbar" aria-label="Primary (mobile)">
        {/* One tab per group; each lands on the group's first page and stays marked inside the group. */}
        <ul role="list">
          {ALL_GROUPS.map((group) => {
            const Icon = group.tab.icon;
            const landing = group.items[0].to;
            const inGroup = currentGroup?.key === group.key;
            const exact = location.pathname === landing;
            return (
              <li key={group.key}>
                <Link to={landing} className={`ap-tab${inGroup ? " active" : ""}`} aria-current={exact ? "page" : inGroup ? "true" : undefined}>
                  <Icon size={20} aria-hidden="true" />
                  <span>{group.tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

export function AppShell() {
  return (
    <ExplorerDataProvider>
      <PlannerProvider>
        <ShellFrame />
      </PlannerProvider>
    </ExplorerDataProvider>
  );
}

export type { AppShellContext };
