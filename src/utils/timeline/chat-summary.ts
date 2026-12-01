import type { ReplayPlayerDetail, TimelineChat } from "@/api/replays";
import { chatBursts } from "./chat";
import { EMOTICON_CODE, type Emoticons, lookup } from "./emoticons";
import { FILLER_WORDS } from "./filler-words";

/** Fewer messages than this and the chat cards are hidden. */
export const MIN_CHAT_MESSAGES = 5;

export interface ChatPhrase {
    key: string;
    /** The spelling written most often. */
    label: string;
    count: number;
    ally: number;
    enemy: number;
}

/** Chat English the stock English list misses. */
const CHAT_FILLER = (
    "u ur im ive dont doesnt didnt cant wont its thats youre theyre not just " +
    "why ye yeah yes oh us let lets one will get got like well"
).split(" ");

/** Words other languages list as filler that mean something in game chat. */
const KEEP = new Set([
    "ty",
    "die",
    "dies",
    "man",
    "hat",
    "zero",
    "nova",
    "li",
    "come",
]);

// The client's languages together: chat lines are too short to tell them apart.
const FILLER = new Set(
    [...FILLER_WORDS, ...CHAT_FILLER].filter((word) => !KEEP.has(word)),
);

/** Scripts where one character is often a whole word. */
const IDEOGRAPHIC =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

// Splits on each language's word boundaries, including scripts written without spaces.
const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

const isFiller = (word: string) =>
    (word.length < 2 && !IDEOGRAPHIC.test(word)) ||
    /^\d+$/.test(word) ||
    FILLER.has(word.toLowerCase().replace(/[’']/g, ""));

function segmentWords(text: string, into: string[]) {
    for (const { segment, isWordLike } of segmenter.segment(text))
        if (isWordLike && !isFiller(segment)) into.push(segment);
}

/** A message's words, with punctuation and filler dropped; emoticon codes stay whole. */
function words(text: string, emoticons: Emoticons | null) {
    const found: string[] = [];
    let rest = 0;

    for (const match of text.matchAll(EMOTICON_CODE)) {
        if (!emoticons || !lookup(emoticons, match[0])) continue;

        segmentWords(text.slice(rest, match.index), found);
        found.push(match[0]);
        rest = match.index + match[0].length;
    }

    segmentWords(text.slice(rest), found);
    return found;
}

function groupChat(
    chat: TimelineChat[],
    allyTeam: number,
    split: (text: string) => string[],
) {
    const groups = new Map<string, ChatPhrase>();
    const spellings = new Map<string, Map<string, number>>();

    for (const message of chat) {
        const ally = message.team === allyTeam;

        for (const spelling of split(message.text)) {
            const key = spelling.toLowerCase();

            let group = groups.get(key);
            if (!group) {
                group = {
                    key,
                    label: key,
                    count: 0,
                    ally: 0,
                    enemy: 0,
                };
                groups.set(key, group);
                spellings.set(key, new Map());
            }

            group.count++;
            if (ally) group.ally++;
            else group.enemy++;

            const counts = spellings.get(key)!;
            counts.set(spelling, (counts.get(spelling) ?? 0) + 1);
        }
    }

    for (const group of groups.values()) {
        const counts = [...spellings.get(group.key)!];
        counts.sort((a, b) => b[1] - a[1]);
        group.label = counts[0][0];
    }

    return [...groups.values()].sort(
        (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    );
}

/** Whole messages grouped after trimming and lower-casing, most written first. */
export const chatPhrases = (chat: TimelineChat[], allyTeam: number) =>
    groupChat(chat, allyTeam, (text) => {
        const trimmed = text.trim();
        return trimmed ? [trimmed] : [];
    });

/** Single words across all messages, most used first. */
export const chatWords = (
    chat: TimelineChat[],
    allyTeam: number,
    emoticons: Emoticons | null,
) => groupChat(chat, allyTeam, (text) => words(text, emoticons));

export function chatTotals(chat: TimelineChat[], allyTeam: number) {
    const ally = chat.filter((message) => message.team === allyTeam).length;
    return { ally, enemy: chat.length - ally };
}

export interface ChatSender {
    player: ReplayPlayerDetail;
    count: number;
}

/** Every player with their message count, most first, then allies, then by slot. */
export function chatSenders(
    chat: TimelineChat[],
    players: ReplayPlayerDetail[],
    allyTeam: number,
): ChatSender[] {
    const counts = new Map<number, number>();
    for (const message of chat)
        counts.set(message.sender, (counts.get(message.sender) ?? 0) + 1);

    return players
        .map((player) => ({ player, count: counts.get(player.slot) ?? 0 }))
        .sort(
            (a, b) =>
                b.count - a.count ||
                Number(b.player.team === allyTeam) -
                    Number(a.player.team === allyTeam) ||
                a.player.slot - b.player.slot,
        );
}

export function mostTalkative(
    chat: TimelineChat[],
    players: ReplayPlayerDetail[],
    allyTeam: number,
) {
    const top = chatSenders(chat, players, allyTeam)[0];
    return top && top.count > 0 ? top : null;
}

/** The burst with the most messages, keeping the earliest on a tie. */
export function busiestBurst(chat: TimelineChat[], allyTeam: number) {
    const bursts = chatBursts(chat, allyTeam);

    let best = bursts[0] ?? null;
    for (const burst of bursts)
        if (burst.messages.length > best.messages.length) best = burst;

    return best;
}

export function sharedPhrases(phrases: ChatPhrase[], limit = 5) {
    return phrases
        .filter((phrase) => phrase.ally > 0 && phrase.enemy > 0)
        .slice(0, limit);
}
