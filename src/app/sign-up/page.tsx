import { AuthForm } from "../sign-in/auth-form";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <AuthForm mode="sign-up" callbackUrl={callbackUrl || "/onboarding"} />
    </main>
  );
}
