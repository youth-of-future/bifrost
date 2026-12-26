import type { LucideIcon } from "lucide-react";
import {
  Award,
  Bookmark,
  CalendarDays,
  ClipboardList,
  DatabaseBackup,
  Earth,
  FileText,
  GitCompareArrows,
  GraduationCap,
  Info,
  LayoutDashboard,
  ListChecks,
  Microscope,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  /** Page heading (sentence case). */
  title: string;
  icon: LucideIcon;
  /** Not built yet: shown with a "Planned" tag and routed to a clearly-labelled placeholder. (No item uses this
   * after AP-06; the mechanism stays for future phases.) */
  planned?: { phase: string; description: string };
}

export interface NavGroup {
  /** Stable key (stored when a group is folded in the sidebar). */
  key: string;
  label: string;
  /** Mobile tab: label, icon and where it lands (the group's first page). */
  tab: { label: string; icon: LucideIcon };
  items: NavItem[];
}

// AP-09.1D: the Stave information architecture. Pages are grouped by the job the visitor is doing: keep track
// (Workspace), find options (Discover), choose between them (Decide), then apply (Apply). Every route is unchanged;
// only Compare moves from Discover to Decide, next to the shortlist it compares.
export const NAV_GROUPS: NavGroup[] = [
  {
    key: "workspace",
    label: "Workspace",
    tab: { label: "Overview", icon: LayoutDashboard },
    items: [
      { to: "/", label: "Overview", title: "Overview", icon: LayoutDashboard },
      { to: "/calendar", label: "Calendar", title: "Deadline calendar", icon: CalendarDays },
      { to: "/tasks", label: "Tasks", title: "Tasks", icon: ListChecks },
    ],
  },
  {
    key: "discover",
    label: "Discover",
    tab: { label: "Discover", icon: GraduationCap },
    items: [
      { to: "/programmes", label: "Programmes", title: "Explore programmes", icon: GraduationCap },
      { to: "/scholarships", label: "Scholarships", title: "Explore scholarships", icon: Award },
      { to: "/countries", label: "Countries", title: "Countries", icon: Earth },
      { to: "/research", label: "Research", title: "Research and sports evidence", icon: Microscope },
    ],
  },
  {
    key: "decide",
    label: "Decide",
    tab: { label: "Decide", icon: Bookmark },
    items: [
      { to: "/shortlist", label: "Shortlist", title: "My shortlist", icon: Bookmark },
      { to: "/compare", label: "Compare", title: "Compare programmes", icon: GitCompareArrows },
    ],
  },
  {
    key: "apply",
    label: "Apply",
    tab: { label: "Apply", icon: ClipboardList },
    items: [
      { to: "/applications", label: "Applications", title: "My applications", icon: ClipboardList },
      { to: "/documents", label: "Documents", title: "My documents", icon: FileText },
      { to: "/referees", label: "Referees", title: "Referees", icon: UsersRound },
      { to: "/finances", label: "Finances", title: "Finances", icon: Wallet },
    ],
  },
];

export const SETTINGS_ITEMS: NavItem[] = [
  { to: "/settings/profile", label: "My profile", title: "My profile", icon: UserRound },
  { to: "/settings/backup", label: "Backup and restore", title: "Backup and restore", icon: DatabaseBackup },
  { to: "/settings/data", label: "Data & privacy", title: "Data & privacy", icon: ShieldCheck },
  { to: "/settings/about", label: "About Bifrost", title: "About Bifrost", icon: Info },
];
/** The Data & privacy page (target of the header's "personal file loaded" status). */
export const SETTINGS_ITEM: NavItem = SETTINGS_ITEMS[2];

export const ALL_NAV_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), ...SETTINGS_ITEMS];

/** Detail routes under a section: /programmes/PRG-1 belongs to Programmes, and so on. */
const DETAIL_PARENTS: { prefix: string; parent: string; label: string; title: string; nameFromPath?: boolean }[] = [
  { prefix: "/programmes/", parent: "/programmes", label: "Programme", title: "Programme profile" },
  { prefix: "/scholarships/", parent: "/scholarships", label: "Scholarship", title: "Scholarship profile" },
  { prefix: "/applications/", parent: "/applications", label: "Application", title: "Application" },
  // AP-07.1: country pages use the public country name from the path (e.g. "Countries > Germany").
  { prefix: "/countries/", parent: "/countries", label: "Country", title: "Country profile", nameFromPath: true },
];

function decodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

/** Route -> breadcrumb trail (group, page, optional parent). Unknown routes return null (the 404 page sets its
 * own title). */
export function routeMeta(pathname: string): { group: string | null; item: NavItem; parent?: NavItem } | null {
  for (const g of NAV_GROUPS) {
    const item = g.items.find((i) => i.to === pathname);
    if (item) return { group: g.label, item };
  }
  const setting = SETTINGS_ITEMS.find((i) => i.to === pathname);
  if (setting) return { group: "Settings", item: setting };
  for (const d of DETAIL_PARENTS) {
    if (pathname.startsWith(d.prefix) && pathname.length > d.prefix.length) {
      const g = NAV_GROUPS.find((x) => x.items.some((i) => i.to === d.parent))!;
      const parent = g.items.find((i) => i.to === d.parent)!;
      const name = d.nameFromPath ? decodeSegment(pathname.slice(d.prefix.length).split("/")[0]) : null;
      return { group: g.label, parent, item: { ...parent, to: pathname, label: name ?? d.label, title: name ? `${name} · ${d.title}` : d.title } };
    }
  }
  return null;
}

/** The settings pages as a group (sidebar footer on wide screens, the fifth tab on phones). */
export const SETTINGS_GROUP: NavGroup = { key: "settings", label: "Settings", tab: { label: "Settings", icon: Settings }, items: SETTINGS_ITEMS };

/** Every group in mobile-tab order. */
export const ALL_GROUPS: NavGroup[] = [...NAV_GROUPS, SETTINGS_GROUP];

function itemMatches(to: string, pathname: string): boolean {
  return to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
}

/** The group a route belongs to (detail routes belong to their list's group); null for unknown routes. */
export function groupFor(pathname: string): NavGroup | null {
  return ALL_GROUPS.find((g) => g.items.some((i) => itemMatches(i.to, pathname))) ?? null;
}

/** Whether a nav item is the current page or an ancestor of it. */
export function isItemActive(to: string, pathname: string): boolean {
  return itemMatches(to, pathname);
}
