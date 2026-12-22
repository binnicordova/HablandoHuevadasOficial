import {getStorage} from "firebase-admin/storage";
import {logger} from "firebase-functions";
import {onRequest} from "firebase-functions/v2/https";
import {parseSharedNote, sharedNotePaths} from "../voice/domain/notes";
import {cachedCatalog} from "./domain/catalog";
import {createShareApp} from "./http/app";

/** Written weekly by `publishCatalog`; the app downloads the same file. */
const CATALOG_OBJECT = "public/data.json";
const CATALOG_TTL_MS = 10 * 60_000;

let app: ReturnType<typeof createShareApp> | null = null;

const getApp = () => {
    if (app) return app;
    const bucket = getStorage().bucket();
    const file = bucket.file(CATALOG_OBJECT);
    app = createShareApp({
        loadNote: async (hash) => {
            const record = bucket.file(sharedNotePaths(hash).record);
            const [exists] = await record.exists();
            if (!exists) return null;
            const [contents] = await record.download();
            return parseSharedNote(contents);
        },
        // public/ is world-readable (storage.rules); this endpoint serves
        // byte ranges, which iPhones need to play audio at all.
        noteAudioUrl: (hash) =>
            `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(sharedNotePaths(hash).audio)}?alt=media`,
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
 * for an episode, /nota/<hash> for a voice note (Hosting rewrites both here,
 * see firebase.json). It plays the episode,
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
