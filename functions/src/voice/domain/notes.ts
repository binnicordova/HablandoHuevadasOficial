/**
 * Voice notes that can be shared outside the app.
 *
 * When /v1/speak voices a line it records who said what next to the audio
 * (`audio/<hash>.json`). Sharing copies both under `public/notes/`, which
 * the storage rules already make world-readable. The share page only ever
 * shows that recorded text: never text taken from a link or from the app,
 * or anyone could publish "Jorge said X" pages on this domain.
 */
export const NOTE_HASH = /^[0-9a-f]{64}$/;

export type NoteRecord = {
    /** Voice folder id, e.g. "ricardo-sample". */
    voice: string;
    /** Display name at the time it was spoken, e.g. "Ricardo". */
    name: string;
    text: string;
};

export type SharedNote = NoteRecord & {sharedAt: string};

/** `audio/<hash>.m4a` -> `audio/<hash>.json`. */
export const noteRecordPath = (audioPath: string): string =>
    audioPath.replace(/\.m4a$/, ".json");

export const sharedNotePaths = (hash: string) => ({
    audio: `public/notes/${hash}.m4a`,
    record: `public/notes/${hash}.json`,
});

const isString = (value: unknown): value is string =>
    typeof value === "string" && value.trim().length > 0;

export const parseNoteRecord = (
    contents: Buffer | string | null
): NoteRecord | null => {
    if (!contents) return null;
    try {
        const raw = JSON.parse(contents.toString()) as Record<string, unknown>;
        if (!isString(raw.voice) || !isString(raw.name) || !isString(raw.text))
            return null;
        return {voice: raw.voice, name: raw.name, text: raw.text};
    } catch {
        return null;
    }
};

export const parseSharedNote = (
    contents: Buffer | string | null
): SharedNote | null => {
    const record = parseNoteRecord(contents);
    if (!record || !contents) return null;
    try {
        const {sharedAt} = JSON.parse(contents.toString()) as {
            sharedAt?: unknown;
        };
        return {...record, sharedAt: isString(sharedAt) ? sharedAt : ""};
    } catch {
        return null;
    }
};
