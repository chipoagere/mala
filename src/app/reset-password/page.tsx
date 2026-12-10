import { ResetPasswordForm } from "./reset-password-form";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <ResetPasswordForm token={token || ""} />
    </main>
  );
}
