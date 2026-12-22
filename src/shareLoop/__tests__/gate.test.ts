import {
    FREE_MESSAGES,
    type GateRecord,
    getGateView,
    INITIAL_GATE,
    isGateEnforced,
    migrateGate,
    recordAnswered,
    unlockGate,
} from "@/shareLoop/domain/gate";

const answeredTimes = (n: number): GateRecord => {
    let record = {...INITIAL_GATE, migrated: true};
    for (let i = 0; i < n; i += 1) record = recordAnswered(record);
    return record;
};

describe("share gate", () => {
    it("lets the first messages through, counting down", () => {
        expect(getGateView(answeredTimes(0), true)).toEqual({
            phase: "free",
            left: FREE_MESSAGES,
        });
        expect(getGateView(answeredTimes(1), true)).toEqual({
            phase: "free",
            left: FREE_MESSAGES - 1,
        });
    });

    it("closes once the free messages were answered", () => {
        expect(getGateView(answeredTimes(FREE_MESSAGES), true)).toEqual({
            phase: "locked",
        });
        expect(getGateView(answeredTimes(FREE_MESSAGES + 4), true)).toEqual({
            phase: "locked",
        });
    });

    it("stays open for good after a share", () => {
        const unlocked = unlockGate(answeredTimes(FREE_MESSAGES), "share");
        expect(getGateView(unlocked, true)).toEqual({phase: "open"});
        expect(recordAnswered(unlocked)).toBe(unlocked);
        expect(unlockGate(unlocked, "legacy").unlockedVia).toBe("share");
    });

    it("never closes where it is not enforced", () => {
        expect(getGateView(answeredTimes(10), false)).toEqual({phase: "open"});
    });

    it("is enforced on Android with an episode to share, nowhere else", () => {
        expect(isGateEnforced({platform: "android", hasEpisode: true})).toBe(
            true
        );
        expect(isGateEnforced({platform: "ios", hasEpisode: true})).toBe(false);
        expect(isGateEnforced({platform: "web", hasEpisode: true})).toBe(false);
        expect(isGateEnforced({platform: "android", hasEpisode: false})).toBe(
            false
        );
    });

    it("keeps the chat open for people who already had a conversation", () => {
        const legacy = migrateGate(INITIAL_GATE, true);
        expect(legacy).toMatchObject({
            migrated: true,
            unlocked: true,
            unlockedVia: "legacy",
        });

        const fresh = migrateGate(INITIAL_GATE, false);
        expect(fresh).toMatchObject({migrated: true, unlocked: false});
        // Runs once: a later conversation does not unlock anything.
        expect(migrateGate(fresh, true)).toBe(fresh);
    });
});
