import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RecoveryRequest } from "./RecoveryRequest";

export default async function ForgotPassword({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <Card className="border-0 bg-transparent shadow-none">
      <CardHeader className="pb-6 text-center">
        <CardTitle className="text-2xl font-semibold tracking-tight text-movrr-text-heading md:text-3xl">
          Reset your password
        </CardTitle>
        <CardDescription className="text-base text-movrr-text-secondary">
          {error === "invalid" ? "This link is incomplete. Request a new one below."
            : error === "expired" ? "This link has expired or was already used. Request a fresh link."
            : "Enter your MOVRR email to get a one-time reset link."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <RecoveryRequest />
        <Link href="/auth/signin" className="block text-center text-sm font-medium underline underline-offset-4">Back to sign in</Link>
      </CardContent>
    </Card>
  );
}
