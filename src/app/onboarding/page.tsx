import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getUserById, getSuggestedUsers } from "@/lib/queries";
import { OnboardingClient } from "./onboarding-client";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const user = await getUserById(session.user.id);
  if (!user) redirect("/sign-in");
  if (user.onboardingCompletedAt) redirect("/map");

  const suggestions = await getSuggestedUsers(session.user.id, 8);

  return <OnboardingClient user={user} suggestions={suggestions} />;
}
