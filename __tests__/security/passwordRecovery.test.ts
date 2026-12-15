import { beforeEach, expect, it, vi } from "vitest";
import { finishRecovery, confirmPasswordRecovery } from "@/app/actions/auth";

const auth = vi.hoisted(() => ({
  clear: vi.fn(), verifyOtp: vi.fn(), getUser: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}));
vi.mock("@/lib/password-recovery", () => ({ clearRecoveryCookies: auth.clear, recoveryClient: async () => ({ auth }) }));
vi.mock("@/lib/supabase-server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(path); } }));
vi.mock("@/lib/email/send-auth-email", () => ({ sendPasswordChangedEmail: async () => ({ sent: true }) }));
const token = "pkce_" + "a".repeat(56);
const confirm = (value: string) => confirmPasswordRecovery(value);
beforeEach(() => {
  vi.resetAllMocks();
  auth.getUser.mockResolvedValue({ data: { user: { id: "rider" } } });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
it("only accepts a confirmed recovery session and rejects replay", async () => {
  await expect(confirm("bad")).rejects.toThrow("error=invalid");
  expect(auth.verifyOtp).not.toHaveBeenCalled();
  auth.verifyOtp.mockResolvedValueOnce({ data: { session: {} } }).mockResolvedValueOnce({ error: { status: 403 } });
  await expect(confirm(token)).rejects.toThrow("/auth/reset-password");
  expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: token, type: "recovery" });
  await expect(confirm(token)).rejects.toThrow("error=expired");
});
it("blocks stale tabs and mismatched passwords", async () => {
  await expect(finishRecovery("other", "example-one", "example-one")).rejects.toThrow("error=expired");
  expect(await finishRecovery("rider", "example-one", "example-two")).toContain("matching");
  expect(auth.updateUser).not.toHaveBeenCalled();
});
it("ends the recovery session only after a successful update", async () => {
  auth.updateUser.mockResolvedValueOnce({ error: { code: "weak_password" } });
  expect(await finishRecovery("rider", "example-one", "example-one")).toContain("stronger");
  expect(auth.signOut).not.toHaveBeenCalled();
  auth.signOut.mockRejectedValueOnce(new Error("offline"));
  await expect(finishRecovery("rider", "example-two", "example-two")).rejects.toThrow("/auth/reset-password/complete");
  expect(auth.clear).toHaveBeenCalledOnce();
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});
