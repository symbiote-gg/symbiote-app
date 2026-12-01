import { MessageSquare } from "lucide-react";
import { useMemo } from "react";
import { useTranslations } from "use-intl";

import type { ReplayPlayerDetail, TimelineChat } from "@/api/replays";
import { useEmoticons } from "@/hooks/useEmoticons";
import { Card, CardHeader } from "@/ui";
import { chatPhrases, chatWords } from "@/utils/timeline/chat-summary";
import { Cloud } from "./cloud";
import { Panel } from "./panel";

import styles from "./styles.module.css";

interface ChatSummaryProps {
    chat: TimelineChat[];
    players: ReplayPlayerDetail[];
    allyTeam: number;
}

export function ChatSummary({ chat, players, allyTeam }: ChatSummaryProps) {
    const t = useTranslations("replay.chatSummary");
    const emoticons = useEmoticons();

    const words = useMemo(
        () => chatWords(chat, allyTeam, emoticons),
        [chat, allyTeam, emoticons],
    );
    const phrases = useMemo(
        () => chatPhrases(chat, allyTeam),
        [chat, allyTeam],
    );

    return (
        <Card className={styles.root}>
            <CardHeader
                icon={MessageSquare}
                size="sm"
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <div className={styles.body}>
                {words.length > 0 && (
                    <div className={styles.cloudArea}>
                        <Cloud words={words} />
                    </div>
                )}
                <Panel
                    chat={chat}
                    phrases={phrases}
                    players={players}
                    allyTeam={allyTeam}
                />
            </div>
        </Card>
    );
}
