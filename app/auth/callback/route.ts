import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { APP_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL } from "@/lib/env";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (!code) {
    return NextResponse.redirect(new URL("/auth/signin", origin));
  }

  // A caller-supplied next path is never proof of password recovery.
  if (next === "/auth/reset-password") {
    return NextResponse.redirect(new URL("/auth/forgot-password?error=expired", APP_URL));
  }
  const destination = new URL(next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/", APP_URL);
  const response = NextResponse.redirect(destination.origin === new URL(APP_URL).origin ? destination : new URL("/", APP_URL));
  const supabase = createServerClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll().map(({ name, value }) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set({ name, value, ...options });
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/auth/signin?error=auth_callback_failed", APP_URL));
  return response;
}
