import { NextRequest, NextResponse } from "next/server";
import { searchClaimableRestaurants } from "@/lib/restaurant-business";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  const results = await searchClaimableRestaurants(q);
  return NextResponse.json({
    restaurants: results.map((r) => ({ placeId: r.placeId, name: r.name, address: r.address, claimStatus: r.claimStatus })),
  });
}
