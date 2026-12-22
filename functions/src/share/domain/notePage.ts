import type {SharedNote} from "../../voice/domain/notes";
import {NOTE_HASH} from "../../voice/domain/notes";
import {
    appIntentUrlFor,
    COPY as EPISODE_COPY,
    escapeHtml,
    LANDING_SCRIPT,
    playStoreUrlFor,
    SITE_URL,
    STYLE,
} from "./landing";

export const SUPPORT_EMAIL = "llaapp.solutions@gmail.com";
/** Square brand image for link previews (hosting/og/nota.jpg). */
export const NOTE_OG_IMAGE = `${SITE_URL}/og/nota.jpg`;
const NOTE_SURFACE = "voice_note";

/** `/nota/<hash>` (optionally with a trailing slash) -> hash, or null. */
export const parseNotePath = (path: string): string | null => {
    const match = /^\/nota\/([^/]+)\/?$/.exec(path);
    if (!match) return null;
    return NOTE_HASH.test(match[1]) ? match[1] : null;
};

/** What a link preview shows: short enough for one WhatsApp card line. */
export const previewText = (text: string, max = 110): string =>
    text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

export const NOTE_COPY = {
    kicker: "Te mandaron un audio",
    title: (name: string) => `${name} mandó un audio`,
    badge: "Voz IA",
    disclosure:
        "Voz generada con IA en la app Hablando Huevadas, con permiso de los personajes. No es una grabación real.",
    cta: (name: string) => `Háblale tú a ${name}`,
    pitch: "Gratis. Les escribes y te responden con audios. Y están todos los episodios y shorts.",
    report: "Reportar este audio",
    ogTitle: (name: string) => `🎙️ ${name} mandó un audio`,
    ogDescription: (text: string) => `“${previewText(text)}” · Voz IA`,
    missingTitle: "Ese audio ya no está",
    missingBody: "Lo borraron o el enlace está mal. En la app te mandan otros.",
} as const;

const NOTE_STYLE = `
.vn{display:flex;gap:12px;align-items:flex-start;background:#16161B;border:1px solid #26262E;border-radius:16px;padding:14px}
.avatar{flex:none;width:40px;height:40px;border-radius:999px;background:#D4FF00;color:#0B0B0E;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:18px}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.who{display:flex;gap:8px;align-items:center;font-weight:700}
.badge{font-size:12px;font-weight:700;color:#0B0B0E;background:#7DE3FF;border-radius:999px;padding:2px 8px}
audio{width:100%}
.quote{margin:0;font-size:16px;color:#F4F4F0}
.disclosure{margin:0;font-size:13px;color:#A3A3A8}
.report{display:block;text-align:center;color:#6E6E76;font-size:13px}
`;

type NotePageInput = {
    hash: string | null;
    note: SharedNote | null;
    audioUrl: string | null;
};

/**
 * The page a shared voice note opens. The note plays right away, labelled as
 * AI wherever it appears (title, badge, line under the audio, preview), and
 * the ask is to try the chat: the one thing YouTube cannot give them.
 */
export const renderNotePage = ({
    hash,
    note,
    audioUrl,
}: NotePageInput): string => {
    const e = escapeHtml;
    const found = hash !== null && note !== null && audioUrl !== null;
    const name = note?.name ?? "";
    const title = found ? NOTE_COPY.title(name) : NOTE_COPY.missingTitle;
    const url = hash ? `${SITE_URL}/nota/${hash}` : SITE_URL;
    const target = {kind: "chat"} as const;
    const description = found
        ? NOTE_COPY.ogDescription(note.text)
        : EPISODE_COPY.description;

    const body = found
        ? `<div class="vn">
<div class="avatar" aria-hidden="true">${e(name.charAt(0).toUpperCase())}</div>
<div class="body">
<div class="who">${e(name)} <span class="badge">${e(NOTE_COPY.badge)}</span></div>
<audio controls preload="metadata" src="${e(audioUrl)}"></audio>
<p class="quote">“${e(note.text)}”</p>
</div>
</div>
<p class="disclosure">${e(NOTE_COPY.disclosure)}</p>`
        : `<p class="kicker">${e(NOTE_COPY.missingBody)}</p>`;

    const report = found
        ? `<a class="report" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Reporte audio ${hash}`)}">${e(NOTE_COPY.report)}</a>`
        : "";

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0B0B0E">
<meta name="robots" content="noindex">
<title>${e(found ? `${NOTE_COPY.ogTitle(name)} · ${EPISODE_COPY.brand}` : EPISODE_COPY.brand)}</title>
<meta name="description" content="${e(description)}">
<meta property="og:site_name" content="${e(EPISODE_COPY.brand)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${e(found ? NOTE_COPY.ogTitle(name) : title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(NOTE_OG_IMAGE)}">
${found ? `<meta property="og:audio" content="${e(audioUrl)}">\n<meta property="og:audio:type" content="audio/mp4">` : ""}
<meta name="twitter:card" content="summary">
<link rel="canonical" href="${e(url)}">
<style>${STYLE}${NOTE_STYLE}</style>
</head>
<body>
<main>
<p class="brand">${e(EPISODE_COPY.brand)}</p>
${found ? `<p class="kicker">${e(NOTE_COPY.kicker)}</p>` : ""}
<h1>${e(title)}</h1>
${body}
<a id="open" class="cta" href="${e(playStoreUrlFor(target, NOTE_SURFACE))}" data-intent="${e(appIntentUrlFor(target, NOTE_SURFACE))}">${e(found ? NOTE_COPY.cta(name) : EPISODE_COPY.openApp)}</a>
<p id="ios" class="kicker" hidden>${e(EPISODE_COPY.ios)}</p>
<p class="pitch">${e(NOTE_COPY.pitch)}</p>
${report}
</main>
<script>${LANDING_SCRIPT}</script>
</body>
</html>`;
};
