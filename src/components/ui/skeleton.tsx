export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-md ${className}`} />;
}

export function SkeletonAvatar({ size = 36 }: { size?: number }) {
  return <div className="skeleton rounded-full shrink-0" style={{ width: size, height: size }} />;
}

export function SkeletonPostCard() {
  return (
    <div className="bg-white sm:rounded-xl sm:border sm:border-dark/10">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <SkeletonAvatar size={36} />
        <div className="flex-1 flex flex-col gap-1.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      </div>
      <Skeleton className="w-full aspect-square rounded-none" />
      <div className="px-3 py-2.5 flex items-center gap-2">
        <SkeletonAvatar size={26} />
        <Skeleton className="h-3 w-40" />
      </div>
    </div>
  );
}

export function SkeletonUserRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <SkeletonAvatar size={40} />
      <div className="flex-1 flex flex-col gap-1.5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-2.5 w-20" />
      </div>
      <Skeleton className="h-8 w-20 rounded-lg" />
    </div>
  );
}

export function SkeletonProfileHeader() {
  return (
    <div className="px-4 py-5 flex items-center gap-5">
      <SkeletonAvatar size={80} />
      <div className="flex-1 flex gap-5">
        <Skeleton className="h-10 w-12" />
        <Skeleton className="h-10 w-12" />
        <Skeleton className="h-10 w-12" />
      </div>
    </div>
  );
}
