import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q || q.trim().length < 3) {
    return NextResponse.json({ results: [] });
  }

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`;

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "MalaWebApp/1.0 (contact: see app listing)" },
    });
    if (!res.ok) return NextResponse.json({ results: [] });

    const data: Array<{ place_id: number; display_name: string; lat: string; lon: string }> = await res.json();
    return NextResponse.json({
      results: data.map((d) => ({
        id: d.place_id,
        displayName: d.display_name,
        lat: Number(d.lat),
        lng: Number(d.lon),
      })),
    });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
