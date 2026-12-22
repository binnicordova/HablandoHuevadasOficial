import {
    isFreshInstall,
    parseInstallReferrer,
    REFERRER_WINDOW_MS,
} from "@/shareLoop/domain/referrer";

const ID = "UOGCSLbFIkE";

describe("install referrer", () => {
    it("reads the episode the landing page put in the Play link", () => {
        expect(
            parseInstallReferrer(
                `utm_source=app_share&utm_medium=chat_gate&utm_content=${ID}`
            )
        ).toEqual({kind: "video", videoId: ID, medium: "chat_gate"});
    });

    it("accepts the referrer still URL-encoded or as a full URL", () => {
        expect(
            parseInstallReferrer(
                encodeURIComponent(
                    `utm_source=app_share&utm_medium=player&utm_content=${ID}`
                )
            )
        ).toMatchObject({videoId: ID});
        expect(
            parseInstallReferrer(
                `https://x.test/?utm_source=app_share&utm_content=${ID}`
            )
        ).toEqual({kind: "video", videoId: ID, medium: null});
    });

    it("sends installs from a shared voice note to the chat", () => {
        expect(
            parseInstallReferrer(
                "utm_source=app_share&utm_medium=voice_note&utm_content=chat"
            )
        ).toEqual({kind: "chat", medium: "voice_note"});
    });

    it("ignores organic installs, other campaigns and bad ids", () => {
        expect(parseInstallReferrer(null)).toBeNull();
        expect(
            parseInstallReferrer("utm_source=google-play&utm_medium=organic")
        ).toBeNull();
        expect(
            parseInstallReferrer(`utm_source=ads&utm_content=${ID}`)
        ).toBeNull();
        expect(
            parseInstallReferrer("utm_source=app_share&utm_content=../../x")
        ).toBeNull();
        expect(parseInstallReferrer("%E0%A4%A")).toBeNull();
    });

    it("only acts within a day of the install", () => {
        const now = Date.parse("2026-12-22T12:00:00Z");
        expect(isFreshInstall(now - 60_000, now)).toBe(true);
        expect(isFreshInstall(now - REFERRER_WINDOW_MS, now)).toBe(false);
        expect(isFreshInstall(now + 60_000, now)).toBe(false);
        expect(isFreshInstall(null, now)).toBe(false);
    });
});
