import { MapClient } from "./map-client";

export default function MapPage() {
  return (
    <main className="flex-1 flex flex-col h-[calc(100vh-4rem)]">
      <MapClient />
    </main>
  );
}
