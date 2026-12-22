import type {Episode} from "./catalog";

export const SITE_URL = "https://hablandohuevadass.web.app";
export const ANDROID_PACKAGE = "com.hablandohuevadasoficial";
/** The custom scheme registered by the production build (app.config.ts). */
export const APP_SCHEME = "hablandohuevadasoficial.com";
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
/** Same campaign the app has always tagged its store links with. */
export const SHARE_CAMPAIGN = "app_share";

/** YouTube ids are 11 characters from this alphabet; nothing else is served. */
export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const SURFACE = /^[a-z_]{1,24}$/;

/** `/video/<id>` (optionally with a trailing slash) -> id, or null. */
export const parseVideoPath = (path: string): string | null => {
    const match = /^\/video\/([^/]+)\/?$/.exec(path);
    if (!match) return null;
    return VIDEO_ID.test(match[1]) ? match[1] : null;
};

/** The in-app surface the share came from, for attribution. */
export const sanitizeSurface = (value: unknown): string =>
    typeof value === "string" && SURFACE.test(value) ? value : "link";

/** Where the app should land: an episode, the chat, or its default. */
export type AppTarget = {kind: "video"; id: string} | {kind: "chat"} | null;

const targetPath = (target: AppTarget): string =>
    target?.kind === "video"
        ? `video/${target.id}`
        : target?.kind === "chat"
          ? "chat"
          : "";

/** What the app reads back from `utm_content` after the install. */
const targetContent = (target: AppTarget): string | null =>
    target?.kind === "video"
        ? target.id
        : target?.kind === "chat"
          ? "chat"
          : null;

/**
 * Play link that carries the target through the install: the app reads
 * `utm_content` from the install referrer on first launch and opens it.
 */
export const playStoreUrlFor = (target: AppTarget, surface: string): string => {
    const content = targetContent(target);
    const referrer = [
        `utm_source=${SHARE_CAMPAIGN}`,
        `utm_medium=${surface}`,
        content ? `utm_content=${content}` : null,
    ]
        .filter(Boolean)
        .join("&");
    return `${PLAY_URL}&referrer=${encodeURIComponent(referrer)}`;
};

/**
 * Chrome intent: opens the installed app on the target, or falls back to
 * the Play listing when it is not installed. It goes through the custom
 * scheme because builds before this page existed claim no https host here.
 */
export const appIntentUrlFor = (target: AppTarget, surface: string): string => {
    const fallback = encodeURIComponent(playStoreUrlFor(target, surface));
    return `intent://${targetPath(target)}#Intent;scheme=${APP_SCHEME};package=${ANDROID_PACKAGE};S.browser_fallback_url=${fallback};end`;
};

const videoTarget = (id: string | null): AppTarget =>
    id ? {kind: "video", id} : null;

export const playStoreUrl = (id: string | null, surface: string): string =>
    playStoreUrlFor(videoTarget(id), surface);

export const appIntentUrl = (id: string | null, surface: string): string =>
    appIntentUrlFor(videoTarget(id), surface);

export const escapeHtml = (value: string): string =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

/**
 * Picks the app link on Android and explains on iPhone, where there is no app
 * yet. Static on purpose: the page is cached per URL, so the server cannot
 * branch on the user agent, and a fixed script can be pinned by hash in the
 * CSP.
 */
export const LANDING_SCRIPT =
    '(function(){var u=navigator.userAgent,b=document.getElementById("open"),n=document.getElementById("ios");if(/android/i.test(u)){b.href=b.getAttribute("data-intent");}else if(/iphone|ipad|ipod/i.test(u)){b.hidden=true;n.hidden=false;}})();';

export const COPY = {
    brand: "Hablando Huevadas",
    kicker: "Te lo mandó un pata",
    openApp: "Ver en la app",
    appPitch:
        "Gratis. Todos los episodios, los shorts y un chat con las voces IA de Jorge y Ricardo.",
    youtube: "Seguir en YouTube",
    ios: "La app todavía es solo para Android. Míralo acá nomás.",
    description:
        "Míralo acá o en la app de Hablando Huevadas: episodios, shorts y un chat con las voces IA de Jorge y Ricardo.",
    missingTitle: "Esa huevada ya no está",
    missingBody: "El enlace está roto, pero la app tiene todo lo demás.",
} as const;

export const STYLE = `
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:#0B0B0E;color:#F4F4F0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.5}
main{max-width:480px;margin:0 auto;padding:20px 16px 40px;display:flex;flex-direction:column;gap:16px}
.brand{font-weight:700;letter-spacing:.2px;color:#D4FF00;font-size:15px;margin:0}
.kicker{margin:0;color:#A3A3A8;font-size:14px}
h1{margin:0;font-size:22px;line-height:1.25}
.player{position:relative;width:100%;border-radius:14px;overflow:hidden;background:#16161B}
.player.wide{aspect-ratio:16/9}
.player.tall{aspect-ratio:9/16;max-height:70vh;margin:0 auto;width:auto;height:70vh}
.player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.cta{display:block;text-align:center;background:#D4FF00;color:#0B0B0E;font-weight:700;font-size:17px;text-decoration:none;padding:15px 18px;border-radius:999px}
.cta:active{transform:scale(.98)}
.pitch{margin:0;color:#A3A3A8;font-size:14px;text-align:center}
.secondary{display:block;text-align:center;color:#F4F4F0;font-size:15px;padding:10px}
.note{margin:0;text-align:center;color:#A3A3A8;font-size:14px}
`;

type LandingInput = {
    /** A well-formed id, or null for a broken link. */
    id: string | null;
    /** The catalog entry, when the id is in the catalog. */
    episode: Episode | null;
    surface: string;
};

/**
 * The page a shared link opens. The episode plays right here, so whoever
 * receives a share gets the video first and the install ask second: a page
 * that walls the clip behind an install makes the sender look like spam.
 */
export const renderLanding = ({id, episode, surface}: LandingInput): string => {
    const isShort = episode?.kind === "short";
    const title = episode ? episode.title : id ? COPY.brand : COPY.missingTitle;
    const pageTitle = id ? `${title} · ${COPY.brand}` : COPY.brand;
    const url = id ? `${SITE_URL}/video/${id}` : SITE_URL;
    const image = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
    const watch = id
        ? isShort
            ? `https://www.youtube.com/shorts/${id}`
            : `https://www.youtube.com/watch?v=${id}`
        : "https://www.youtube.com/@HablandoHuevadas";
    const e = escapeHtml;

    const player = id
        ? `<div class="player ${isShort ? "tall" : "wide"}"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&amp;playsinline=1" title="${e(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="eager"></iframe></div>`
        : `<p class="note">${e(COPY.missingBody)}</p>`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0B0B0E">
<title>${e(pageTitle)}</title>
<meta name="description" content="${e(COPY.description)}">
<meta property="og:site_name" content="${e(COPY.brand)}">
<meta property="og:type" content="video.other">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(COPY.description)}">
<meta property="og:url" content="${e(url)}">
${image ? `<meta property="og:image" content="${e(image)}">\n<meta property="og:image:width" content="480">\n<meta property="og:image:height" content="360">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${e(url)}">
<style>${STYLE}</style>
</head>
<body>
<main>
<p class="brand">${e(COPY.brand)}</p>
${id ? `<p class="kicker">${e(COPY.kicker)}</p>` : ""}
<h1>${e(title)}</h1>
${player}
<a id="open" class="cta" href="${e(playStoreUrl(id, surface))}" data-intent="${e(appIntentUrl(id, surface))}">${e(COPY.openApp)}</a>
<p id="ios" class="note" hidden>${e(COPY.ios)}</p>
<p class="pitch">${e(COPY.appPitch)}</p>
<a class="secondary" href="${e(watch)}" rel="noopener">${e(COPY.youtube)}</a>
</main>
<script>${LANDING_SCRIPT}</script>
</body>
</html>`;
};
