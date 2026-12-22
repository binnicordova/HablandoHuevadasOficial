import type {AddressInfo} from "node:net";
import {afterEach, describe, expect, it} from "vitest";
import {
    cachedCatalog,
    type EpisodeIndex,
    indexCatalog,
} from "../domain/catalog";
import {
    appIntentUrl,
    escapeHtml,
    LANDING_SCRIPT,
    parseVideoPath,
    playStoreUrl,
    renderLanding,
    STYLE,
    sanitizeSurface,
} from "../domain/landing";
import {
    NOTE_COPY,
    parseNotePath,
    previewText,
    renderNotePage,
} from "../domain/notePage";
import {createShareApp, type ShareOpen} from "../http/app";

const ID = "UOGCSLbFIkE";
const NOTE_HASH = "f".repeat(64);
const NOTE = {
    voice: "ricardo-sample",
    name: "Ricardo",
    text: "Oe causa <b>ya fue</b>",
    sharedAt: "2026-12-22T00:00:00Z",
};
const SHORT_ID = "abcdefghijk";

const catalog = indexCatalog({
    channel: "HH",
    videos: [
        {id: ID, title: "EL KEKE MÁS SECO", title_clean: "El keke más seco"},
        {id: 42, title: "broken row"},
    ],
    shorts: [{id: SHORT_ID, title: "Un short <b>raro</b>"}],
});

describe("parseVideoPath", () => {
    it("accepts /video/<youtube id>, with or without a trailing slash", () => {
        expect(parseVideoPath(`/video/${ID}`)).toBe(ID);
        expect(parseVideoPath(`/video/${ID}/`)).toBe(ID);
    });

    it("rejects anything that is not a YouTube id", () => {
        expect(parseVideoPath("/video/short")).toBeNull();
        expect(parseVideoPath("/video/<script>alert</")).toBeNull();
        expect(parseVideoPath(`/video/${ID}/extra`)).toBeNull();
        expect(parseVideoPath("/privacidad")).toBeNull();
    });
});

describe("links", () => {
    it("tags the Play link so the app can open the episode after install", () => {
        const url = new URL(playStoreUrl(ID, "chat_gate"));
        expect(url.searchParams.get("id")).toBe("com.hablandohuevadasoficial");
        expect(url.searchParams.get("referrer")).toBe(
            `utm_source=app_share&utm_medium=chat_gate&utm_content=${ID}`
        );
    });

    it("opens the app through its scheme and falls back to Play", () => {
        const intent = appIntentUrl(ID, "player");
        expect(intent.startsWith(`intent://video/${ID}#Intent;`)).toBe(true);
        expect(intent).toContain("scheme=hablandohuevadasoficial.com;");
        expect(intent).toContain("package=com.hablandohuevadasoficial;");
        const fallback = /S\.browser_fallback_url=([^;]+);/.exec(intent)?.[1];
        expect(decodeURIComponent(fallback ?? "")).toBe(
            playStoreUrl(ID, "player")
        );
    });

    it("keeps unknown surfaces out of the attribution", () => {
        expect(sanitizeSurface("chat_gate")).toBe("chat_gate");
        expect(sanitizeSurface("x&utm_source=evil")).toBe("link");
        expect(sanitizeSurface(["a"])).toBe("link");
        expect(sanitizeSurface(undefined)).toBe("link");
    });
});

describe("catalog", () => {
    it("indexes videos and shorts, prefers the clean title, skips bad rows", () => {
        expect(catalog.get(ID)).toEqual({
            id: ID,
            title: "El keke más seco",
            kind: "video",
        });
        expect(catalog.get(SHORT_ID)?.kind).toBe("short");
        expect(catalog.size).toBe(2);
        expect(indexCatalog(null).size).toBe(0);
    });

    it("reads once per TTL and keeps the last good copy when a read fails", async () => {
        let reads = 0;
        let fail = false;
        let clock = 0;
        const load = cachedCatalog(
            async () => {
                reads += 1;
                if (fail) throw new Error("storage down");
                return Buffer.from(
                    JSON.stringify({videos: [{id: ID, title: "T"}]})
                );
            },
            1000,
            () => clock
        );
        expect((await load())?.get(ID)?.title).toBe("T");
        await load();
        expect(reads).toBe(1);
        clock = 5000;
        fail = true;
        expect((await load())?.get(ID)?.title).toBe("T");
        expect(reads).toBe(2);
    });
});

describe("renderLanding", () => {
    it("gives WhatsApp a per-episode preview", () => {
        const html = renderLanding({
            id: ID,
            episode: catalog.get(ID) ?? null,
            surface: "player",
        });
        expect(html).toContain(
            '<meta property="og:title" content="El keke más seco">'
        );
        expect(html).toContain(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
        expect(html).toContain(`youtube-nocookie.com/embed/${ID}`);
        expect(html).toContain(`https://www.youtube.com/watch?v=${ID}`);
    });

    it("escapes catalog text and uses the shorts URL shape for shorts", () => {
        const html = renderLanding({
            id: SHORT_ID,
            episode: catalog.get(SHORT_ID) ?? null,
            surface: "shorts",
        });
        expect(html).not.toContain("<b>raro</b>");
        expect(html).toContain(escapeHtml("Un short <b>raro</b>"));
        expect(html).toContain(`https://www.youtube.com/shorts/${SHORT_ID}`);
        expect(html).toContain('class="player tall"');
    });

    it("still plays an id the catalog does not know yet", () => {
        const html = renderLanding({id: ID, episode: null, surface: "link"});
        expect(html).toContain(`youtube-nocookie.com/embed/${ID}`);
        expect(html).toContain(
            "<title>Hablando Huevadas · Hablando Huevadas</title>"
        );
    });
});

describe("shareLink app", () => {
    let close: (() => void) | undefined;
    afterEach(() => close?.());

    const serve = (index: EpisodeIndex | null = catalog) => {
        const opens: ShareOpen[] = [];
        const server = createShareApp({
            loadCatalog: async () => index,
            loadNote: async (hash) => (hash === NOTE_HASH ? NOTE : null),
            noteAudioUrl: (hash) =>
                `https://firebasestorage.googleapis.com/a/${hash}.m4a`,
            log: (entry) => opens.push(entry),
        }).listen(0);
        close = () => server.close();
        const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        return {
            opens,
            get: (path: string, init?: RequestInit) => fetch(base + path, init),
        };
    };

    it("serves the episode page, cached, with a locked-down CSP", async () => {
        const {get, opens} = serve();
        const res = await get(`/video/${ID}?s=chat_gate`);
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toContain("text/html");
        expect(res.headers.get("cache-control")).toContain("s-maxage=300");
        const csp = res.headers.get("content-security-policy") ?? "";
        expect(csp).toContain("default-src 'none'");
        expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
        expect(await res.text()).toContain("El keke más seco");
        expect(opens).toEqual([{id: ID, surface: "chat_gate", found: true}]);
    });

    it("answers a broken link with a 404 page that still offers the app", async () => {
        const {get, opens} = serve();
        const res = await get("/video/nope");
        expect(res.status).toBe(404);
        expect(await res.text()).toContain("play.google.com");
        expect(opens[0]).toEqual({id: null, surface: "link", found: false});
    });

    it("works when the catalog cannot be read", async () => {
        const {get, opens} = serve(null);
        const res = await get(`/video/${ID}`);
        expect(res.status).toBe(200);
        expect(opens[0].found).toBe(false);
    });

    it("only answers GET and HEAD", async () => {
        const {get} = serve();
        expect((await get(`/video/${ID}`, {method: "HEAD"})).status).toBe(200);
        expect((await get(`/video/${ID}`, {method: "POST"})).status).toBe(405);
    });

    it("serves a shared voice note with its own CSP", async () => {
        const {get, opens} = serve();
        const res = await get(`/nota/${NOTE_HASH}?s=voice_note`);
        expect(res.status).toBe(200);
        const csp = res.headers.get("content-security-policy") ?? "";
        expect(csp).toContain(
            "media-src https://firebasestorage.googleapis.com"
        );
        expect(csp).not.toContain("frame-src");
        expect(await res.text()).toContain(`/a/${NOTE_HASH}.m4a`);
        expect(opens).toEqual([
            {kind: "note", id: NOTE_HASH, surface: "voice_note", found: true},
        ]);
    });

    it("answers an unknown or malformed note with a 404 page", async () => {
        const {get} = serve();
        expect((await get(`/nota/${"0".repeat(64)}`)).status).toBe(404);
        expect((await get("/nota/../../voices")).status).toBe(404);
        expect((await get("/nota")).status).toBe(404);
    });
});

describe("voice note page", () => {
    it("parses only content-hash paths", () => {
        expect(parseNotePath(`/nota/${NOTE_HASH}`)).toBe(NOTE_HASH);
        expect(parseNotePath(`/nota/${NOTE_HASH}/`)).toBe(NOTE_HASH);
        expect(parseNotePath("/nota/abc")).toBeNull();
        expect(parseNotePath(`/video/${NOTE_HASH}`)).toBeNull();
    });

    it("labels the audio as AI everywhere it shows, and escapes the text", () => {
        const html = renderNotePage({
            hash: NOTE_HASH,
            note: NOTE,
            audioUrl: "https://firebasestorage.googleapis.com/a.m4a",
        });
        expect(html).toContain(NOTE_COPY.disclosure);
        expect(html).toContain(`>${NOTE_COPY.badge}<`);
        expect(html).toContain("· Voz IA");
        expect(html).not.toContain("<b>ya fue</b>");
        expect(html).toContain("&lt;b&gt;ya fue&lt;/b&gt;");
        expect(html).toContain('<meta name="robots" content="noindex">');
    });

    it("sends people to the chat, in the app or after installing", () => {
        const html = renderNotePage({
            hash: NOTE_HASH,
            note: NOTE,
            audioUrl: "https://firebasestorage.googleapis.com/a.m4a",
        });
        expect(html).toContain("intent://chat#Intent;");
        expect(html).toContain(
            encodeURIComponent("utm_medium=voice_note&utm_content=chat")
        );
        expect(html).toContain(NOTE_COPY.cta("Ricardo"));
    });

    it("lets the iPhone script hide the app button", () => {
        // .cta sets display:block, which beats the hidden attribute unless a
        // rule says otherwise; the script hides the button with `hidden`.
        expect(LANDING_SCRIPT).toContain("b.hidden=true");
        expect(STYLE).toContain("[hidden]{display:none!important}");
    });

    it("keeps link previews to one line", () => {
        expect(previewText("corto")).toBe("corto");
        const long = previewText("a".repeat(300));
        expect(long.length).toBe(110);
        expect(long.endsWith("…")).toBe(true);
    });
});
