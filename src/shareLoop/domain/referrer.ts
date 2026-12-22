import {SHARE_CAMPAIGN} from "@/constants/env";
import {isValidVideoId} from "@/utils/youtube";

/**
 * How long after install the referrer still decides the first screen. An
 * over-the-air update reaches people who installed months ago; their old
 * referrer must not suddenly open some old episode.
 */
export const REFERRER_WINDOW_MS = 24 * 60 * 60 * 1000;

export type ReferredOpen = {videoId: string; medium: string | null};

const decode = (value: string): string => {
    try {
        return decodeURIComponent(value.replace(/\+/g, " "));
    } catch {
        return value;
    }
};

/** `a=1&b=2` into a map. Hand-rolled: React Native's URLSearchParams is partial. */
const parseQuery = (query: string): Map<string, string> => {
    const params = new Map<string, string>();
    for (const pair of query.split("&")) {
        if (!pair) continue;
        const at = pair.indexOf("=");
        const key = decode(at === -1 ? pair : pair.slice(0, at));
        const value = at === -1 ? "" : decode(pair.slice(at + 1));
        if (!params.has(key)) params.set(key, value);
    }
    return params;
};

/**
 * The episode a share link carried through the Play install, if any. Play
 * hands back what the landing page put in `referrer`:
 * `utm_source=app_share&utm_medium=<surface>&utm_content=<videoId>`, possibly
 * still URL-encoded and possibly as a full URL.
 */
export const parseInstallReferrer = (
    raw: string | null | undefined
): ReferredOpen | null => {
    if (!raw) return null;
    let query = raw.trim();
    if (!query.includes("=") && query.includes("%3D")) query = decode(query);
    const mark = query.indexOf("?");
    if (mark !== -1) query = query.slice(mark + 1);

    const params = parseQuery(query);
    if (params.get("utm_source") !== SHARE_CAMPAIGN) return null;
    const videoId = params.get("utm_content");
    if (!isValidVideoId(videoId)) return null;
    return {videoId, medium: params.get("utm_medium") || null};
};

export const isFreshInstall = (
    installedAt: number | null,
    now: number
): boolean =>
    installedAt !== null &&
    now >= installedAt &&
    now - installedAt < REFERRER_WINDOW_MS;
