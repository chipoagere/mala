import { TabBar } from "@/components/nav/tab-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 flex flex-col pb-16">
      {children}
      <TabBar />
    </div>
  );
}
