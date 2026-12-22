import {Image} from "expo-image";
import {useEffect, useState} from "react";
import {StyleSheet, View} from "react-native";
import {Button} from "@/components/Button/Button";
import {Icon} from "@/components/Icon/Icon";
import {Text} from "@/components/Text/Text";
import {COPY} from "@/constants/copy";
import {SHARE_SITE_URL} from "@/constants/env";
import {RADII, SPACE} from "@/constants/theme";
import type {CatalogItem} from "@/models/video";
import {track} from "@/services/analytics";
import type {GateChannel} from "@/shareLoop/application/useShareGate";
import {useTheme} from "@/theme/colors";
import {displayTitle} from "@/utils/format";
import {thumbnailUrl} from "@/utils/youtube";

type Props = {
    episode: CatalogItem;
    onShare: (channel: GateChannel) => Promise<boolean>;
};

const SITE_HOST = SHARE_SITE_URL.replace(/^https?:\/\//, "");

/**
 * Sits where the composer was, not in a modal: the conversation stays visible
 * and every voice note in it still plays. It shows exactly what will be sent
 * (the episode and where the link goes) before anyone opens the share sheet.
 */
export const ChatGateCard = ({episode, onShare}: Props) => {
    const colors = useTheme();
    const [busy, setBusy] = useState<GateChannel | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        track({name: "chat_gate_shown"});
    }, []);

    const run = async (channel: GateChannel) => {
        if (busy) return;
        setBusy(channel);
        setFailed(false);
        try {
            const shared = await onShare(channel);
            setFailed(!shared);
        } finally {
            setBusy(null);
        }
    };

    return (
        <View
            style={[
                styles.card,
                {backgroundColor: colors.surface, borderColor: colors.border},
            ]}
            accessibilityLabel={COPY.chatGate.a11yCard}
        >
            <View style={styles.header}>
                <View
                    style={[
                        styles.iconWrap,
                        {backgroundColor: colors.surfaceAlt},
                    ]}
                >
                    <Icon
                        name="lock-open-variant-outline"
                        size={20}
                        color={colors.accent}
                    />
                </View>
                <Text variant="heading" style={styles.flex}>
                    {COPY.chatGate.title}
                </Text>
            </View>

            <Text variant="body" tone="muted">
                {COPY.chatGate.body}
            </Text>

            <View
                style={[
                    styles.preview,
                    {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                    },
                ]}
            >
                <Image
                    source={{uri: thumbnailUrl(episode.id, "mq")}}
                    style={styles.thumb}
                    contentFit="cover"
                    accessibilityIgnoresInvertColors
                />
                <View style={styles.flex}>
                    <Text variant="label" numberOfLines={2}>
                        {displayTitle(episode)}
                    </Text>
                    <Text variant="micro" tone="faint" numberOfLines={1}>
                        {SITE_HOST}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                        {COPY.chatGate.previewHint}
                    </Text>
                </View>
            </View>

            <Button
                title={COPY.chatGate.whatsapp}
                icon="whatsapp"
                size="lg"
                fullWidth
                loading={busy === "whatsapp"}
                disabled={busy !== null}
                onPress={() => run("whatsapp")}
            />
            <Button
                title={COPY.chatGate.other}
                icon="share-variant"
                variant="ghost"
                fullWidth
                loading={busy === "share"}
                disabled={busy !== null}
                onPress={() => run("share")}
            />

            {failed ? (
                <Text
                    variant="caption"
                    tone="warning"
                    style={styles.center}
                    accessibilityLiveRegion="polite"
                >
                    {COPY.chatGate.shareFailed}
                </Text>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        marginHorizontal: SPACE.md,
        marginTop: SPACE.sm,
        padding: SPACE.md,
        borderRadius: RADII.lg,
        borderWidth: 1,
        gap: SPACE.sm,
    },
    header: {flexDirection: "row", alignItems: "center", gap: SPACE.sm},
    iconWrap: {
        width: 36,
        height: 36,
        borderRadius: RADII.sm,
        alignItems: "center",
        justifyContent: "center",
    },
    flex: {flex: 1},
    preview: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACE.sm,
        padding: SPACE.xs,
        borderRadius: RADII.md,
        borderWidth: 1,
    },
    thumb: {width: 96, height: 54, borderRadius: RADII.sm},
    center: {textAlign: "center"},
});
