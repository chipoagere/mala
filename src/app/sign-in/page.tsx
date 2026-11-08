import { AuthForm } from "./auth-form";

export default function SignInPage() {
  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <AuthForm mode="sign-in" />
    </main>
  );
}
