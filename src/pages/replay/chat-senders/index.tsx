import classNames from "classnames";
import { UsersRound } from "lucide-react";
import {
    type SyntheticEvent,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useTranslations } from "use-intl";

import type { ReplayPlayerDetail, TimelineChat } from "@/api/replays";
import { SidePortrait } from "@/components";
import { useEmoticons } from "@/hooks/useEmoticons";
import { useTimelineText } from "@/hooks/useTimelineText";
import { Card, CardHeader, Meter, Typography, sideClass } from "@/ui";
import type { ChatBurst } from "@/utils/timeline/chat";
import { chatSenders } from "@/utils/timeline/chat-summary";
import { ChatPopover } from "../timeline/chat-lane/chat-popover";

import styles from "./styles.module.css";

const CLOSE_DELAY_MS = 200;

interface ChatSendersProps {
    chat: TimelineChat[];
    players: ReplayPlayerDetail[];
    allyTeam: number;
    ownerSlot: number;
}

export function ChatSenders({
    chat,
    players,
    allyTeam,
    ownerSlot,
}: ChatSendersProps) {
    const t = useTranslations("replay.chatSenders");
    const text = useTimelineText(players);
    const emoticons = useEmoticons();
    const closeTimer = useRef<number | undefined>(undefined);
    const [openSlot, setOpenSlot] = useState<number | null>(null);
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

    const senders = useMemo(
        () => chatSenders(chat, players, allyTeam),
        [chat, players, allyTeam],
    );

    const messagesBySlot = useMemo(() => {
        const bySlot = new Map<number, TimelineChat[]>();
        for (const message of chat) {
            const messages = bySlot.get(message.sender);
            if (messages) messages.push(message);
            else bySlot.set(message.sender, [message]);
        }

        return bySlot;
    }, [chat]);

    const roster = useMemo(
        () => ({ players, allyTeam, highlightSlot: ownerSlot }),
        [players, allyTeam, ownerSlot],
    );

    const max = senders[0]?.count ?? 0;

    const openPlayer = players.find((player) => player.slot === openSlot);
    const openMessages = openSlot === null ? [] : messagesBySlot.get(openSlot);

    const openBurst: ChatBurst | null =
        openPlayer && openMessages?.length
            ? {
                  id: `player-${openPlayer.slot}`,
                  time: Math.max(openMessages[0].time, 0),
                  side: openPlayer.team === allyTeam ? "ally" : "enemy",
                  messages: openMessages,
              }
            : null;

    const cancelClose = () => window.clearTimeout(closeTimer.current);

    useEffect(() => cancelClose, []);

    useEffect(() => {
        if (openSlot === null) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpenSlot(null);
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [openSlot]);

    const scheduleClose = () => {
        cancelClose();
        closeTimer.current = window.setTimeout(
            () => setOpenSlot(null),
            CLOSE_DELAY_MS,
        );
    };

    const onHeroOpen = (e: SyntheticEvent<HTMLButtonElement>) => {
        cancelClose();
        setOpenSlot(Number(e.currentTarget.dataset.slot));
    };

    return (
        <Card className={styles.root}>
            <CardHeader
                icon={UsersRound}
                size="sm"
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <ol className={styles.list}>
                {senders.map(({ player, count }) => {
                    const side = player.team === allyTeam ? "ally" : "enemy";
                    const silent = count === 0;

                    const hero = (
                        <>
                            <SidePortrait
                                player={player}
                                side={side}
                                owner={player.slot === ownerSlot}
                                size="sm"
                            />
                            <span className={styles.name}>
                                <Typography
                                    as="span"
                                    size="sm"
                                    weight="semibold"
                                    truncate
                                >
                                    {player.name}
                                </Typography>
                                <Typography
                                    as="span"
                                    size="sm"
                                    variant="tertiary"
                                    truncate
                                >
                                    {player.heroName}
                                </Typography>
                            </span>
                        </>
                    );

                    return (
                        <li
                            key={player.slot}
                            className={classNames(styles.row, {
                                [styles.silent]: silent,
                            })}
                        >
                            {silent ? (
                                <span className={styles.hero}>{hero}</span>
                            ) : (
                                <button
                                    ref={
                                        player.slot === openSlot
                                            ? setAnchor
                                            : undefined
                                    }
                                    type="button"
                                    data-slot={player.slot}
                                    aria-expanded={player.slot === openSlot}
                                    className={classNames(
                                        styles.hero,
                                        styles.trigger,
                                    )}
                                    onPointerEnter={onHeroOpen}
                                    onPointerLeave={scheduleClose}
                                    onFocus={onHeroOpen}
                                    onBlur={scheduleClose}
                                >
                                    {hero}
                                </button>
                            )}
                            <span className={sideClass(side)}>
                                <Meter
                                    value={max === 0 ? 0 : count / max}
                                    color="side"
                                    size="md"
                                    className={styles.meter}
                                />
                            </span>
                            <Typography
                                as="span"
                                size="sm"
                                weight="semibold"
                                mono
                                variant={silent ? "tertiary" : undefined}
                                className={styles.count}
                            >
                                {silent ? (
                                    <>
                                        <span aria-hidden>-</span>
                                        <span className="sr-only">
                                            {t("silent")}
                                        </span>
                                    </>
                                ) : (
                                    count
                                )}
                            </Typography>
                        </li>
                    );
                })}
            </ol>
            {openBurst && openPlayer && (
                <ChatPopover
                    burst={openBurst}
                    label={openPlayer.name}
                    emoticons={emoticons}
                    roster={roster}
                    text={text}
                    anchor={anchor}
                    placement="left"
                    onPointerEnter={cancelClose}
                    onPointerLeave={scheduleClose}
                />
            )}
        </Card>
    );
}
