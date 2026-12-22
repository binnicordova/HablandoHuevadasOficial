import type {CatalogItem} from "@/models/video";
import {buildShareMessage, shareLink, storeUrl} from "@/utils/share";

jest.mock("expo-clipboard", () => ({setStringAsync: jest.fn()}));
jest.mock("expo-linking", () => ({
    createURL: (path: string) => `hablandohuevadasoficial.com://${path}`,
    canOpenURL: jest.fn(),
    openURL: jest.fn(),
}));

const item: CatalogItem = {
    id: "UOGCSLbFIkE",
    kind: "video",
    link: "https://www.youtube.com/watch?v=UOGCSLbFIkE",
    title: "EL KEKE MÁS SECO",
    view_count: 2_900_000,
    thumbnail: null,
};

describe("share", () => {
    it("sends one link: the episode page, tagged with the surface", () => {
        const message = buildShareMessage(item, "player");
        expect(message).toContain("EL KEKE MÁS SECO");
        expect(message).toContain(
            "https://hablandohuevadass.web.app/video/UOGCSLbFIkE?s=player"
        );
        // One link means one WhatsApp preview card, and it is ours.
        expect(message.match(/https:\/\//g)).toHaveLength(1);
    });

    it("tags the store link so installs can be attributed to the clip", () => {
        // The tag is carried in `referrer` on Android and in the query string
        // on iOS, so assert on the decoded content rather than the shape.
        const url = decodeURIComponent(storeUrl("shorts", item.id));
        expect(url).toContain("utm_source=app_share");
        expect(url).toContain("utm_medium=shorts");
        expect(url).toContain(`utm_content=${item.id}`);
    });

    it("links shorts and the chat gate through the same page", () => {
        expect(buildShareMessage({...item, kind: "short"}, "shorts")).toContain(
            "/video/UOGCSLbFIkE?s=shorts"
        );
        expect(shareLink(item.id, "chat_gate")).toBe(
            "https://hablandohuevadass.web.app/video/UOGCSLbFIkE?s=chat_gate"
        );
    });
});
