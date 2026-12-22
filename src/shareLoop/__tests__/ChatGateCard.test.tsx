import {
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react-native";
import {COPY} from "@/constants/copy";
import type {CatalogItem} from "@/models/video";
import {getBufferedEvents} from "@/services/analytics";
import {ChatGateCard} from "@/shareLoop/presentation/ChatGateCard";

const episode: CatalogItem = {
    id: "UOGCSLbFIkE",
    kind: "video",
    link: "https://www.youtube.com/watch?v=UOGCSLbFIkE",
    title: "EL KEKE MÁS SECO",
    title_clean: "El keke más seco",
    view_count: 2_900_000,
    thumbnail: null,
};

describe("ChatGateCard", () => {
    it("shows what will be shared before asking", async () => {
        await render(<ChatGateCard episode={episode} onShare={jest.fn()} />);
        expect(screen.getByText(COPY.chatGate.title)).toBeTruthy();
        expect(screen.getByText("El keke más seco")).toBeTruthy();
        expect(screen.getByText("hablandohuevadass.web.app")).toBeTruthy();
        expect(
            getBufferedEvents().some((e) => e.name === "chat_gate_shown")
        ).toBe(true);
    });

    it("shares to WhatsApp or the sheet", async () => {
        const onShare = jest.fn().mockResolvedValue(true);
        await render(<ChatGateCard episode={episode} onShare={onShare} />);
        fireEvent.press(screen.getByText(COPY.chatGate.whatsapp));
        await waitFor(() => expect(onShare).toHaveBeenCalledWith("whatsapp"));
        fireEvent.press(screen.getByText(COPY.chatGate.other));
        await waitFor(() => expect(onShare).toHaveBeenCalledWith("share"));
    });

    it("says so when the share sheet did not open", async () => {
        const onShare = jest.fn().mockResolvedValue(false);
        await render(<ChatGateCard episode={episode} onShare={onShare} />);
        fireEvent.press(screen.getByText(COPY.chatGate.whatsapp));
        expect(await screen.findByText(COPY.chatGate.shareFailed)).toBeTruthy();
    });
});
