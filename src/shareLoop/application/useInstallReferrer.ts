import AsyncStorage from "@react-native-async-storage/async-storage";
import {router} from "expo-router";
import {useEffect} from "react";
import {Platform} from "react-native";
import {PATHS} from "@/constants/routes";
import {STORAGE_ID} from "@/constants/storage";
import {track} from "@/services/analytics";
import {getItemById} from "@/services/catalog";
import {
    isFreshInstall,
    parseInstallReferrer,
} from "@/shareLoop/domain/referrer";
import {
    readInstallReferrer,
    readInstallTime,
} from "@/shareLoop/infrastructure/installReferrer";

let ranThisLaunch = false;

/**
 * Deferred deep link, without a third party: someone who installs from a
 * shared episode's page lands on that episode, and from a shared voice note
 * in the chat, not on a generic home.
 *
 * The landing page puts the episode in Play's `referrer`; Play hands it back
 * on the first launch. Runs once per install, only within a day of it, and
 * only on Android (iOS has no install referrer).
 */
export const useInstallReferrer = () => {
    useEffect(() => {
        if (ranThisLaunch || Platform.OS !== "android") return;
        ranThisLaunch = true;

        (async () => {
            // Unreadable storage counts as "done": never risk a hijacked launch.
            const done = await AsyncStorage.getItem(
                STORAGE_ID.installReferrer
            ).catch(() => "unreadable");
            if (done) return;
            // Marked before acting, so a crash below cannot make it repeat.
            await AsyncStorage.setItem(STORAGE_ID.installReferrer, "1").catch(
                () => {}
            );

            if (!isFreshInstall(await readInstallTime(), Date.now())) return;
            const referred = parseInstallReferrer(await readInstallReferrer());
            if (referred?.kind === "chat") {
                track({
                    name: "install_referrer",
                    videoId: null,
                    medium: referred.medium,
                    opened: true,
                });
                router.navigate(PATHS.CHAT);
                return;
            }
            const item = referred ? getItemById(referred.videoId) : undefined;
            track({
                name: "install_referrer",
                videoId: referred?.videoId ?? null,
                medium: referred?.medium ?? null,
                opened: item !== undefined,
            });
            // Not in this build's catalog: Inicio's default (the latest
            // episode) is a better landing than an empty stage.
            if (!item) return;
            router.navigate(
                item.kind === "short"
                    ? PATHS.SHORT(item.id)
                    : PATHS.VIDEO(item.id)
            );
        })();
    }, []);
};
