import { NextRequest, NextResponse } from "next/server";
import { searchRestaurantsNearbyMerged } from "@/lib/queries";
import { haversineKm } from "@/lib/geo";

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  const radiusM = Number(req.nextUrl.searchParams.get("radiusM") || 3000);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json({ error: "lat and lng are required." }, { status: 400 });
  }

  try {
    const { places, busy } = await searchRestaurantsNearbyMerged({ lat, lng, radiusM });
    const withDistance = places
      .map((p) => ({ ...p, distanceKm: haversineKm({ lat, lng }, { lat: p.lat, lng: p.lng }) }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return NextResponse.json({ places: withDistance, busy });
  } catch {
    return NextResponse.json({ places: [], busy: true });
  }
}
