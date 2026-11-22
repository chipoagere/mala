import { MapClient } from "./map-client";

export default function MapPage() {
  return (
    <main className="relative flex-1 h-[calc(100vh-4rem)]">
      <MapClient />
    </main>
  );
}
