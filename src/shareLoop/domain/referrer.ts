import {SHARE_CAMPAIGN} from "@/constants/env";
import {isValidVideoId} from "@/utils/youtube";

/**
 * How long after install the referrer still decides the first screen. An
 * over-the-air update reaches people who installed months ago; their old
 * referrer must not suddenly open some old episode.
 */
export const REFERRER_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Where a shared link wanted the new install to land. */
export type ReferredOpen =
    | {kind: "video"; videoId: string; medium: string | null}
    | {kind: "chat"; medium: string | null};

/** What a voice-note page puts in `utm_content`: open the chat. */
export const CHAT_TARGET = "chat";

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
 * Where a share link wanted the install to land, if anywhere. Play hands back
 * what the landing page put in `referrer`:
 * `utm_source=app_share&utm_medium=<surface>&utm_content=<videoId | chat>`,
 * possibly still URL-encoded and possibly as a full URL.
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
    const content = params.get("utm_content");
    const medium = params.get("utm_medium") || null;
    if (content === CHAT_TARGET) return {kind: "chat", medium};
    if (!isValidVideoId(content)) return null;
    return {kind: "video", videoId: content, medium};
};

export const isFreshInstall = (
    installedAt: number | null,
    now: number
): boolean =>
    installedAt !== null &&
    now >= installedAt &&
    now - installedAt < REFERRER_WINDOW_MS;
