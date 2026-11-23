import { NextRequest, NextResponse } from "next/server";
import { searchRestaurantsNearbyMerged } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  const radiusM = Number(req.nextUrl.searchParams.get("radiusM") || 3000);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json({ error: "lat and lng are required." }, { status: 400 });
  }

  try {
    const places = await searchRestaurantsNearbyMerged({ lat, lng, radiusM });
    return NextResponse.json({ places });
  } catch {
    return NextResponse.json({ places: [] });
  }
}
