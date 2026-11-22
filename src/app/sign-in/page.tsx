import { AuthForm } from "./auth-form";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <AuthForm mode="sign-in" callbackUrl={callbackUrl || "/map"} />
    </main>
  );
}
