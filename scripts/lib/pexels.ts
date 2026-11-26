// Minimal Pexels client for scripts/seed-demo.ts. Not part of the app
// bundle — this only ever runs from a script, via `npm run seed:demo`.
import fs from "node:fs/promises";
import path from "node:path";

const CACHE_DIR = path.join(process.cwd(), ".seed-cache");
const API_BASE_PHOTOS = "https://api.pexels.com/v1/search";
const API_BASE_VIDEOS = "https://api.pexels.com/videos/search";

function apiKey(): string {
  const key = process.env.PEXELS_API_KEY;
  if (!key) {
    throw new Error(
      "PEXELS_API_KEY is not set. Get one at https://www.pexels.com/api/ and add it to .env.local.",
    );
  }
  return key;
}

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

async function readJsonCache<T>(file: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJsonCache(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2));
}

async function cachedFetchJson<T>(cacheFile: string, url: string): Promise<T> {
  const cached = await readJsonCache<T>(cacheFile);
  if (cached) return cached;

  const res = await fetch(url, { headers: { Authorization: apiKey() } });
  if (!res.ok) {
    throw new Error(`Pexels request failed (${res.status}): ${url}`);
  }
  const data = (await res.json()) as T;
  await writeJsonCache(cacheFile, data);
  return data;
}

// Downloads a URL's bytes to a local cache path, skipping the request
// entirely if already cached from a previous run.
async function cachedDownload(cacheFile: string, url: string): Promise<Buffer> {
  try {
    return await fs.readFile(cacheFile);
  } catch {
    // not cached yet
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  await fs.mkdir(path.dirname(cacheFile), { recursive: true });
  await fs.writeFile(cacheFile, buffer);
  return buffer;
}

type PexelsPhoto = {
  id: number;
  photographer: string;
  photographer_url: string;
  url: string;
  src: { large2x: string; large: string; original: string };
};

type PexelsPhotoSearchResponse = { photos: PexelsPhoto[] };

export type ResolvedPhoto = {
  bytes: Buffer;
  photographer: string;
  photographerUrl: string;
  pexelsUrl: string;
};

// Searches Pexels for a photo and downloads the best match's full-size
// bytes. Caches both the search response and the downloaded bytes under
// .seed-cache/, keyed by the query, so re-running the seed is instant and
// doesn't re-hit Pexels or re-download anything already fetched.
export async function resolvePexelsPhoto(
  query: string,
  { orientation = "square" as "portrait" | "square" } = {},
): Promise<ResolvedPhoto | null> {
  const slug = slugify(query);
  const searchCacheFile = path.join(CACHE_DIR, "photos", `${slug}.json`);
  const url = `${API_BASE_PHOTOS}?query=${encodeURIComponent(query)}&orientation=${orientation}&per_page=5`;

  let data: PexelsPhotoSearchResponse;
  try {
    data = await cachedFetchJson<PexelsPhotoSearchResponse>(searchCacheFile, url);
  } catch (err) {
    console.warn(`  Pexels photo search failed for "${query}": ${(err as Error).message}`);
    return null;
  }

  const photo = data.photos?.[0];
  if (!photo) return null;

  const bytesCacheFile = path.join(CACHE_DIR, "photos", `${slug}-${photo.id}.jpg`);
  const bytes = await cachedDownload(bytesCacheFile, photo.src.large2x ?? photo.src.large ?? photo.src.original);

  return {
    bytes,
    photographer: photo.photographer,
    photographerUrl: photo.photographer_url,
    pexelsUrl: photo.url,
  };
}

type PexelsVideoFile = {
  id: number;
  quality: string; // "hd" | "sd" | "hls"
  file_type: string;
  width: number;
  height: number;
  link: string;
};

type PexelsVideo = {
  id: number;
  duration: number;
  url: string;
  image: string;
  user: { name: string; url: string };
  video_files: PexelsVideoFile[];
};

type PexelsVideoSearchResponse = { videos: PexelsVideo[] };

export type ResolvedVideo = {
  videoBytes: Buffer;
  thumbnailBytes: Buffer | null;
  photographer: string;
  photographerUrl: string;
  pexelsUrl: string;
};

const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const QUALITY_RANK: Record<string, number> = { hd: 0, sd: 1 };

async function contentLength(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    const len = res.headers.get("content-length");
    return len ? Number(len) : null;
  } catch {
    return null;
  }
}

// Searches Pexels for a short portrait video (6-20s), picks an HD file
// under 15MB if one exists (falling back to SD), downloads it plus its
// preview-frame thumbnail, and caches everything under .seed-cache/.
export async function resolvePexelsVideo(
  query: string,
  { minDuration = 6, maxDuration = 20 } = {},
): Promise<ResolvedVideo | null> {
  const slug = slugify(query);
  const searchCacheFile = path.join(CACHE_DIR, "videos", `${slug}.json`);
  const url = `${API_BASE_VIDEOS}?query=${encodeURIComponent(query)}&orientation=portrait&per_page=15`;

  let data: PexelsVideoSearchResponse;
  try {
    data = await cachedFetchJson<PexelsVideoSearchResponse>(searchCacheFile, url);
  } catch (err) {
    console.warn(`  Pexels video search failed for "${query}": ${(err as Error).message}`);
    return null;
  }

  const candidates = (data.videos ?? []).filter((v) => v.duration >= minDuration && v.duration <= maxDuration);
  if (candidates.length === 0) {
    console.warn(`  No Pexels video for "${query}" between ${minDuration}-${maxDuration}s.`);
    return null;
  }

  for (const video of candidates) {
    const files = (video.video_files ?? [])
      .filter((f) => f.file_type === "video/mp4" && f.quality in QUALITY_RANK)
      .sort((a, b) => QUALITY_RANK[a.quality] - QUALITY_RANK[b.quality]);

    for (const file of files) {
      const size = await contentLength(file.link);
      if (size != null && size > MAX_VIDEO_BYTES) continue;

      const videoCacheFile = path.join(CACHE_DIR, "videos", `${slug}-${video.id}-${file.id}.mp4`);
      const videoBytes = await cachedDownload(videoCacheFile, file.link);
      if (videoBytes.byteLength > MAX_VIDEO_BYTES) continue; // size header was missing/wrong — verify for real

      let thumbnailBytes: Buffer | null = null;
      if (video.image) {
        try {
          const thumbCacheFile = path.join(CACHE_DIR, "videos", `${slug}-${video.id}-thumb.jpg`);
          thumbnailBytes = await cachedDownload(thumbCacheFile, video.image);
        } catch {
          thumbnailBytes = null;
        }
      }

      return {
        videoBytes,
        thumbnailBytes,
        photographer: video.user.name,
        photographerUrl: video.user.url,
        pexelsUrl: video.url,
      };
    }
  }

  console.warn(`  No Pexels video under 15MB found for "${query}".`);
  return null;
}
