import {useAtom, useAtomValue, useStore} from "jotai";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {Platform} from "react-native";
import {chatMessagesAtom} from "@/chat/infrastructure/chatStore";
import type {CatalogItem} from "@/models/video";
import {track} from "@/services/analytics";
import {getLatestVideo} from "@/services/catalog";
import {
    getGateView,
    isGateEnforced,
    migrateGate,
    recordAnswered,
    unlockGate,
} from "@/shareLoop/domain/gate";
import {chatGateAtom} from "@/shareLoop/infrastructure/gateStore";
import {videosAtom} from "@/stores/store";
import {shareToWhatsApp, shareVideo} from "@/utils/share";

export type GateChannel = "whatsapp" | "share";

/** How long the "chat libre" line stays after unlocking. */
const UNLOCKED_NOTICE_MS = 5000;

/**
 * The gate as the chat screen sees it: what to show, the episode to share,
 * and the two verbs (count an answer, share to unlock).
 *
 * Unlocking trusts the share sheet. Android reports every share as done and
 * the WhatsApp hand-off cannot be confirmed at all, so there is nothing real
 * to verify against; checking harder (unlock when a friend opens the link)
 * would lock out people whose friends never tap. The server rate limit, not
 * this gate, is what bounds the cost of the chat.
 */
export const useShareGate = () => {
    const store = useStore();
    const [record, setRecord] = useAtom(chatGateAtom);
    // Re-read when the catalog refreshes, so the card follows new episodes.
    const videos = useAtomValue(videosAtom);
    // biome-ignore lint/correctness/useExhaustiveDependencies: re-read trigger
    const episode: CatalogItem | null = useMemo(
        () => getLatestVideo(),
        [videos]
    );
    const enforced = isGateEnforced({
        platform: Platform.OS,
        hasEpisode: episode !== null,
    });

    const [ready, setReady] = useState(false);
    const [justUnlocked, setJustUnlocked] = useState(false);
    const alive = useRef(true);

    useEffect(() => {
        alive.current = true;
        // Both atoms start at their defaults; deciding before they are read
        // would lock people who already chat, then unlock them a tick later.
        Promise.all([chatGateAtom.hydrated, chatMessagesAtom.hydrated]).then(
            () => {
                if (!alive.current) return;
                const before = store.get(chatGateAtom);
                if (!before.migrated) {
                    const hadConversation = store
                        .get(chatMessagesAtom)
                        .some((m) => m.speaker === "user");
                    const after = migrateGate(before, hadConversation);
                    setRecord(after);
                    if (after.unlockedVia === "legacy" && !before.unlocked) {
                        track({name: "chat_unlocked", via: "legacy"});
                    }
                }
                setReady(true);
            }
        );
        return () => {
            alive.current = false;
        };
    }, [store, setRecord]);

    useEffect(() => {
        if (!justUnlocked) return;
        const timer = setTimeout(
            () => setJustUnlocked(false),
            UNLOCKED_NOTICE_MS
        );
        return () => clearTimeout(timer);
    }, [justUnlocked]);

    // Until storage is read, behave as open: a flash of the gate is worse
    // than a flash of the composer nobody can type into that fast.
    const view = ready
        ? getGateView(record, enforced)
        : {phase: "open" as const};

    const onAnswered = useCallback(
        () => setRecord(recordAnswered),
        [setRecord]
    );

    /**
     * Any share out of the chat counts, the gate card's episode or a voice
     * note: both put a link to the app in front of someone new.
     */
    const markShared = useCallback(() => {
        if (store.get(chatGateAtom).unlocked) return;
        setRecord((prev) => unlockGate(prev, "share"));
        track({name: "chat_unlocked", via: "share"});
        if (alive.current) setJustUnlocked(true);
    }, [store, setRecord]);

    const share = useCallback(
        async (channel: GateChannel): Promise<boolean> => {
            if (!episode) return false;
            const shared =
                channel === "whatsapp"
                    ? await shareToWhatsApp(episode, "chat_gate")
                    : await shareVideo(episode, "chat_gate");
            track({name: "chat_gate_share", channel, shared});
            if (!shared) return false;
            track({
                name: "share",
                videoId: episode.id,
                channel,
                surface: "chat_gate",
            });
            markShared();
            return true;
        },
        [episode, markShared]
    );

    return {view, episode, justUnlocked, onAnswered, share, markShared};
};
