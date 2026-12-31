import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Group, Menu } from "@/lib/types";
import { menuTree } from "@/services/access";
import { deleteContent, listContent, openRecord, saveContent, type ListQuery } from "@/services/content";
import { assertSampleMode, getConfig, getRecords } from "@/services/source";

const group = (id: string) => getConfig().groups.find((g) => g.id === id)!;
const query = (changes: Partial<ListQuery> = {}): ListQuery => ({ search: "", descending: false, page: 1, filters: {}, ...changes });
const PUBLISHED = "a1b2c3d4-0000-4000-8000-000000000001";
const DRAFT = "a1b2c3d4-0000-4000-8000-000000000002";
const valid = { title: "آزمون", category: "city" };

beforeEach(() => {
  delete (globalThis as { __sampleRecords?: unknown }).__sampleRecords;
});

describe("what each group may see", () => {
  it("leaves out menu groups without an allowed child, and loops", () => {
    const ids = menuTree(group("content-editor"), getConfig().menus).map((m) => m.id);
    expect(ids).toEqual(["articles"]);
    const loop: Menu[] = [{ id: "a", parent: "b", title: "a", icon: "" }, { id: "b", parent: "a", title: "b", icon: "", model: "articles" }];
    expect(menuTree(group("admin"), loop)).toEqual([]);
  });

  it("sends no field or record outside the permission", () => {
    const view = listContent(group("content-editor"), "all-articles", query({ sort: "fee" }))!;
    expect(view.columns.map((c) => c.name)).not.toContain("fee");
    expect(view.rows.every((r) => !("fee" in r) && !("views" in r))).toBe(true);
    expect(view.rows.every((r) => r.status !== "published")).toBe(true);
    expect(openRecord(group("content-editor"), "all-articles", PUBLISHED)).toBeNull();
    expect(JSON.stringify(openRecord(group("content-editor"), "all-articles", DRAFT))).not.toContain("حق‌التحریر");
  });

  it("refuses a direct address to a closed menu", () => {
    expect(listContent(group("content-editor"), "all-events", query())).toBeNull();
    expect(listContent(group("admin"), "missing", query())).toBeNull();
  });

  it("does not leak a hidden field through search or filters", () => {
    getRecords("articles")[1].fee = "123456789";
    const all = listContent(group("content-editor"), "all-articles", query())!.total;
    expect(listContent(group("content-editor"), "all-articles", query({ filters: { fee: "1..2" } }))!.total).toBe(all);
    expect(listContent(group("content-editor"), "all-articles", query({ search: "123456789" }))!.total).toBe(0);
  });
});

describe("list", () => {
  it("always applies the fixed filter of the menu", () => {
    const view = listContent(group("admin"), "drafts", query({ filters: { status: "published" } }))!;
    expect(view.total).toBe(getRecords("articles").filter((r) => r.status === "draft").length);
  });
  it("sorts large numbers exactly and keeps empty values last", () => {
    const up = listContent(group("admin"), "all-articles", query({ sort: "fee", page: 3 }))!;
    const down = listContent(group("admin"), "all-articles", query({ sort: "fee", descending: true }))!;
    expect(down.rows[0].fee).toBe("9007199254740993");
    expect(up.rows.at(-1)!.fee).toBeNull();
  });
  it("filters a timestamp by its day in Tehran", () => {
    // 20:45 UTC on 10 February is 00:15 on 11 February in Tehran.
    const on = (day: string) => listContent(group("admin"), "all-events", query({ filters: { starts_at: `${day}..${day}` } }))!.total;
    expect([on("2027-02-10"), on("2027-02-11")]).toEqual([0, 1]);
  });
});

describe("saving", () => {
  it("refuses a field that the group may not write", () => {
    expect(saveContent(group("content-editor"), "drafts", DRAFT, { status: "published" }).ok).toBe(false);
    expect(getRecords("articles")[1].status).toBe("draft");
    expect(saveContent(group("chief-editor"), "drafts", DRAFT, { status: "review" }).ok).toBe(true);
  });
  it("creates a draft from the drafts menu, but not a reviewed one without permission", () => {
    expect(saveContent(group("content-editor"), "drafts", null, valid).ok).toBe(true);
    expect(getRecords("articles")[0]).toMatchObject({ title: "آزمون", status: "draft", fee: null });
    expect(listContent(group("content-editor"), "in-review", query())!.can.create).toBe(false);
    expect(saveContent(group("content-editor"), "in-review", null, valid).ok).toBe(false);
  });
  it("refuses changes from a read-only group", () => {
    const id = getRecords("events")[0].id;
    expect(saveContent(group("chief-editor"), "all-events", id, { name: "x" }).ok).toBe(false);
    expect(deleteContent(group("chief-editor"), "all-events", id).ok).toBe(false);
    expect(openRecord(group("chief-editor"), "all-events", id)!.mode).toBe("detail");
  });
  it("reports missing and repeated values by field", () => {
    const result = saveContent(group("admin"), "all-articles", DRAFT, { title: "", slug: "summer-sky" });
    expect(result).toMatchObject({ ok: false, errors: { title: expect.any(String), slug: expect.any(String) } });
  });
  it("keeps leading zeros and exact amounts", () => {
    const event = getRecords("events")[0];
    expect(saveContent(group("admin"), "all-events", event.id, { code: "00042", ticket_price: "1200000.50" }).ok).toBe(true);
    expect(event).toMatchObject({ code: "00042", ticket_price: "1200000.50" });
  });
});

describe("sample data guard", () => {
  it("stops a production build that has no real data source", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SAMPLE_DATA", "");
    expect(assertSampleMode).toThrow();
    vi.unstubAllEnvs();
  });
  it("gives an unknown group nothing", () => {
    const stranger: Group = { id: "x", title: "x", menus: "*", models: {} };
    expect(menuTree(stranger, getConfig().menus)).toEqual([]);
  });
});
