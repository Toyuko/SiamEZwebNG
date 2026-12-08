import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("@/lib/auth/api-jwt", () => ({
  verifyApiJwt: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
  },
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

import { verifyApiJwt } from "@/lib/auth/api-jwt";
import { prisma } from "@/lib/db";
import { getApiUser } from "@/lib/auth/getApiUser";
import { resolveApiUserId } from "@/lib/auth/resolveApiUserId";
import { auth } from "@/auth";

const mockedVerify = vi.mocked(verifyApiJwt);
const mockedFindUser = vi.mocked(prisma.user.findUnique);
const mockedAuth = vi.mocked(auth);

function requestWith(headers: Record<string, string>): NextRequest {
  return {
    headers: {
      get(name: string) {
        return headers[name.toLowerCase()] ?? null;
      },
    },
  } as NextRequest;
}

describe("getApiUser", () => {
  beforeEach(() => {
    mockedVerify.mockReset();
    mockedFindUser.mockReset();
  });

  it("never authenticates from a client-supplied x-api-user-id header (SEC-01)", async () => {
    mockedFindUser.mockResolvedValue({
      id: "victim_admin",
      active: true,
      role: "admin",
    } as never);
    await expect(
      getApiUser(requestWith({ "x-api-user-id": "victim_admin" }))
    ).rejects.toThrow("Unauthorized");
    expect(mockedFindUser).not.toHaveBeenCalled();
  });

  it("ignores x-api-user-id and uses the verified JWT subject", async () => {
    mockedVerify.mockResolvedValue({ userId: "u1", email: "a@b.com", role: "customer" });
    mockedFindUser.mockResolvedValue({ id: "u1", active: true, role: "customer" } as never);
    await expect(
      getApiUser(
        requestWith({ authorization: "Bearer good.token.value", "x-api-user-id": "victim_admin" })
      )
    ).resolves.toEqual({ userId: "u1", role: "customer" });
    expect(mockedFindUser).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "u1" } })
    );
  });

  it("rejects missing or empty Bearer tokens", async () => {
    await expect(getApiUser(requestWith({}))).rejects.toThrow("Unauthorized");
    await expect(
      getApiUser(requestWith({ authorization: "Bearer " }))
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects inactive users after JWT verify", async () => {
    mockedVerify.mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "customer",
    });
    mockedFindUser.mockResolvedValue({
      id: "u1",
      active: false,
      role: "customer",
    } as never);

    await expect(
      getApiUser(requestWith({ authorization: "Bearer good.token.value" }))
    ).rejects.toThrow("Unauthorized");
  });

  it("returns userId and role for active JWT users", async () => {
    mockedVerify.mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "customer",
    });
    mockedFindUser.mockResolvedValue({
      id: "u1",
      active: true,
      role: "customer",
    } as never);

    await expect(
      getApiUser(requestWith({ authorization: "Bearer good.token.value" }))
    ).resolves.toEqual({ userId: "u1", role: "customer" });
  });
});

describe("resolveApiUserId", () => {
  beforeEach(() => {
    mockedVerify.mockReset();
    mockedFindUser.mockReset();
    mockedAuth.mockReset();
  });

  it("returns null when Bearer JWT auth fails", async () => {
    mockedVerify.mockRejectedValue(new Error("Invalid token"));
    const id = await resolveApiUserId(
      requestWith({ authorization: "Bearer bad.token" })
    );
    expect(id).toBeNull();
  });

  it("falls back to web session when no Bearer token", async () => {
    mockedAuth.mockResolvedValue({
      user: { id: "session_user" },
    } as never);
    const id = await resolveApiUserId(requestWith({}));
    expect(id).toBe("session_user");
  });
});

describe("Bearer token error mapping (audit 2026-12, BE-07)", () => {
  beforeEach(() => {
    mockedVerify.mockReset();
    mockedFindUser.mockReset();
  });

  it("maps expired / invalid tokens to Unauthorized (401, not 500)", async () => {
    mockedVerify.mockRejectedValue(new Error("Token expired"));
    await expect(getApiUser(requestWith({ authorization: "Bearer a.b.c" }))).rejects.toThrow("Unauthorized");
    mockedVerify.mockRejectedValue(new Error("Invalid token signature"));
    await expect(getApiUser(requestWith({ authorization: "Bearer a.b.c" }))).rejects.toThrow("Unauthorized");
  });

  it("keeps a missing server secret as a server error", async () => {
    mockedVerify.mockRejectedValue(new Error("Missing API_JWT_SECRET"));
    await expect(getApiUser(requestWith({ authorization: "Bearer a.b.c" }))).rejects.toThrow("Missing API_JWT_SECRET");
  });
});
