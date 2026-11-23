import { AppHeader } from "@/components/nav/app-header";
import { SkeletonPostCard } from "@/components/ui/skeleton";

export default function FeedLoading() {
  return (
    <main className="flex-1 flex flex-col">
      <AppHeader />
      <div className="flex px-4 gap-6 border-b border-dark/10 h-11" />
      <div className="flex flex-col divide-y divide-dark/10 sm:px-4 sm:py-4 sm:gap-3 sm:divide-y-0">
        {[0, 1, 2].map((i) => (
          <SkeletonPostCard key={i} />
        ))}
      </div>
    </main>
  );
}
