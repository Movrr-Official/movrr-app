import { afterEach, expect, it, vi } from "vitest";
import { sendPasswordChangedEmail } from "@/lib/email/send-auth-email";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ RESEND_API_KEY: "test-only", SYSTEM_EMAIL: "system@movrr.nl" }));
afterEach(() => vi.unstubAllGlobals());

it("sends a branded security notice without reset credentials or template placeholders", async () => {
  const transport = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", transport);
  const recipient = "rider@example.com";
  expect(await sendPasswordChangedEmail("test-id", recipient)).toEqual({ sent: true });
  expect(transport).toHaveBeenCalledTimes(1);
  const message = JSON.parse(transport.mock.calls[0][1].body);
  expect(message).toMatchObject({
    from: "MOVRR <system@movrr.nl>",
    to: [recipient],
    subject: "Your MOVRR password was changed",
  });
  for (const body of [message.html, message.text]) {
    expect(body).toContain("hello@movrr.nl");
    expect(body).not.toMatch(/{{|PLACEHOLDER|token=|test-id/);
  }
});
