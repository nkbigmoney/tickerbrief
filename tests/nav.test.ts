import { describe, expect, it } from "vitest";
import { leavesPage, tabFor } from "@/lib/nav";

const here = { origin: "https://app.test", pathname: "/dashboard" };
const link = (pathname: string, more: { origin?: string; target?: string; download?: boolean } = {}) => ({ origin: "https://app.test", pathname, ...more });

describe("which links start the page-change line", () => {
  it("starts for another page of this site", () => {
    expect(leavesPage(link("/portfolio"), here)).toBe(true);
    expect(leavesPage(link("/company/KO", { target: "_self" }), here)).toBe(true);
  });

  it("stays still for a jump within the open page", () => {
    expect(leavesPage(link("/dashboard"), here)).toBe(false);
  });

  it("stays still for links that open somewhere else", () => {
    expect(leavesPage(link("/portfolio", { target: "_blank" }), here)).toBe(false);
    expect(leavesPage(link("/backup.json", { download: true }), here)).toBe(false);
    expect(leavesPage(link("/pricing", { origin: "https://elsewhere.test" }), here)).toBe(false);
  });
});

describe("which tab a page belongs to", () => {
  const tabs = ["/dashboard", "/compare", "/portfolio", "/glossary", "/settings"];

  it("matches a tab's own page", () => {
    expect(tabFor("/compare", tabs)).toBe("/compare");
  });

  it("matches a page beneath a tab", () => {
    expect(tabFor("/settings/data", tabs)).toBe("/settings");
  });

  it("has no tab for a company's brief or the home page", () => {
    expect(tabFor("/company/KO", tabs)).toBeNull();
    expect(tabFor("/", tabs)).toBeNull();
  });

  it("is not fooled by an address that only starts with a tab's name", () => {
    expect(tabFor("/comparework", tabs)).toBeNull();
  });
});
