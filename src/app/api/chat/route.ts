import { NextRequest, NextResponse } from "next/server";
import { getApprovedRestaurants, getDishesForRestaurant } from "@/lib/queries";
import { haversineKm } from "@/lib/geo";
import { MALA_SYSTEM_PROMPT, CHAT_FALLBACK_REPLY, type ChatTurn, type ChatRestaurant } from "@/lib/mala-prompt";

type ChatRequestBody = {
  message: string;
  history?: ChatTurn[];
  moods?: string[];
  distance?: number;
  lat?: number;
  lng?: number;
};

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ reply: CHAT_FALLBACK_REPLY, source: "error" as const }, { status: 200 });
  }

  let body: ChatRequestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { message, history = [], moods = [], distance = 10, lat, lng } = body;
  if (!message) {
    return NextResponse.json({ error: "message is required." }, { status: 400 });
  }

  const approved = await getApprovedRestaurants();
  const withinRange = approved.filter((r) => {
    if (lat == null || lng == null || r.lat == null || r.lng == null) return true;
    return haversineKm({ lat, lng }, { lat: r.lat, lng: r.lng }) <= distance;
  });

  const restaurantContext: ChatRestaurant[] = await Promise.all(
    withinRange.map(async (r) => {
      const dishRows = await getDishesForRestaurant(r.id);
      const km =
        lat != null && lng != null && r.lat != null && r.lng != null
          ? Math.round(haversineKm({ lat, lng }, { lat: r.lat, lng: r.lng }) * 10) / 10
          : 0;
      return {
        name: r.name,
        cuisine: r.cuisine,
        area: r.area,
        distance: km,
        tip: r.malaQuote,
        moods: r.moods,
        halal: r.halalAnswer === "certified" || r.halalAnswer === "friendly" ? r.halalAnswer : "none",
        dishes: dishRows.map((d) => ({
          name: d.name,
          description: d.description,
          mustOrder: d.mustOrder,
          vibe: d.vibe,
          recommendCount: d.vetterRecommendCount + d.travellerRecommendCount,
        })),
      };
    }),
  );

  const systemInstruction = `${MALA_SYSTEM_PROMPT}\n\nContext for this request:\nmoods: ${JSON.stringify(
    moods,
  )}\ndistance: ${distance}km\nrestaurants: ${JSON.stringify(restaurantContext)}`;

  const contents = [
    ...history.map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
        }),
      },
    );

    if (!res.ok) {
      return NextResponse.json({ reply: CHAT_FALLBACK_REPLY, source: "error" as const });
    }

    const data = await res.json();
    const reply = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((p: { text?: string }) => p.text ?? "")
      .join("")
      .trim();

    if (!reply) {
      return NextResponse.json({ reply: CHAT_FALLBACK_REPLY, source: "error" as const });
    }

    return NextResponse.json({ reply, source: "backend" as const });
  } catch {
    return NextResponse.json({ reply: CHAT_FALLBACK_REPLY, source: "error" as const });
  }
}
