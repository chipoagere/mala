import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { signOutAction } from "@/lib/actions/auth-actions";

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  const session = await getSession();
  if (!session || session.role !== "staff") redirect("/staff-login");

  return (
    <div className="flex-1 flex flex-col bg-dark text-white min-h-screen">
      <header className="flex items-center justify-between px-5 py-3 border-b border-white/10">
        <span className="font-extrabold text-sm">mala · staff</span>
        <form action={signOutAction}>
          <button className="text-xs text-white/60 hover:text-white">sign out</button>
        </form>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
