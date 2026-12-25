import { describe, expect, it, vi } from "vitest";

const demo = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/env", async (original) => ({ ...(await original<typeof import("@/lib/env")>()), isDemoMode: () => demo.on }));

import { canAccessPitch } from "@/server/pitches/access";
import { signToken } from "@/lib/tokens";

describe("a vendor's link on the live site", () => {
  it("opens only with a valid signature for that offer", () => {
    const token = signToken({ p: "pitch", s: "pit_1" });
    expect(canAccessPitch("pit_1", token)).toBe(true);
    expect(canAccessPitch("pit_2", token)).toBe(false);
    expect(canAccessPitch("pit_1", `${token}x`)).toBe(false);
    expect(canAccessPitch("pit_1", undefined)).toBe(false);
    expect(canAccessPitch("pit_1", signToken({ p: "accept", s: "pit_1" }))).toBe(false);
    expect(canAccessPitch("pit_1", signToken({ p: "pitch", s: "pit_1" }, -1))).toBe(false);
  });
});
