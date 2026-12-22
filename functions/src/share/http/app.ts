import {createHash} from "node:crypto";
import express, {type Request, type Response} from "express";
import type {EpisodeIndex} from "../domain/catalog";
import {
    LANDING_SCRIPT,
    parseVideoPath,
    renderLanding,
    sanitizeSurface,
} from "../domain/landing";

export type ShareOpen = {id: string | null; surface: string; found: boolean};

export interface ShareDeps {
    loadCatalog: () => Promise<EpisodeIndex | null>;
    /** One line per page view, for counting opens per episode and surface. */
    log: (entry: ShareOpen) => void;
}

const SCRIPT_HASH = createHash("sha256")
    .update(LANDING_SCRIPT)
    .digest("base64");

/**
 * Locked to what the page uses. Titles come from the published catalog, and
 * while they are escaped, the CSP makes an escaping slip harmless.
 */
const CSP = [
    "default-src 'none'",
    "img-src https://i.ytimg.com",
    "frame-src https://www.youtube-nocookie.com",
    "style-src 'unsafe-inline'",
    `script-src 'sha256-${SCRIPT_HASH}'`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
].join("; ");

/**
 * Hosting's CDN keeps each URL five minutes, so a link shared to a big group
 * is rendered once, not once per tap. Opens served from the CDN are not
 * logged: the log is a floor, Play Console's UTM report is the install count.
 */
const CACHE = "public, max-age=300, s-maxage=300";

export const createShareApp = (deps: ShareDeps) => {
    const app = express();
    app.disable("x-powered-by");

    const send = (res: Response, status: number, html: string) => {
        res.status(status)
            .set({
                "Content-Type": "text/html; charset=utf-8",
                "Content-Security-Policy": CSP,
                "Cache-Control": CACHE,
                "Referrer-Policy": "strict-origin-when-cross-origin",
                "X-Content-Type-Options": "nosniff",
            })
            .send(html);
    };

    app.get("*", async (req: Request, res: Response) => {
        const id = parseVideoPath(req.path);
        const surface = sanitizeSurface(req.query.s ?? req.query.utm_medium);

        if (!id) {
            deps.log({id: null, surface, found: false});
            send(res, 404, renderLanding({id: null, episode: null, surface}));
            return;
        }

        let episode = null;
        try {
            episode = (await deps.loadCatalog())?.get(id) ?? null;
        } catch {
            /* the page still works from the id alone */
        }
        deps.log({id, surface, found: episode !== null});
        send(res, 200, renderLanding({id, episode, surface}));
    });

    app.all("*", (_req, res) => {
        res.status(405).set("Allow", "GET, HEAD").end();
    });

    return app;
};
