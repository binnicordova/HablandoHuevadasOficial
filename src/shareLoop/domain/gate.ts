/**
 * The chat's share gate: a few answered messages free, then one share (the
 * latest episode from the card, or any voice note) unlocks the chat for good.
 *
 * Value first. The hook is hearing Jorge and Ricardo answer *you*; asking for
 * a favour before that lands is the share modal the product audit removed.
 */
export const FREE_MESSAGES = 3;

export type GateRecord = {
    /** Messages that got a voice reply, counted while the gate was closed. */
    answered: number;
    unlocked: boolean;
    unlockedVia?: "share" | "legacy";
    /** The one-time check for people who chatted before the gate existed. */
    migrated: boolean;
};

export const INITIAL_GATE: GateRecord = {
    answered: 0,
    unlocked: false,
    migrated: false,
};

export type GateView =
    | {phase: "open"}
    | {phase: "free"; left: number}
    | {phase: "locked"};

/**
 * Android only, and only with an episode to share.
 *
 * iOS: App Store guideline 3.2.2(vi) forbids gating features behind "other
 * similar actions" such as this one, and there is no iOS release yet anyway.
 * No episode (empty catalog): there is nothing to share, so it fails open.
 */
export const isGateEnforced = ({
    platform,
    hasEpisode,
}: {
    platform: string;
    hasEpisode: boolean;
}): boolean => platform === "android" && hasEpisode;

export const getGateView = (
    record: GateRecord,
    enforced: boolean
): GateView => {
    if (!enforced || record.unlocked) return {phase: "open"};
    const left = Math.max(0, FREE_MESSAGES - record.answered);
    return left > 0 ? {phase: "free", left} : {phase: "locked"};
};

export const recordAnswered = (record: GateRecord): GateRecord =>
    record.unlocked ? record : {...record, answered: record.answered + 1};

export const unlockGate = (
    record: GateRecord,
    via: NonNullable<GateRecord["unlockedVia"]>
): GateRecord =>
    record.unlocked ? record : {...record, unlocked: true, unlockedVia: via};

/**
 * Runs once. Anyone who already has a conversation keeps the chat open:
 * taking away something people already use is how an update earns 1-star
 * reviews.
 */
export const migrateGate = (
    record: GateRecord,
    hadConversation: boolean
): GateRecord => {
    if (record.migrated) return record;
    const next = {...record, migrated: true};
    return hadConversation ? unlockGate(next, "legacy") : next;
};
