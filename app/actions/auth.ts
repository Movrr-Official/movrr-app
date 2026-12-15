"use server";

import { revalidatePath } from "next/cache";
import { clearRecoveryCookies, recoveryClient } from "@/lib/password-recovery";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { sendPasswordChangedEmail } from "@/lib/email/send-auth-email";

export async function signInWithPassword(
  _prevState: { success: boolean; error?: string },
  formData: FormData,
) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true, error: "" };
}

export async function confirmPasswordRecovery(tokenHash: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{20,512}$/.test(tokenHash)) {
    redirect("/auth/forgot-password?error=invalid");
  }
  const client = await recoveryClient();
  const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
  if (error || !data.session) redirect("/auth/forgot-password?error=expired");
  redirect("/auth/reset-password");
}

export async function finishRecovery(expectedUser: string, password: string, confirmation: string) {
  if (typeof password !== "string" || password.length < 8 || password !== confirmation) {
    return "Enter matching passwords of at least eight characters.";
  }
  const client = await recoveryClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || user.id !== expectedUser) redirect("/auth/forgot-password?error=expired");

  const result = await client.auth.updateUser({ password });
  if (result.error) {
    if (result.error.status === 401) redirect("/auth/forgot-password?error=expired");
    if (result.error.code === "same_password") return "Choose a password you haven’t used before.";
    if (result.error.code === "weak_password") return "Choose a stronger password and try again.";
    return "We couldn’t update your password. Please try again.";
  }
  await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  await clearRecoveryCookies();
  if (user.email) await sendPasswordChangedEmail(user.id, user.email).catch(() => undefined);
  redirect("/auth/reset-password/complete");
}
