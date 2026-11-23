import { AppHeader } from "@/components/nav/app-header";
import { Skeleton, SkeletonProfileHeader } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="Profile" />
      <SkeletonProfileHeader />
      <div className="px-4">
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-3 gap-[2px] mt-5">
        {Array.from({ length: 9 }).map((_, i) => (
          <Skeleton key={i} className="aspect-square rounded-none" />
        ))}
      </div>
    </main>
  );
}
