import { describe, expect, it } from "vitest";
import { forbiddenHref, routeAccess } from "@/lib/route-access";
import { resolveRouteGate } from "@/lib/nav-items";

const none = new Set<string>();

describe("resolveRouteGate", () => {
  it("gates a list page by its own nav permission", () => {
    expect(resolveRouteGate("/dashboard/agencies")).toEqual({ permission: "agency:read" });
    expect(resolveRouteGate("/dashboard/agencies/")).toEqual({ permission: "agency:read" });
  });

  it("gates a detail page by the request it loads, not by its list's gate", () => {
    // The list needs task:list_any / worker:list / kyc:read; the detail's load
    // request needs something else (live swagger x-permission, 2026-12-08).
    expect(resolveRouteGate("/dashboard/tasks/0b7c")).toEqual({ permission: "task_group:read_any" });
    expect(resolveRouteGate("/dashboard/tasks/day/0b7c")).toEqual({ permission: "task:read_any" });
    expect(resolveRouteGate("/dashboard/complaints/0b7c")).toEqual({ permission: "task:read_any" });
    expect(resolveRouteGate("/dashboard/workers/0b7c/")).toEqual({ permission: "worker:read" });
    expect(resolveRouteGate("/dashboard/worker-documents/0b7c")).toEqual({ permission: "worker:read" });
    expect(resolveRouteGate("/dashboard/owners/0b7c")).toEqual({ permission: "owner:read" });
    expect(resolveRouteGate("/dashboard/owner-documents/0b7c")).toEqual({ permission: "kyc:review" });
    expect(resolveRouteGate("/dashboard/skill-requests/0b7c")).toEqual({
      permission: "worker_profession_request:read",
    });
    expect(resolveRouteGate("/dashboard/agency-requests/0b7c")).toEqual({ permission: "agency_application:read" });
    expect(resolveRouteGate("/dashboard/support/0b7c")).toEqual({ permission: "support_ticket:read_any" });
    expect(resolveRouteGate("/dashboard/notifications/broadcasts/0b7c")).toEqual({
      permission: "notification:broadcast",
    });
    expect(resolveRouteGate("/dashboard/notifications/broadcasts/0b7c/edit")).toEqual({
      permission: "notification:broadcast",
    });
    expect(resolveRouteGate("/dashboard/settings/admins/0b7c")).toEqual({ permission: "admin:read" });
  });

  it("leaves a static page where an id would be to its own (absent) gate", () => {
    for (const path of [
      "/dashboard/owners/deleted",
      "/dashboard/properties/deleted",
      "/dashboard/workers/deleted",
      "/dashboard/notifications/broadcasts/new",
    ]) {
      expect(resolveRouteGate(path)).toBeNull();
    }
    expect(resolveRouteGate("/dashboard/settings/admins/presets")).toEqual({ permission: "system:permission:read" });
  });

  it("leaves property detail to the API, which checks a property-scoped grant", () => {
    expect(resolveRouteGate("/dashboard/properties/0b7c")).toBeNull();
  });

  it("does not match a deeper or shallower path than the pattern", () => {
    expect(resolveRouteGate("/dashboard/workers/0b7c/extra")).toBeNull();
    expect(resolveRouteGate("/dashboard/notifications/broadcasts/0b7c/other")).toBeNull();
  });

  it("leaves pages without a nav entry ungated", () => {
    for (const path of ["/dashboard", "/dashboard/profile", "/dashboard/notifications", "/dashboard/chat"]) {
      expect(resolveRouteGate(path)).toBeNull();
    }
  });

  it("gives a settings sub-page its own gate rather than the settings anyOf", () => {
    expect(resolveRouteGate("/dashboard/settings/audit")).toEqual({ permission: "system:audit:read" });
  });

  it("opens the profession and category editors to either write grant", () => {
    // The backend serves both lists to any signed-in admin; gating on one grant
    // locked out an admin who held only the other.
    const professions = new Set(["profession:update"]);
    const categories = new Set(["property_category:create"]);
    expect(routeAccess("/dashboard/settings/professions", professions, "server")).toEqual({ kind: "allow" });
    expect(routeAccess("/dashboard/settings/property-categories", categories, "server")).toEqual({
      kind: "allow",
    });
  });

  it("opens the nationality list to either write grant, and to nobody else", () => {
    // GET /api/nationalities serves any signed-in caller; the page is for managing it.
    expect(resolveRouteGate("/dashboard/settings/nationalities")).toEqual({
      anyOf: ["nationality:create", "nationality:update"],
    });
    expect(
      routeAccess("/dashboard/settings/nationalities", new Set(["nationality:create"]), "server"),
    ).toEqual({ kind: "allow" });
    expect(
      routeAccess("/dashboard/settings/nationalities", new Set(["worker:read"]), "server").kind,
    ).toBe("deny");
  });
});

describe("availability settings gate", () => {
  it("opens on the worker list grant, the page's load request", () => {
    expect(resolveRouteGate("/dashboard/settings/availability")).toEqual({ permission: "worker:list" });
    expect(
      routeAccess("/dashboard/settings/availability", new Set(["worker:list"]), "server"),
    ).toEqual({ kind: "allow" });
    expect(
      routeAccess("/dashboard/settings/availability", new Set(["system:settings:read"]), "server").kind,
    ).toBe("deny");
  });
});

describe("document types gate", () => {
  it("opens the document type list to either write grant, and to nobody else", () => {
    expect(resolveRouteGate("/dashboard/settings/document-types")).toEqual({
      anyOf: ["worker_doc_type:create", "worker_doc_type:update"],
    });
    expect(
      routeAccess("/dashboard/settings/document-types", new Set(["worker_doc_type:update"]), "server"),
    ).toEqual({ kind: "allow" });
    expect(
      routeAccess("/dashboard/settings/document-types", new Set(["worker:read"]), "server").kind,
    ).toBe("deny");
  });
});

describe("countries gates", () => {
  // Both reads are public, so no load request has a grant to copy; the pages manage
  // the lists. A city grant alone must reach a country to add a city to it.
  const FOUR = ["country:create", "country:update", "city:create", "city:update"];

  it("gates the list and a country's page on any of the four write grants", () => {
    expect(resolveRouteGate("/dashboard/settings/countries")).toEqual({ anyOf: FOUR });
    expect(resolveRouteGate("/dashboard/settings/countries/0b7c")).toEqual({ anyOf: FOUR });
  });

  it("opens both pages to a city-only grant set", () => {
    const cityOnly = new Set(["city:create"]);
    expect(routeAccess("/dashboard/settings/countries", cityOnly, "server")).toEqual({ kind: "allow" });
    expect(routeAccess("/dashboard/settings/countries/0b7c", cityOnly, "server")).toEqual({ kind: "allow" });
  });

  it("denies both pages to an admin with none of the four", () => {
    const other = new Set(["worker:read"]);
    expect(routeAccess("/dashboard/settings/countries", other, "server").kind).toBe("deny");
    expect(routeAccess("/dashboard/settings/countries/0b7c", other, "server").kind).toBe("deny");
  });
});

describe("routeAccess", () => {
  it("allows an ungated page without waiting for permissions", () => {
    expect(routeAccess("/dashboard", null, "cache")).toEqual({ kind: "allow" });
  });

  it("waits while the grant set is unknown", () => {
    expect(routeAccess("/dashboard/agencies", null, "cache")).toEqual({ kind: "wait" });
  });

  it("allows a held gate straight from the cache", () => {
    expect(routeAccess("/dashboard/agencies", new Set(["agency:read"]), "cache")).toEqual({
      kind: "allow",
    });
  });

  it("denies a missing gate once the server has answered, naming the permission", () => {
    expect(routeAccess("/dashboard/agencies", none, "server")).toEqual({
      kind: "deny",
      href: "/forbidden?permission=agency%3Aread",
    });
  });

  it("does not deny on cached grants alone — a role may have gained the section since", () => {
    expect(routeAccess("/dashboard/agencies", none, "cache")).toEqual({ kind: "wait" });
  });

  it("lets the page render when the permission fetch failed — the API still answers 403", () => {
    expect(routeAccess("/dashboard/agencies", none, "failed")).toEqual({ kind: "allow" });
  });

  it("denies an anyOf gate to the generic 403, since no single scope is the requirement", () => {
    expect(routeAccess("/dashboard/support", none, "server")).toEqual({
      kind: "deny",
      href: "/forbidden",
    });
    expect(
      routeAccess("/dashboard/support", new Set(["support_ticket:list_any"]), "server"),
    ).toEqual({ kind: "allow" });
  });

  it("denies a detail page without its grant, naming the detail's permission", () => {
    expect(routeAccess("/dashboard/tasks/0b7c", none, "server")).toEqual({
      kind: "deny",
      href: "/forbidden?permission=task_group%3Aread_any",
    });
    // The list's grant alone does not open the detail.
    expect(routeAccess("/dashboard/workers/0b7c", new Set(["worker:list"]), "server")).toEqual({
      kind: "deny",
      href: "/forbidden?permission=worker%3Aread",
    });
    expect(routeAccess("/dashboard/workers/0b7c", new Set(["worker:read"]), "server")).toEqual({ kind: "allow" });
  });
});

describe("forbiddenHref", () => {
  it("names a single permission and stays generic for anyOf", () => {
    expect(forbiddenHref({ permission: "admin:list" })).toBe("/forbidden?permission=admin%3Alist");
    expect(forbiddenHref({ anyOf: ["a", "b"] })).toBe("/forbidden");
  });
});
