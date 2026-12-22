import {Redirect, useLocalSearchParams} from "expo-router";
import {PATHS} from "@/constants/routes";
import {getItemById} from "@/services/catalog";

/**
 * `/video/:id` used to be its own pushed screen. The watch experience now
 * lives on Inicio (see `(tabs)/index.tsx`) so the player is never a second,
 * independent instance. This route stays only as a landing pad: the Android
 * intent filter and any old link still point at this exact path shape, and a
 * dead link is worse than a redirect.
 */
export default function VideoRedirect() {
    const {id} = useLocalSearchParams<{id: string}>();
    if (!id) return <Redirect href={PATHS.HOME} />;
    // Shared shorts arrive here too (the landing page hands every share to
    // /video/<id>); Inicio's player never loads a short, the Shorts feed does.
    const isShort = getItemById(id)?.kind === "short";
    return <Redirect href={isShort ? PATHS.SHORT(id) : PATHS.VIDEO(id)} />;
}
