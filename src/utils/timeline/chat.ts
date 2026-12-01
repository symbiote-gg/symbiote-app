import type { TimelineChat } from "@/api/replays";
import { sideOf } from "./markers";
import type { Side } from "./types";

/** Seconds of silence that end a burst of one team's messages. */
const BURST_GAP = 15;

export interface ChatBurst {
    id: string;
    /** First message's time, with the ones sent before the gates opened at 0. */
    time: number;
    side: Exclude<Side, null>;
    messages: TimelineChat[];
}

/** One sender's consecutive messages. */
export interface ChatRun {
    sender: number;
    messages: TimelineChat[];
}

/** Groups each team's messages into bursts, so a quick exchange is one marker. */
export function chatBursts(chat: TimelineChat[], allyTeam: number) {
    const bursts: ChatBurst[] = [];
    const open = new Map<number, ChatBurst>();

    for (const message of chat) {
        const time = Math.max(message.time, 0);
        const current = open.get(message.team);
        const last = current?.messages[current.messages.length - 1];

        if (current && last && time - Math.max(last.time, 0) <= BURST_GAP) {
            current.messages.push(message);
            continue;
        }

        const burst: ChatBurst = {
            id: `chat-${bursts.length}`,
            time,
            side: sideOf(message.team, allyTeam) ?? "ally",
            messages: [message],
        };
        open.set(message.team, burst);
        bursts.push(burst);
    }

    return bursts;
}

export function chatRuns(messages: TimelineChat[]) {
    const runs: ChatRun[] = [];

    for (const message of messages) {
        const last = runs[runs.length - 1];
        if (last?.sender === message.sender) {
            last.messages.push(message);
            continue;
        }

        runs.push({ sender: message.sender, messages: [message] });
    }

    return runs;
}
