import {Platform} from "react-native";

type ApplicationModule = typeof import("expo-application");

/**
 * expo-application is required lazily and guarded. It ships in the 0.0.6
 * binary (expo-notifications depends on it), but this code arrives over the
 * air: if a build ever lacks the native module, the feature switches itself
 * off instead of crashing the launch.
 */
const loadApplication = (): ApplicationModule | null => {
    try {
        return require("expo-application") as ApplicationModule;
    } catch {
        return null;
    }
};

/** Epoch ms of the install, or null where it cannot be known. */
export const readInstallTime = async (): Promise<number | null> => {
    if (Platform.OS !== "android") return null;
    const app = loadApplication();
    if (!app) return null;
    try {
        return (await app.getInstallationTimeAsync()).getTime();
    } catch {
        return null;
    }
};

/** The Play install referrer string, or null (no Play Store, not Android). */
export const readInstallReferrer = async (): Promise<string | null> => {
    if (Platform.OS !== "android") return null;
    const app = loadApplication();
    if (!app) return null;
    try {
        return await app.getInstallReferrerAsync();
    } catch {
        return null;
    }
};
