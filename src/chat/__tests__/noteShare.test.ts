import {type ChatMessage, noteFileOf} from "@/chat/domain/message";
import {COPY} from "@/constants/copy";
import {voiceNoteLink} from "@/utils/share";

jest.mock("expo-clipboard", () => ({setStringAsync: jest.fn()}));

const HASH = "a".repeat(64);

const note = (extra: Partial<ChatMessage>): ChatMessage => ({
    id: "1",
    speaker: "ricardo",
    name: "Ricardo",
    text: "Oe causa",
    createdAt: 0,
    ...extra,
});

describe("sharing a voice note", () => {
    it("finds the server's name for the note from its local copy", () => {
        expect(
            noteFileOf(note({audioUri: `file:///docs/chat-audio/${HASH}.m4a`}))
        ).toBe(`${HASH}.m4a`);
    });

    it("has nothing to share without a server-named audio file", () => {
        expect(noteFileOf(note({}))).toBeNull();
        expect(
            noteFileOf(note({audioUri: "file:///docs/chat-audio/123.m4a"}))
        ).toBeNull();
        expect(
            noteFileOf(
                note({speaker: "user", audioUri: `file:///x/${HASH}.m4a`})
            )
        ).toBeNull();
    });

    it("links to the note's page and says the voice is AI", () => {
        const link = voiceNoteLink(HASH);
        expect(link).toBe(
            `https://hablandohuevadass.web.app/nota/${HASH}?s=voice_note`
        );
        const message = COPY.share.voiceNote("Ricardo", link);
        expect(message).toContain("(voz IA)");
        expect(message).toContain(link);
    });
});
