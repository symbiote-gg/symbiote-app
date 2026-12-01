import classNames from "classnames";
import { MessageSquare } from "lucide-react";
import {
    type FocusEvent,
    type MouseEvent,
    type PointerEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    useEffect,
    useRef,
    useState,
} from "react";
import { useTranslations } from "use-intl";

import { useEmoticons } from "@/hooks/useEmoticons";
import type { TimelineText } from "@/hooks/useTimelineText";
import { sideClass } from "@/ui";
import type { ChatBurst } from "@/utils/timeline/chat";
import { AXIS_GAP, CAMP_Y } from "@/utils/timeline/constants";
import { position } from "@/utils/timeline/layout";
import type { Roster } from "@/utils/timeline/roster";
import type { Side } from "@/utils/timeline/types";
import { type Bookend, Bookends } from "../track/parts/bookends";
import { ChatPopover } from "./chat-popover";

import styles from "./styles.module.css";

const CLOSE_DELAY_MS = 200;

interface ChatLaneProps {
    bursts: ChatBurst[];
    duration: number;
    roster: Roster;
    text: TimelineText;
    winner: Side;
}

export function ChatLane({
    bursts,
    duration,
    roster,
    text,
    winner,
}: ChatLaneProps) {
    const t = useTranslations("replay.timeline.chat");
    // Loads with the lane, so the lookup is ready by the first hover.
    const emoticons = useEmoticons();
    const closeTimer = useRef<number | undefined>(undefined);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [activeId, setActiveId] = useState<string | null>(null);
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const [bookend, setBookend] = useState<Bookend | null>(null);

    const selected = bursts.find((burst) => burst.id === selectedId);
    const active = bursts.some((burst) => burst.id === activeId)
        ? activeId
        : bursts[0]?.id;

    const mine = (burst: ChatBurst) =>
        roster.highlightSlot !== null &&
        burst.messages.some(
            (message) => message.sender === roster.highlightSlot,
        );
    const dimmed = (burst: ChatBurst) =>
        roster.highlightSlot !== null && !mine(burst);

    const burstLabel = (burst: ChatBurst) =>
        t("burstLabel", {
            time:
                burst.messages[0].time < 0
                    ? t("beforeGates")
                    : text.at(burst.time),
            count: burst.messages.length,
        });

    const cancelClose = () => window.clearTimeout(closeTimer.current);

    useEffect(() => cancelClose, []);

    useEffect(() => {
        if (!selectedId) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setSelectedId(null);
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [selectedId]);

    const scheduleClose = () => {
        cancelClose();
        closeTimer.current = window.setTimeout(() => {
            setSelectedId(null);
            setBookend(null);
        }, CLOSE_DELAY_MS);
    };

    const onBurstEnter = (e: PointerEvent<HTMLButtonElement>) => {
        cancelClose();
        setBookend(null);
        setSelectedId(e.currentTarget.dataset.id ?? null);
    };

    const onBookendEnter = (e: PointerEvent<HTMLButtonElement>) => {
        cancelClose();
        setSelectedId(null);
        setBookend(e.currentTarget.dataset.bookend as Bookend);
    };

    const onBurstClick = (e: MouseEvent<HTMLButtonElement>) => {
        cancelClose();
        const id = e.currentTarget.dataset.id ?? null;
        const toggles = e.detail === 0;
        setSelectedId(toggles && id === selectedId ? null : id);
    };

    const onBurstFocus = (e: FocusEvent<HTMLButtonElement>) =>
        setActiveId(e.currentTarget.dataset.id ?? null);

    const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
        const index = bursts.findIndex((burst) => burst.id === active);
        if (index < 0) return;

        const next = {
            ArrowRight: Math.min(index + 1, bursts.length - 1),
            ArrowLeft: Math.max(index - 1, 0),
            Home: 0,
            End: bursts.length - 1,
        }[e.key];
        if (next === undefined) return;

        e.preventDefault();
        const id = bursts[next].id;
        setActiveId(id);
        e.currentTarget
            .querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(id)}"]`)
            ?.focus();
    };

    return (
        <div
            className={styles.lane}
            role="group"
            aria-label={t("label")}
            onKeyDown={onKeyDown}
        >
            <Bookends
                winner={winner}
                duration={duration}
                text={text}
                open={bookend}
                top="50%"
                onPointerEnter={onBookendEnter}
                onPointerLeave={scheduleClose}
                onPopoverEnter={cancelClose}
            />
            {bursts.map((burst) => (
                <span
                    key={`stem-${burst.id}`}
                    className={classNames(styles.stem, sideClass(burst.side), {
                        [styles.dimmed]: dimmed(burst),
                    })}
                    style={{
                        left: position(burst.time, duration),
                        top:
                            burst.side === "ally"
                                ? `calc(50% - ${CAMP_Y}px)`
                                : `calc(50% + ${AXIS_GAP}px)`,
                        height: CAMP_Y - AXIS_GAP,
                    }}
                />
            ))}
            {bursts.map((burst) => (
                <button
                    key={burst.id}
                    ref={burst.id === selectedId ? setAnchor : undefined}
                    type="button"
                    data-id={burst.id}
                    tabIndex={burst.id === active ? 0 : -1}
                    aria-label={burstLabel(burst)}
                    aria-expanded={burst.id === selectedId}
                    className={classNames(styles.burst, sideClass(burst.side), {
                        [styles.selected]: burst.id === selectedId,
                        [styles.mine]: mine(burst),
                        [styles.dimmed]: dimmed(burst),
                    })}
                    style={{
                        left: position(burst.time, duration),
                        top: `calc(50% ${burst.side === "ally" ? "-" : "+"} ${CAMP_Y}px)`,
                    }}
                    onClick={onBurstClick}
                    onPointerEnter={onBurstEnter}
                    onPointerLeave={scheduleClose}
                    onFocus={onBurstFocus}
                >
                    <MessageSquare className={styles.icon} aria-hidden />
                    {burst.messages.length > 1 && (
                        <span className={styles.count}>
                            {burst.messages.length}
                        </span>
                    )}
                </button>
            ))}
            {selected && (
                <ChatPopover
                    key={selected.id}
                    burst={selected}
                    label={burstLabel(selected)}
                    emoticons={emoticons}
                    roster={roster}
                    text={text}
                    anchor={anchor}
                    onPointerEnter={cancelClose}
                    onPointerLeave={scheduleClose}
                />
            )}
        </div>
    );
}
