import {getStorage} from "firebase-admin/storage";
import {logger} from "firebase-functions";
import {onRequest} from "firebase-functions/v2/https";
import {cachedCatalog} from "./domain/catalog";
import {createShareApp} from "./http/app";

/** Written weekly by `publishCatalog`; the app downloads the same file. */
const CATALOG_OBJECT = "public/data.json";
const CATALOG_TTL_MS = 10 * 60_000;

let app: ReturnType<typeof createShareApp> | null = null;

const getApp = () => {
    if (app) return app;
    const file = getStorage().bucket().file(CATALOG_OBJECT);
    app = createShareApp({
        loadCatalog: cachedCatalog(async () => {
            const [contents] = await file.download();
            return contents;
        }, CATALOG_TTL_MS),
        log: (entry) => logger.info("share_open", entry),
    });
    return app;
};

/**
 * The page every shared link opens: https://hablandohuevadass.web.app/video/<id>
 * (Hosting rewrites /video/** here, see firebase.json). It plays the episode,
 * gives WhatsApp a per-episode preview, and hands off to the app or to Play
 * with the episode in the install referrer.
 */
export const shareLink = onRequest(
    {
        region: "us-east1",
        memory: "256MiB",
        maxInstances: 10,
        timeoutSeconds: 30,
        invoker: "public",
    },
    (req, res) => getApp()(req, res)
);
