import { NextRequest, NextResponse } from "next/server";
import { searchRestaurantsNearbyMerged } from "@/lib/queries";
import { haversineKm } from "@/lib/geo";
import { MALA_SYSTEM_PROMPT, CHAT_FALLBACK_REPLY, type ChatTurn, type ChatRestaurant } from "@/lib/mala-prompt";

type ChatRequestBody = {
  message: string;
  history?: ChatTurn[];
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

  const { message, history = [], lat, lng } = body;
  if (!message) {
    return NextResponse.json({ error: "message is required." }, { status: 400 });
  }

  let restaurantContext: ChatRestaurant[] = [];
  if (lat != null && lng != null) {
    try {
      const { places } = await searchRestaurantsNearbyMerged({ lat, lng, radiusM: 5000 });
      restaurantContext = places
        .map((p) => ({
          name: p.name,
          address: p.address,
          distanceKm: Math.round(haversineKm({ lat, lng }, { lat: p.lat, lng: p.lng }) * 10) / 10,
          primaryType: p.primaryType,
          dietTags: p.dietTags,
          postCount: p.postCount,
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 25);
    } catch {
      // Places provider unavailable — fall through with an empty list so Mala says so honestly.
    }
  }

  const systemInstruction = `${MALA_SYSTEM_PROMPT}\n\nContext for this request:\nrestaurants: ${JSON.stringify(
    restaurantContext,
  )}`;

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
