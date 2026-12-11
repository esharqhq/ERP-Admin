import {
  Link2,
  LayoutDashboard,
  Users,
  Building2,
  Home,
  Truck,
  ClipboardList,
  FolderOpen,
  Settings,
  TicketCheck,
  CalendarOff,
  CalendarCheck,
  Briefcase,
  Inbox,
  Phone,
  Megaphone,
  Award,
  MessageSquareWarning,
} from "lucide-react"
import { type LucideIcon } from "lucide-react"

/**
 * Which badge treatment a row uses, from the "Counts mean work waiting" rule in
 * `../assets/Uyer-Admin-Sidebar.dc.html`. The kind is a property of the row —
 * a queue is a queue whatever today's number is — so it is declared here, while
 * the number itself has to arrive from the backend. There is no counts endpoint
 * yet (the spec files one under "Confirm before build" and BACKEND-ASKS.md now
 * carries the ask), so every row below renders no badge at all for now.
 *
 * - `queue`    white pill, forest text — a queue this operator owns and clears.
 * - `waiting`  red pill, white text — a person is waiting on a reply.
 * - `expiring` amber dot, no number — something lapses soon.
 * - `total`    plain mono number — a total, not an alert.
 */
export type NavBadgeKind = "queue" | "waiting" | "expiring" | "total"

export type NavItem = {
  title: string
  labelKey: string
  url: string
  icon: LucideIcon
  /** Backend [RequirePermission] code gating this section; omit for always-visible. */
  permission?: string
  /** Visible if the admin holds ANY of these codes (use instead of `permission` for grouped entry points). */
  anyOf?: string[]
  /** Badge treatment for this row; omit for a row that never carries a count. */
  badge?: NavBadgeKind
}

export type NavGroup = {
  id: string
  label: string
  labelKey: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    labelKey: "nav.dashboard",
    items: [
      { title: "Overview",       labelKey: "nav.overview",       url: "/dashboard",               icon: LayoutDashboard },
    ],
  },
  {
    id: "worker",
    label: "Worker",
    labelKey: "nav.worker",
    items: [
      { title: "Workers",     labelKey: "nav.workers",     url: "/dashboard/workers",          icon: Users,         permission: "worker:list", badge: "total" },
      { title: "Schedule",    labelKey: "nav.tasks",       url: "/dashboard/tasks",            icon: ClipboardList, permission: "task:list_any", badge: "total" },
      { title: "Dispatching", labelKey: "nav.dispatching", url: "/dashboard/dispatch",         icon: Truck,         permission: "task:assign_worker_any", badge: "expiring" },
      // F-07 ·5 — disputed days wait here for an admin's ruling. `queue` badge
      // renders nothing until `navBadgeCounts` is fed by the aggregate endpoint.
      { title: "Complaints",  labelKey: "nav.complaints",  url: "/dashboard/complaints",      icon: MessageSquareWarning, permission: "task:list_any", badge: "queue" },
      { title: "Leave",       labelKey: "nav.leave",       url: "/dashboard/leave",            icon: CalendarOff,   permission: "worker_leave_request:list_any", badge: "queue" },
      { title: "Skill Requests", labelKey: "nav.skillRequests", url: "/dashboard/skill-requests", icon: Award,      permission: "worker_profession_request:read", badge: "queue" },
      { title: "Attendance",  labelKey: "nav.attendance",  url: "/dashboard/attendance",       icon: CalendarCheck, permission: "system:attendance:read" },
      { title: "Documents",   labelKey: "nav.documents",   url: "/dashboard/worker-documents", icon: FolderOpen,    permission: "worker:list", badge: "queue" },
    ],
  },
  {
    id: "owner",
    label: "Owner",
    labelKey: "nav.owner",
    items: [
      { title: "Owners",     labelKey: "nav.owners",     url: "/dashboard/owners",          icon: Building2,  permission: "owner:list", badge: "total" },
      // Gated on `owner:list`, not on `task_group:create_any` (110038): 110038
      // is SUPER_ADMIN-only, and a MODERATOR should reach this page and see the
      // account and its order history. The form disables itself.
      { title: "Walk-in",    labelKey: "nav.walkIn",     url: "/dashboard/walk-in",         icon: Phone,      permission: "owner:list" },
      { title: "Properties", labelKey: "nav.properties", url: "/dashboard/properties",      icon: Home,       permission: "property:list" },
      // Same label and same icon as the worker group's entry: one workspace, two
      // subjects. Contract authoring lives *inside* this screen, which is why the
      // owner group no longer carries a separate Contracts entry.
      { title: "Documents",  labelKey: "nav.documents",  url: "/dashboard/owner-documents", icon: FolderOpen, permission: "kyc:read" },
    ],
  },
  {
    id: "agency",
    label: "Agency",
    labelKey: "nav.agency",
    // Ordered list first, queue second: Agencies is the register an operator
    // opens to look something up, Requests is where work arrives.
    //
    // The gates are the real codes from `index/permissions/registry.md`, and they
    // flow into `resolveRouteGate` for the list page only; a detail route
    // (`/dashboard/agency-requests/{id}`) has its own line in
    // `DETAIL_ROUTE_GATES`.
    //
    // A row whose gate the admin fails is hidden (`visibleNavGroups`). MODERATOR
    // holds `agency_application:read` and NOT `agency:read`
    // (`DatabaseSeeder.cs:1954,1960`), so for them Agencies is the one of these
    // two that does not appear.
    items: [
      { title: "Agencies", labelKey: "nav.agencies",       url: "/dashboard/agencies",         icon: Briefcase, permission: "agency:read" },
      { title: "Requests", labelKey: "nav.agencyRequests", url: "/dashboard/agency-requests", icon: Inbox, permission: "agency_application:read", badge: "waiting" },
      // MODERATOR *does* hold `agency_link:read_any`, so this is the one Agency
      // row that opens live for them — and the screen behind it renders
      // completely with every write action absent.
      { title: "Links",    labelKey: "nav.agencyLinks",    url: "/dashboard/agency-links",     icon: Link2, permission: "agency_link:read_any" },
    ],
  },
  {
    id: "system",
    label: "System",
    labelKey: "nav.system",
    items: [
      { title: "Broadcasts", labelKey: "nav.broadcasts", url: "/dashboard/notifications/broadcasts", icon: Megaphone, permission: "notification:broadcast" },
      { title: "Support",  labelKey: "nav.support",  url: "/dashboard/support",  icon: TicketCheck,
        anyOf: ["conversation:list_any", "support_ticket:list_any"], badge: "waiting" },
      { title: "Settings", labelKey: "nav.settings", url: "/dashboard/settings", icon: Settings,
        anyOf: ["system:settings:read", "admin:list", "system:permission:read", "system:audit:read", "profession:create"] },
    ],
  },
]

export const navItems: NavItem[] = navGroups.flatMap((g) => g.items)

/** Whether an admin holding `permissions` may open this row. An ungated row is open to all. */
export function canSeeNavItem(item: NavItem, permissions: ReadonlySet<string>): boolean {
  if (item.anyOf) return item.anyOf.some((p) => permissions.has(p))
  return !item.permission || permissions.has(item.permission)
}

/**
 * The nav as this admin may use it. Rows they cannot open are left out, and so
 * is any group with no rows left, so no header stands over nothing.
 *
 * Hidden, not dimmed: the design's decision #05 says "The nav item is hidden,
 * not disabled", and on 2026-10-08 the product owner chose it over the dim +
 * lock rows the panel shipped before. A moderator saw 14 locked rows out of
 * 20. Hiding is not the protection, either way: every route's API still answers
 * 403 to an admin without the grant.
 */
export function visibleNavGroups(
  groups: NavGroup[],
  permissions: ReadonlySet<string>,
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canSeeNavItem(item, permissions)),
    }))
    .filter((group) => group.items.length > 0)
}

// ── Route access control ─────────────────────────────────────────────────────
// The permission a page URL needs before `RouteGuard` renders it (see
// `lib/route-access.ts`). Backend still enforces every [RequirePermission]
// independently — this layer is UX only.

export type RouteGate = { permission?: string; anyOf?: string[] }

/** The Countries pages' gate — any one of the four FND-1 country/city write grants. */
export const COUNTRY_PAGE_GRANTS: string[] = ["country:create", "country:update", "city:create", "city:update"]

/**
 * Gates for pages that are NOT nav items (settings sub-pages). Each one is the
 * permission of the request the page makes on load.
 */
const EXTRA_ROUTE_GATES: { path: string; permission?: string; anyOf?: string[] }[] = [
  { path: "/dashboard/settings/admins",              permission: "admin:list" },
  { path: "/dashboard/settings/admins/presets",      permission: "system:permission:read" },
  { path: "/dashboard/settings/audit",               permission: "system:audit:read" },
  // These two lists are served to any signed-in admin (ProfessionsController.List,
  // PropertyCategoriesController.List: `[Authorize]` only). The pages are for
  // managing them, so either write grant opens them; one grant alone must not.
  { path: "/dashboard/settings/professions",         anyOf: ["profession:create", "profession:update"] },
  { path: "/dashboard/settings/property-categories", anyOf: ["property_category:create", "property_category:update"] },
  // Same shape: GET /api/nationalities is open to any signed-in caller, and the
  // page manages the list (worker-personal-details §3.2).
  { path: "/dashboard/settings/nationalities",       anyOf: ["nationality:create", "nationality:update"] },
  // Same shape: GET /api/worker-doc-types is open to any signed-in caller.
  { path: "/dashboard/settings/document-types",      anyOf: ["worker_doc_type:create", "worker_doc_type:update"] },
  // Both reads (GET /api/countries, …/{id}/cities) are public. The pages manage
  // the two lists, so any of the four write grants opens them — a city grant
  // alone must reach a country to add a city to it (fnd-1 §6).
  { path: "/dashboard/settings/countries",           anyOf: COUNTRY_PAGE_GRANTS },
  // Its load request is the worker list; a picked worker's days need worker:read.
  { path: "/dashboard/settings/availability",        permission: "worker:list" },
]

/**
 * Gates for detail pages. `*` stands for one path segment (the id). Each gate
 * is the `x-permission` of the request the page makes on load, read from the
 * live swagger on 2026-12-08, and it is NOT its list's gate: task detail needs
 * `task_group:read_any` where the list needs `task:list_any`, worker detail
 * `worker:read` where the list needs `worker:list`, an owner's documents
 * `kyc:review` where the queue needs `kyc:read`. Inheriting the list's gate
 * would bounce an admin from a page the API would serve them.
 *
 * Not here: `/dashboard/properties/*`. `GET /api/properties/{id}` checks
 * `property:read` scoped to the property and has no global grant to name, so
 * that page is left to the API's 403.
 */
const DETAIL_ROUTE_GATES: { path: string; permission?: string; anyOf?: string[] }[] = [
  { path: "/dashboard/owners/*",                      permission: "owner:read" },                      // GET /api/owners/{id}
  { path: "/dashboard/owner-documents/*",             permission: "kyc:review" },                      // GET /api/admin/kyc/{ownerProfileId}
  { path: "/dashboard/workers/*",                     permission: "worker:read" },                     // GET /api/admin/workers/{id}
  { path: "/dashboard/worker-documents/*",            permission: "worker:read" },                     // GET /api/admin/workers/{id}
  { path: "/dashboard/skill-requests/*",              permission: "worker_profession_request:read" },  // GET /api/admin/worker-skill-requests/{id}
  { path: "/dashboard/agency-requests/*",             permission: "agency_application:read" },         // GET /api/agency-applications/{id}
  { path: "/dashboard/tasks/*",                       permission: "task_group:read_any" },             // GET /api/tasks/groups/{id}
  { path: "/dashboard/tasks/day/*",                   permission: "task:read_any" },                   // GET /api/tasks/{taskId}
  { path: "/dashboard/complaints/*",                  permission: "task:read_any" },                   // GET /api/tasks/{taskId}
  { path: "/dashboard/support/*",                     permission: "support_ticket:read_any" },         // GET /api/support-tickets/{id}
  { path: "/dashboard/notifications/broadcasts/*",    permission: "notification:broadcast" },          // GET /api/broadcasts/{id}
  { path: "/dashboard/notifications/broadcasts/*/edit", permission: "notification:broadcast" },
  { path: "/dashboard/settings/admins/*",             permission: "admin:read" },                      // GET /api/admin/users/{id}
  // GET /api/countries + …/{id}/cities are public; the page manages a country's cities.
  { path: "/dashboard/settings/countries/*",          anyOf: COUNTRY_PAGE_GRANTS },
]

/**
 * Static pages that sit where a detail page's id would. Next routes them to
 * their own page, not to the `[id]` one, so a `*` gate must not claim them.
 * They stay ungated, as before. (`settings/admins/presets` has its own exact
 * gate above, which is checked first.)
 */
const STATIC_SIBLINGS = new Set([
  "/dashboard/owners/deleted",
  "/dashboard/properties/deleted",
  "/dashboard/workers/deleted",
  "/dashboard/notifications/broadcasts/new",
])

function matchesPattern(pattern: string, page: string): boolean {
  const want = pattern.split("/")
  const got = page.split("/")
  return want.length === got.length && want.every((seg, i) => seg === "*" ? got[i] !== "" : seg === got[i])
}

/**
 * The gate for this page (locale stripped, e.g. "/dashboard/owners"), or
 * `null` for an ungated one.
 *
 * ⚠ **Never by prefix.** A list page matches its exact URL; a detail page
 * matches its own pattern in `DETAIL_ROUTE_GATES`, with its own permission.
 */
export function resolveRouteGate(path: string): RouteGate | null {
  const page = path.replace(/\/+$/, "") || "/"
  const entry =
    EXTRA_ROUTE_GATES.find((e) => e.path === page) ??
    navItems
      .filter((i) => i.permission || i.anyOf)
      .map((i) => ({ path: i.url, permission: i.permission, anyOf: i.anyOf }))
      .find((e) => e.path === page)
  if (entry) return { permission: entry.permission, anyOf: entry.anyOf }
  if (STATIC_SIBLINGS.has(page)) return null
  const detail = DETAIL_ROUTE_GATES.find((e) => matchesPattern(e.path, page))
  return detail ? { permission: detail.permission, anyOf: detail.anyOf } : null
}
