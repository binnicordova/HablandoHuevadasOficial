import {
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react-native";
import type {ChatMessage} from "@/chat/domain/message";
import {VoiceNoteBubble} from "@/chat/presentation/VoiceNoteBubble";
import {COPY} from "@/constants/copy";

const HASH = "c".repeat(64);

const note = (audioUri?: string): ChatMessage => ({
    id: "1",
    speaker: "ricardo",
    name: "Ricardo",
    text: "Oe causa",
    createdAt: 0,
    audioUri,
});

const renderBubble = (message: ChatMessage, onShare = jest.fn()) =>
    render(
        <VoiceNoteBubble
            message={message}
            active={false}
            playing={false}
            progress={0}
            onToggle={jest.fn()}
            onReport={jest.fn()}
            onShare={onShare}
        />
    );

describe("VoiceNoteBubble sharing", () => {
    it("shares a note the server can publish", async () => {
        const onShare = jest.fn().mockResolvedValue(undefined);
        const message = note(`file:///docs/chat-audio/${HASH}.m4a`);
        await renderBubble(message, onShare);
        fireEvent.press(screen.getByLabelText(COPY.chat.shareA11y("Ricardo")));
        await waitFor(() => expect(onShare).toHaveBeenCalledWith(message));
    });

    it("offers no share for a note without a server copy", async () => {
        await renderBubble(note());
        expect(screen.queryByText(COPY.chat.share)).toBeNull();
    });

    it("lets screen readers share from the bubble itself", async () => {
        const onShare = jest.fn().mockResolvedValue(undefined);
        const message = note(`file:///docs/chat-audio/${HASH}.m4a`);
        await renderBubble(message, onShare);
        const bubble = screen.getByHintText(COPY.chat.report);
        expect(
            bubble.props.accessibilityActions.map((a: {name: string}) => a.name)
        ).toEqual(["activate", "transcript", "share", "longpress"]);
        fireEvent(bubble, "accessibilityAction", {
            nativeEvent: {actionName: "share"},
        });
        await waitFor(() => expect(onShare).toHaveBeenCalledWith(message));
    });
});
