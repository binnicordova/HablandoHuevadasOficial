import {STORAGE_ID} from "@/constants/storage";
import {type GateRecord, INITIAL_GATE} from "@/shareLoop/domain/gate";
import {persistedAtom} from "@/stores/persist";

/** Separate from the chat itself: clearing the chat must not re-lock it. */
export const chatGateAtom = persistedAtom<GateRecord>(
    STORAGE_ID.chatGate,
    INITIAL_GATE
);
