import classNames from "classnames";
import type { PointerEvent } from "react";
import { useTranslations } from "use-intl";

import { TeamPortrait } from "@/components";
import type { TimelineText } from "@/hooks/useTimelineText";
import { Popover, type PopoverPlacement, Typography, sideClass } from "@/ui";
import { type ChatBurst, chatRuns } from "@/utils/timeline/chat";
import type { Emoticons } from "@/utils/timeline/emoticons";
import { type Roster, playerOf } from "@/utils/timeline/roster";
import { HeaderText } from "../popover/header/header-text";
import { ChatText } from "./chat-text";

import styles from "./styles.module.css";

interface ChatPopoverProps {
    burst: ChatBurst;
    label: string;
    emoticons: Emoticons | null;
    roster: Roster;
    text: TimelineText;
    anchor: HTMLElement | null;
    /** Defaults to away from the axis: above for allies, below for enemies. */
    placement?: PopoverPlacement;
    onPointerEnter: () => void;
    onPointerLeave: (e: PointerEvent<HTMLElement>) => void;
}

export function ChatPopover({
    burst,
    label,
    emoticons,
    roster,
    text,
    anchor,
    placement,
    onPointerEnter,
    onPointerLeave,
}: ChatPopoverProps) {
    const t = useTranslations("replay.timeline");

    const sentAt = (time: number) =>
        time < 0 ? t("chat.beforeGates") : text.at(time);

    return (
        <Popover
            anchor={anchor}
            placement={placement ?? (burst.side === "ally" ? "top" : "bottom")}
            role="dialog"
            aria-label={label}
            className={styles.popover}
            onPointerEnter={onPointerEnter}
            onPointerLeave={onPointerLeave}
        >
            <div className={classNames(styles.head, sideClass(burst.side))}>
                <HeaderText
                    title={t("chat.title")}
                    tag={t("team", { side: burst.side })}
                />
            </div>
            <ul className={classNames(styles.runs, sideClass(burst.side))}>
                {chatRuns(burst.messages).map((run, index) => {
                    const sender = playerOf(roster, run.sender);
                    return (
                        <li key={index} className={styles.run}>
                            <TeamPortrait
                                slot={run.sender}
                                size="xs"
                                roster={roster}
                            />
                            <div className={styles.runBody}>
                                <div className={styles.runHead}>
                                    <Typography
                                        size="sm"
                                        weight="semibold"
                                        truncate
                                    >
                                        {sender?.name ?? "?"}
                                    </Typography>
                                    <Typography
                                        size="sm"
                                        variant="tertiary"
                                        noWrap
                                    >
                                        {sender?.heroName ?? "?"}
                                    </Typography>
                                </div>
                                {run.messages.map((message, messageIndex) => (
                                    <div
                                        key={messageIndex}
                                        className={styles.message}
                                    >
                                        <Typography
                                            size="sm"
                                            className={styles.bubble}
                                        >
                                            <ChatText
                                                text={message.text}
                                                emoticons={emoticons}
                                            />
                                        </Typography>
                                        <Typography
                                            size="xs"
                                            variant="tertiary"
                                            mono
                                            noWrap
                                            className={styles.time}
                                        >
                                            {sentAt(message.time)}
                                        </Typography>
                                    </div>
                                ))}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </Popover>
    );
}
