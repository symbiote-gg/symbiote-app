import { Clock, MessageSquare, Repeat, UserRound } from "lucide-react";
import { useTranslations } from "use-intl";

import type { ReplayPlayerDetail, TimelineChat } from "@/api/replays";
import { StatTile } from "@/ui";
import { formatDuration } from "@/utils/dates";
import {
    type ChatPhrase,
    busiestBurst,
    chatTotals,
    mostTalkative,
    sharedPhrases,
} from "@/utils/timeline/chat-summary";

import styles from "./styles.module.css";

interface PanelProps {
    chat: TimelineChat[];
    phrases: ChatPhrase[];
    players: ReplayPlayerDetail[];
    allyTeam: number;
}

export function Panel({ chat, phrases, players, allyTeam }: PanelProps) {
    const t = useTranslations("replay.chatSummary");
    const tChat = useTranslations("replay.timeline.chat");

    const totals = chatTotals(chat, allyTeam);
    const talkative = mostTalkative(chat, players, allyTeam);
    const busiest = busiestBurst(chat, allyTeam);
    const shared = sharedPhrases(phrases);

    return (
        <div className={styles.panel}>
            <StatTile
                variant="panel"
                icon={MessageSquare}
                label={t("ally")}
                accent="tone"
                className={styles.allyTone}
                value={totals.ally}
                detail={t("messages", { count: totals.ally })}
            />

            <StatTile
                variant="panel"
                icon={MessageSquare}
                label={t("enemy")}
                accent="tone"
                className={styles.enemyTone}
                value={totals.enemy}
                detail={t("messages", { count: totals.enemy })}
            />

            {talkative && (
                <StatTile
                    variant="panel"
                    icon={UserRound}
                    label={t("mostTalkative")}
                    value={talkative.player.name}
                    detail={t("talkative", {
                        hero: talkative.player.heroName,
                        count: talkative.count,
                    })}
                />
            )}

            {busiest && (
                <StatTile
                    variant="panel"
                    icon={Clock}
                    label={t("busiest")}
                    value={
                        busiest.messages[0].time < 0
                            ? tChat("beforeGates")
                            : formatDuration(busiest.time)
                    }
                    detail={t("burst", {
                        count: busiest.messages.length,
                        side: busiest.side,
                    })}
                />
            )}

            {shared.length > 0 && (
                <StatTile
                    variant="panel"
                    icon={Repeat}
                    label={t("bothSaid")}
                    className={styles.wide}
                    value={shared.map((phrase) => phrase.label).join(", ")}
                />
            )}
        </div>
    );
}
