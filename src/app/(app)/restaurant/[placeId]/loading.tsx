import { Skeleton } from "@/components/ui/skeleton";

export default function RestaurantLoading() {
  return (
    <main className="flex-1 flex flex-col">
      <Skeleton className="h-48 w-full rounded-none" />
      <div className="px-4 py-4 flex flex-col gap-2">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-11 w-full rounded-lg mt-2" />
      </div>
      <div className="px-4 flex flex-col gap-3">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    </main>
  );
}
