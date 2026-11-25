"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { DEFAULT_CENTER } from "@/lib/geo";
import { formatDistance, formatPlaceMeta, placeLabelText } from "@/lib/place-labels";
import { MAX_VIDEO_BYTES } from "@/lib/minutes";
import { createMinute } from "@/lib/actions/minute-actions";
import { Skeleton } from "@/components/ui/skeleton";

type Place = { placeId: string; name: string; address: string; primaryType: string | null; lat: number; lng: number; distanceKm?: number };

// Grabs a single frame from the chosen video as a JPEG, used as the feed
// poster image before the browser has buffered enough to render a frame
// itself. Best-effort: a null result just means no custom poster.
function captureThumbnail(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = URL.createObjectURL(file);
    const cleanup = () => URL.revokeObjectURL(video.src);
    video.onloadeddata = () => {
      video.currentTime = Math.min(0.3, (video.duration || 1) / 2);
    };
    video.onseeked = () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        cleanup();
        resolve(null);
        return;
      }
      ctx.drawImage(video, 0, 0);
      canvas.toBlob(
        (blob) => {
          cleanup();
          resolve(blob);
        },
        "image/jpeg",
        0.8,
      );
    };
    video.onerror = () => {
      cleanup();
      resolve(null);
    };
  });
}

export function MinuteUploadClient() {
  const router = useRouter();
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placeQuery, setPlaceQuery] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setError(null);
    if (!file) return;
    if (file.size > MAX_VIDEO_BYTES) {
      setError(`That video is too large (max ${Math.round(MAX_VIDEO_BYTES / (1024 * 1024))}MB).`);
      return;
    }
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
  }

  function openPicker() {
    setPickerOpen(true);
    if (places.length > 0 || placesLoading) return;
    setPlacesLoading(true);
    const load = (c: { lat: number; lng: number }) =>
      fetch(`/api/places/search?lat=${c.lat}&lng=${c.lng}&radiusM=20000`)
        .then((res) => res.json())
        .then((data: { places: Place[] }) => setPlaces(data.places || []))
        .catch(() => setPlaces([]))
        .finally(() => setPlacesLoading(false));
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => load({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => load(DEFAULT_CENTER),
        { timeout: 5000 },
      );
    } else {
      load(DEFAULT_CENTER);
    }
  }

  const filteredPlaces = placeQuery.trim()
    ? places.filter((p) => p.name.toLowerCase().includes(placeQuery.trim().toLowerCase()))
    : places;

  async function handleSubmit() {
    if (!videoFile) {
      setError("Pick a video first.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      setStatus("Uploading video…");
      const videoUpload = await upload(`minutes/${Date.now()}-${videoFile.name}`, videoFile, {
        access: "public",
        handleUploadUrl: "/api/minutes/upload",
        clientPayload: "video",
      });

      let thumbnailUrl: string | null = null;
      const thumbBlob = await captureThumbnail(videoFile);
      if (thumbBlob) {
        setStatus("Uploading thumbnail…");
        const thumbUpload = await upload(`minutes/${Date.now()}-thumb.jpg`, thumbBlob, {
          access: "public",
          handleUploadUrl: "/api/minutes/upload",
          clientPayload: "thumbnail",
        });
        thumbnailUrl = thumbUpload.url;
      }

      setStatus("Posting…");
      const result = await createMinute({
        placeId: selectedPlace?.placeId ?? null,
        videoUrl: videoUpload.url,
        thumbnailUrl,
        caption,
      });
      if (result?.error) {
        setError(result.error);
        setSubmitting(false);
        setStatus(null);
        return;
      }
      router.push("/minutes");
    } catch {
      setError("Upload failed — try again.");
      setSubmitting(false);
      setStatus(null);
    }
  }

  return (
    <div className="flex-1 flex flex-col px-4 py-4 gap-4">
      {videoPreview ? (
        <div className="relative w-full aspect-[9/16] max-h-[50vh] mx-auto bg-dark/5 rounded-xl overflow-hidden">
          <video src={videoPreview} className="w-full h-full object-cover" controls muted playsInline />
          <button
            type="button"
            onClick={() => {
              setVideoFile(null);
              setVideoPreview(null);
            }}
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white text-sm"
          >
            ✕
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="field w-full aspect-[9/16] max-h-[50vh] mx-auto flex flex-col items-center justify-center gap-2 text-muted"
        >
          <span className="text-3xl">🎬</span>
          <span className="text-sm font-semibold">Choose a video</span>
        </button>
      )}
      <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={handleFileChange} />

      <textarea
        className="field w-full resize-none"
        rows={3}
        placeholder="Say something about it… (hashtags like #spicy help it reach people who like that)"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        maxLength={500}
      />

      <div className="flex flex-col gap-2">
        {selectedPlace ? (
          <div className="flex items-center justify-between gap-2 pill bg-cream px-3 py-2">
            <span className="text-sm font-semibold truncate">📍 {selectedPlace.name}</span>
            <button type="button" onClick={() => setSelectedPlace(null)} className="text-xs text-muted shrink-0">
              Remove
            </button>
          </div>
        ) : (
          <button type="button" onClick={openPicker} className="text-sm font-semibold text-left" style={{ color: "#f4692b" }}>
            + Tag a restaurant (optional)
          </button>
        )}

        {pickerOpen && !selectedPlace && (
          <div className="border border-dark/10 rounded-xl overflow-hidden">
            <input
              className="field w-full rounded-none border-0 border-b border-dark/10"
              placeholder="Search restaurants by name"
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
            />
            <div className="max-h-56 overflow-y-auto divide-y divide-dark/10">
              {placesLoading ? (
                <div className="flex flex-col gap-1.5 px-3 py-3">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              ) : filteredPlaces.length === 0 ? (
                <p className="text-sm text-muted text-center py-4">No restaurants found nearby.</p>
              ) : (
                filteredPlaces.map((p) => (
                  <button
                    key={p.placeId}
                    type="button"
                    onClick={() => {
                      setSelectedPlace(p);
                      setPickerOpen(false);
                    }}
                    className="flex flex-col items-start px-3 py-2.5 text-left hover:bg-cream min-w-0 w-full"
                  >
                    <span className="font-semibold text-sm truncate w-full">{p.name}</span>
                    <span className="text-xs text-muted truncate w-full">
                      {formatPlaceMeta([p.distanceKm != null ? formatDistance(p.distanceKm) : null, p.address, placeLabelText(p.primaryType)])}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm font-semibold text-dark">{error}</p>}
      {status && !error && <p className="text-sm text-muted">{status}</p>}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!videoFile || submitting}
        className="rounded-lg px-4 py-3 font-semibold text-sm text-white disabled:opacity-50 mt-auto"
        style={{ background: "#c6342a" }}
      >
        {submitting ? "Posting…" : "Post Minute"}
      </button>
    </div>
  );
}
