import { NextRequest, NextResponse } from "next/server";
import { geocodePlace } from "@/lib/places";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 3) return NextResponse.json({ results: [] });

  const results = await geocodePlace(q);
  return NextResponse.json({ results });
}
