import { AuthForm } from "../sign-in/auth-form";

export default function SignUpPage() {
  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <AuthForm mode="sign-up" />
    </main>
  );
}
