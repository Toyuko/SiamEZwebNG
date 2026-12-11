import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Every /api/staff/v1 route except auth/* must answer 401 without a valid Bearer token
 * and 403 for a non-staff token, before touching any data. Routes are discovered with
 * import.meta.glob, so a new route is covered automatically.
 */

const users = new Map<string, { id: string; email: string; name: string; role: string; active: boolean }>();
const dataCalls: string[] = [];

vi.mock("@/lib/db", () => {
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, method: string) =>
          vi.fn(async (args?: { where?: { id?: string } }) => {
            if (name === "user" && method === "findUnique") {
              return users.get(args?.where?.id ?? "") ?? null;
            }
            dataCalls.push(`${name}.${method}`);
            return null;
          }),
      },
    );
  const prisma = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        if (prop === "$transaction") {
          return vi.fn(async () => {
            dataCalls.push("$transaction");
            return null;
          });
        }
        return model(prop);
      },
    },
  );
  return { prisma, db: prisma };
});

import { createApiJwtForUser } from "@/lib/auth/api-jwt";

type RouteModule = Record<string, unknown>;
const routeModules = import.meta.glob<RouteModule>("../../src/app/api/staff/v1/**/route.ts");
const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const PUBLIC_AUTH = /\/auth\/(login|refresh|logout)\/route\.ts$/;

type Case = { file: string; method: string; handler: (req: NextRequest, ctx: unknown) => Promise<Response> };
const cases: Case[] = [];

beforeAll(async () => {
  process.env.API_JWT_SECRET = "test-secret-for-staff-api-guards";
  for (const [file, load] of Object.entries(routeModules)) {
    if (PUBLIC_AUTH.test(file)) continue;
    const mod = await load();
    for (const method of HTTP_METHODS) {
      const handler = mod[method];
      if (typeof handler === "function") {
        cases.push({ file, method, handler: handler as Case["handler"] });
      }
    }
  }
});

beforeEach(() => {
  users.clear();
  dataCalls.length = 0;
});

const ctx = { params: Promise.resolve({ id: "inv_1", caseId: "case_1" }) };

function request(method: string, token?: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (token) headers.set("authorization", `Bearer ${token}`);
  const hasBody = method !== "GET" && method !== "DELETE";
  return new NextRequest("http://localhost/api/staff/v1/test?from=2026-12-01T00:00:00Z&to=2026-12-07T00:00:00Z", {
    method,
    headers,
    body: hasBody ? JSON.stringify({}) : undefined,
  });
}

describe("/api/staff/v1 auth guards", () => {
  it("discovers the protected routes", () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
  });

  it("rejects requests with no token (401) without touching data", async () => {
    for (const { file, method, handler } of cases) {
      const res = await handler(request(method), ctx);
      expect(res.status, `${method} ${file}`).toBe(401);
    }
    expect(dataCalls).toEqual([]);
  });

  it("rejects a forged token (401)", async () => {
    const token = await createApiJwtForUser({ id: "staff_1", email: "s@x.com", role: "staff" });
    const forged = `${token.slice(0, -4)}AAAA`;
    users.set("staff_1", { id: "staff_1", email: "s@x.com", name: "S", role: "staff", active: true });
    for (const { file, method, handler } of cases) {
      const res = await handler(request(method, forged), ctx);
      expect(res.status, `${method} ${file}`).toBe(401);
    }
  });

  it("rejects a customer token (403) without touching data", async () => {
    users.set("cust_1", { id: "cust_1", email: "c@x.com", name: "C", role: "customer", active: true });
    const token = await createApiJwtForUser({ id: "cust_1", email: "c@x.com", role: "customer" });
    for (const { file, method, handler } of cases) {
      const res = await handler(request(method, token), ctx);
      expect(res.status, `${method} ${file}`).toBe(403);
    }
    expect(dataCalls).toEqual([]);
  });

  it("rejects a staff token for a deactivated user (401)", async () => {
    users.set("staff_2", { id: "staff_2", email: "s2@x.com", name: "S2", role: "staff", active: false });
    const token = await createApiJwtForUser({ id: "staff_2", email: "s2@x.com", role: "staff" });
    for (const { file, method, handler } of cases) {
      const res = await handler(request(method, token), ctx);
      expect(res.status, `${method} ${file}`).toBe(401);
    }
  });

  it("lets an active staff token through the guard", async () => {
    users.set("staff_1", { id: "staff_1", email: "s@x.com", name: "S", role: "staff", active: true });
    const token = await createApiJwtForUser({ id: "staff_1", email: "s@x.com", role: "staff" });
    const me = cases.find((c) => c.file.endsWith("/me/route.ts") && c.method === "GET");
    expect(me).toBeDefined();
    const res = await me!.handler(request("GET", token), ctx);
    expect(res.status).toBe(200);
  });
});
