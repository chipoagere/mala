import { AppHeader } from "@/components/nav/app-header";
import { Skeleton, SkeletonAvatar } from "@/components/ui/skeleton";

export default function NotificationsLoading() {
  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="Notifications" />
      <div className="flex flex-col divide-y divide-dark/10">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <SkeletonAvatar size={36} />
            <Skeleton className="h-3.5 flex-1" />
          </div>
        ))}
      </div>
    </main>
  );
}
