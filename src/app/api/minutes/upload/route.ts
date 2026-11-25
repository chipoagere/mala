import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { MAX_VIDEO_BYTES } from "@/lib/minutes";

// Mints a short-lived client upload token so the browser can PUT the video
// bytes straight to Blob storage, skipping this server entirely — a Vercel
// Function's request body is capped at 4.5MB, far below a short video clip.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        // clientPayload just distinguishes video vs. thumbnail uploads for
        // the content-type allowlist below.
        const isThumbnail = clientPayload === "thumbnail";
        return {
          allowedContentTypes: isThumbnail ? ["image/jpeg"] : ["video/mp4", "video/webm", "video/quicktime"],
          maximumSizeInBytes: isThumbnail ? 2 * 1024 * 1024 : MAX_VIDEO_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId: session.user!.id }),
        };
      },
      onUploadCompleted: async () => {
        // No server-side bookkeeping needed here — createMinute (the server
        // action) persists the row once the client has both URLs in hand.
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
