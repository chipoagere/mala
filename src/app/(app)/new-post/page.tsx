import { AppHeader } from "@/components/nav/app-header";
import { NewPostClient } from "./new-post-client";

export default function NewPostPage() {
  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="New post" />
      <NewPostClient />
    </main>
  );
}
