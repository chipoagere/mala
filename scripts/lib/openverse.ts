// Openverse (api.openverse.org) image search — used as the default photo
// source for scripts/seed-demo.ts because, unlike Pexels/Pixabay, it needs
// no API key/application at all: it indexes CC-licensed photos from
// Wikimedia Commons, Flickr, and others, and anonymous requests just work
// (rate-limited, which is fine for a one-off seed run). It has no video
// search at all, so Mala Minutes still needs PEXELS_API_KEY — see pexels.ts.
import fs from "node:fs/promises";
import path from "node:path";

const CACHE_DIR = path.join(process.cwd(), ".seed-cache", "openverse");
const API_BASE = "https://api.openverse.org/v1/images/";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

async function readJsonCache<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

async function writeJsonCache(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2));
}

type OpenverseImage = {
  id: string;
  url: string;
  creator: string | null;
  creator_url: string | null;
  foreign_landing_url: string;
  license: string;
  mature: boolean;
};

type OpenverseSearchResponse = { results: OpenverseImage[] };

export type ResolvedPhoto = {
  bytes: Buffer;
  photographer: string;
  photographerUrl: string;
  pageUrl: string;
};

// Searches Openverse for a non-mature photo and downloads the first
// candidate whose source link still resolves (Flickr-hosted originals go
// dead fairly often). Caches the search response and the downloaded bytes
// under .seed-cache/, keyed by query, so re-running the seed is instant.
export async function resolveOpenversePhoto(query: string): Promise<ResolvedPhoto | null> {
  const slug = slugify(query);
  const searchCacheFile = path.join(CACHE_DIR, `${slug}.json`);

  let data = await readJsonCache<OpenverseSearchResponse>(searchCacheFile);
  if (!data) {
    // No aspect_ratio filter: it over-restricts niche queries to near-zero
    // results, and the post photo UI already center-crops to a square itself
    // (see .aspect-square in post-card.tsx), so the source ratio doesn't matter.
    const url = `${API_BASE}?q=${encodeURIComponent(query)}&mature=false&page_size=10`;
    // Anonymous Openverse requests occasionally 5xx/timeout under load —
    // worth one retry before giving up on an otherwise-good query.
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        res = await fetch(url);
        if (res.ok) break;
      } catch {
        res = null;
      }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
    }
    if (!res || !res.ok) {
      console.warn(`  Openverse search failed for "${query}"${res ? ` (${res.status})` : ""}.`);
      return null;
    }
    data = (await res.json()) as OpenverseSearchResponse;
    await writeJsonCache(searchCacheFile, data);
  }

  for (const img of data.results ?? []) {
    if (img.mature) continue;
    const bytesCacheFile = path.join(CACHE_DIR, `${slug}-${img.id}.jpg`);
    try {
      const bytes = await (async () => {
        try {
          return await fs.readFile(bytesCacheFile);
        } catch {
          // not cached
        }
        const res = await fetch(img.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        await fs.mkdir(path.dirname(bytesCacheFile), { recursive: true });
        await fs.writeFile(bytesCacheFile, buf);
        return buf;
      })();

      return {
        bytes,
        photographer: img.creator || "Unknown",
        photographerUrl: img.creator_url || img.foreign_landing_url,
        pageUrl: img.foreign_landing_url,
      };
    } catch (err) {
      console.warn(`  Openverse image ${img.id} for "${query}" failed to download (${(err as Error).message}), trying next match.`);
      continue;
    }
  }

  console.warn(`  No usable Openverse photo found for "${query}".`);
  return null;
}
