import { afterEach, describe, expect, it, vi } from "vitest";
import { api, retryDelay } from "./api";

const resp = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

describe("busy server handling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("retry delay follows Retry-After for 429/503 only", () => {
    expect(retryDelay(resp(429, {}))).toBe(5000);
    expect(retryDelay(resp(503, {}, { "Retry-After": "10" }))).toBe(10000);
    expect(retryDelay(resp(503, {}))).toBeNull();
    expect(retryDelay(resp(404, {}))).toBeNull();
    expect(retryDelay(resp(429, {}, { "Retry-After": "999" }))).toBe(20000);
  });

  it("retries a busy 503 and returns the later success", async () => {
    vi.useFakeTimers();
    const f = vi.fn()
      .mockResolvedValueOnce(resp(503, { detail: "bận" }, { "Retry-After": "1" }))
      .mockResolvedValueOnce(resp(200, { status: "ok" }));
    vi.stubGlobal("fetch", f);
    const p = api.meta();
    await vi.advanceTimersByTimeAsync(3000);
    await expect(p).resolves.toEqual({ status: "ok" });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("does not retry ordinary errors", async () => {
    const f = vi.fn().mockResolvedValue(resp(422, { detail: "sai tham số" }));
    vi.stubGlobal("fetch", f);
    await expect(api.meta()).rejects.toThrow("sai tham số");
    expect(f).toHaveBeenCalledTimes(1);
  });
});
