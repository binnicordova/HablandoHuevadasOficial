/** What the landing page needs to know about one catalog entry. */
export type Episode = {
    id: string;
    title: string;
    kind: "video" | "short";
};

export type EpisodeIndex = Map<string, Episode>;

type RawItem = {id?: unknown; title?: unknown; title_clean?: unknown};

const toEpisode = (raw: RawItem, kind: Episode["kind"]): Episode | null => {
    if (typeof raw.id !== "string" || typeof raw.title !== "string") {
        return null;
    }
    const clean =
        typeof raw.title_clean === "string" && raw.title_clean.trim()
            ? raw.title_clean.trim()
            : null;
    return {id: raw.id, title: clean ?? raw.title.trim(), kind};
};

/**
 * Indexes the published `data.json` ({channel, videos, shorts}) by id. Bad
 * rows are skipped rather than failing the page: a link to one good episode
 * must not break because another row is malformed.
 */
export const indexCatalog = (data: unknown): EpisodeIndex => {
    const index: EpisodeIndex = new Map();
    if (typeof data !== "object" || data === null) return index;
    const {videos, shorts} = data as {videos?: unknown; shorts?: unknown};
    const add = (list: unknown, kind: Episode["kind"]) => {
        if (!Array.isArray(list)) return;
        for (const raw of list) {
            if (typeof raw !== "object" || raw === null) continue;
            const episode = toEpisode(raw as RawItem, kind);
            if (episode && !index.has(episode.id)) {
                index.set(episode.id, episode);
            }
        }
    };
    add(videos, "video");
    add(shorts, "short");
    return index;
};

/**
 * Reads the catalog at most once per `ttlMs` per instance. A failed read
 * keeps serving the last good copy: a stale title beats a broken preview.
 */
export const cachedCatalog = (
    read: () => Promise<Buffer | null>,
    ttlMs: number,
    now: () => number = Date.now
) => {
    let value: EpisodeIndex | null = null;
    let loadedAt = Number.NEGATIVE_INFINITY;
    let inflight: Promise<EpisodeIndex | null> | null = null;

    const load = async (): Promise<EpisodeIndex | null> => {
        try {
            const buffer = await read();
            if (buffer) {
                value = indexCatalog(JSON.parse(buffer.toString("utf8")));
                loadedAt = now();
            }
        } catch {
            /* keep the stale copy, if any */
        }
        return value;
    };

    return async (): Promise<EpisodeIndex | null> => {
        if (value && now() - loadedAt < ttlMs) return value;
        inflight ??= load().finally(() => {
            inflight = null;
        });
        return inflight;
    };
};
