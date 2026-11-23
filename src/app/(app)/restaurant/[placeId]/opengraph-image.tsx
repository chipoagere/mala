import { ImageResponse } from "next/og";
import { getOrCreateRestaurant, getAverageRating, getMergedRestaurantIds } from "@/lib/queries";
import { placeLabelText } from "@/lib/place-labels";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  const restaurant = await getOrCreateRestaurant(placeId);

  const name = restaurant?.name ?? "A place on Mala";
  const address = restaurant?.address ?? "";
  const labels = restaurant ? placeLabelText(restaurant.primaryType) : "";
  const avg = restaurant ? await getAverageRating(await getMergedRestaurantIds(restaurant.id)) : null;
  const photo = restaurant?.photoUrl;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          background: "#1a1a1a",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.55 }}
          />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0.1))",
          }}
        />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", padding: 64, gap: 16 }}>
          <span style={{ fontSize: 28, color: "#ffffffaa", letterSpacing: 2 }}>mala</span>
          <span style={{ fontSize: 64, fontWeight: 700, color: "white", lineHeight: 1.1 }}>{name}</span>
          <span style={{ fontSize: 30, color: "#ffffffcc" }}>
            {[address, labels, avg ? `${avg.average.toFixed(1)}/5 · ${avg.count} ratings` : null]
              .filter(Boolean)
              .join("  ·  ")}
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
