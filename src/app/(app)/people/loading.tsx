import { AppHeader } from "@/components/nav/app-header";
import { Skeleton, SkeletonUserRow } from "@/components/ui/skeleton";

export default function PeopleLoading() {
  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="People" />
      <div className="px-4 pt-4">
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
      <div className="mt-6 flex flex-col divide-y divide-dark/10 border-t border-dark/10">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonUserRow key={i} />
        ))}
      </div>
    </main>
  );
}
