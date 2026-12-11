import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db", () => ({
  prisma: {
    staffRefreshToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));
vi.mock("@/data-access/user", () => ({ getUserByEmail: vi.fn() }));
vi.mock("bcryptjs", () => ({ compare: vi.fn() }));

import { prisma } from "@/lib/db";
import { getUserByEmail } from "@/data-access/user";
import { compare } from "bcryptjs";
import { verifyApiJwt } from "@/lib/auth/api-jwt";
import { POST as login } from "@/app/api/staff/v1/auth/login/route";
import { POST as refresh } from "@/app/api/staff/v1/auth/refresh/route";
import { POST as logout } from "@/app/api/staff/v1/auth/logout/route";

const tokens = vi.mocked(prisma.staffRefreshToken);
const mockedGetUser = vi.mocked(getUserByEmail);
const mockedCompare = vi.mocked(compare) as unknown as ReturnType<typeof vi.fn>;

let ip = 0;
function post(path: string, body: unknown) {
  ip += 1; // fresh client key per call so the in-memory rate limit never interferes
  return new NextRequest(`http://localhost/api/staff/v1/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${ip}` },
    body: JSON.stringify(body),
  });
}

const staffUser = {
  id: "staff_1",
  email: "staff@siam-ez.com",
  name: "Staff",
  phone: null,
  role: "staff",
  active: true,
  passwordHash: "hash",
};

beforeEach(() => {
  process.env.API_JWT_SECRET = "test-secret-for-staff-sessions";
  tokens.create.mockReset().mockResolvedValue({} as never);
  tokens.findUnique.mockReset();
  tokens.updateMany.mockReset().mockResolvedValue({ count: 1 } as never);
  mockedGetUser.mockReset();
  mockedCompare.mockReset();
});

describe("POST /api/staff/v1/auth/login", () => {
  it("returns a 1-hour access token and a stored (hashed) refresh token for staff", async () => {
    mockedGetUser.mockResolvedValue(staffUser as never);
    mockedCompare.mockResolvedValue(true);
    const res = await login(post("login", { email: "Staff@Siam-EZ.com", password: "pw" }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.expiresIn).toBe(3600);
    expect(data.token).toBe(data.accessToken);
    expect(data.refreshToken).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    await expect(verifyApiJwt(data.accessToken)).resolves.toMatchObject({ userId: "staff_1", role: "staff" });
    const stored = tokens.create.mock.calls[0][0] as { data: { tokenHash: string; userId: string } };
    expect(stored.data.userId).toBe("staff_1");
    expect(stored.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.data.tokenHash).not.toBe(data.refreshToken);
    expect(mockedGetUser).toHaveBeenCalledWith("staff@siam-ez.com");
  });

  it("rejects customers, inactive staff and wrong passwords", async () => {
    mockedCompare.mockResolvedValue(true);
    mockedGetUser.mockResolvedValue({ ...staffUser, role: "customer" } as never);
    expect((await login(post("login", { email: "c@x.com", password: "pw" }))).status).toBe(403);
    mockedGetUser.mockResolvedValue({ ...staffUser, active: false } as never);
    expect((await login(post("login", { email: "s@x.com", password: "pw" }))).status).toBe(403);
    mockedGetUser.mockResolvedValue(staffUser as never);
    mockedCompare.mockResolvedValue(false);
    expect((await login(post("login", { email: "s@x.com", password: "nope" }))).status).toBe(401);
    expect(tokens.create).not.toHaveBeenCalled();
  });

  it("validates the body", async () => {
    expect((await login(post("login", { email: "not-an-email" }))).status).toBe(422);
  });
});

describe("POST /api/staff/v1/auth/refresh", () => {
  const future = new Date(Date.now() + 86_400_000);

  it("rotates: revokes the old token and issues a new pair", async () => {
    tokens.findUnique.mockResolvedValue({
      id: "rt_1",
      userId: "staff_1",
      revokedAt: null,
      expiresAt: future,
      user: { ...staffUser },
    } as never);
    const res = await refresh(post("refresh", { refreshToken: "x".repeat(43) }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.refreshToken).not.toBe("x".repeat(43));
    expect(tokens.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "rt_1", revokedAt: null } }),
    );
    expect(tokens.create).toHaveBeenCalledTimes(1);
  });

  it("treats reuse of a revoked token as theft and revokes all of the user's tokens", async () => {
    tokens.findUnique.mockResolvedValue({
      id: "rt_1",
      userId: "staff_1",
      revokedAt: new Date(),
      expiresAt: future,
      user: { ...staffUser },
    } as never);
    const res = await refresh(post("refresh", { refreshToken: "x".repeat(43) }));
    expect(res.status).toBe(401);
    expect(tokens.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "staff_1", revokedAt: null } }),
    );
    expect(tokens.create).not.toHaveBeenCalled();
  });

  it("rejects unknown, expired and no-longer-staff tokens", async () => {
    tokens.findUnique.mockResolvedValue(null);
    expect((await refresh(post("refresh", { refreshToken: "y".repeat(43) }))).status).toBe(401);
    tokens.findUnique.mockResolvedValue({
      id: "rt_2", userId: "staff_1", revokedAt: null, expiresAt: new Date(Date.now() - 1000), user: { ...staffUser },
    } as never);
    expect((await refresh(post("refresh", { refreshToken: "y".repeat(43) }))).status).toBe(401);
    tokens.findUnique.mockResolvedValue({
      id: "rt_3", userId: "staff_1", revokedAt: null, expiresAt: future, user: { ...staffUser, role: "customer" },
    } as never);
    expect((await refresh(post("refresh", { refreshToken: "y".repeat(43) }))).status).toBe(401);
    expect(tokens.create).not.toHaveBeenCalled();
  });

  it("fails the loser of two simultaneous refreshes", async () => {
    tokens.findUnique.mockResolvedValue({
      id: "rt_1", userId: "staff_1", revokedAt: null, expiresAt: future, user: { ...staffUser },
    } as never);
    tokens.updateMany.mockResolvedValue({ count: 0 } as never);
    expect((await refresh(post("refresh", { refreshToken: "x".repeat(43) }))).status).toBe(401);
    expect(tokens.create).not.toHaveBeenCalled();
  });
});

describe("POST /api/staff/v1/auth/logout", () => {
  it("revokes the refresh token", async () => {
    const res = await logout(post("logout", { refreshToken: "z".repeat(43) }));
    expect(res.status).toBe(200);
    expect(tokens.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ revokedAt: null }) }),
    );
  });
});
