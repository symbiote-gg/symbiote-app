export type ChatPart = string | { alias: string; src: string };

export interface Emoticons {
    files: string[];
    aliases: Record<string, number>;
}

const CODE = /:[^\s:]+:/g;

let loading: Promise<Emoticons> | undefined;

/** The alias lookup is large, so it loads once, only when chat is shown. */
export const loadEmoticons = () =>
    (loading ??= import("@/generated/emoticons.json").then(
        (module) => module.default,
    ));

/** Case sensitive aliases are stored as typed, the rest lowercased. */
function lookup(emoticons: Emoticons, alias: string) {
    const index =
        emoticons.aliases[alias] ?? emoticons.aliases[alias.toLowerCase()];
    return index === undefined
        ? null
        : { alias, src: `/game/emoticons/${emoticons.files[index]}` };
}

/** Splits chat text into text runs and the emoticons it names, like `:abaangry:`. */
export function splitEmoticons(text: string, emoticons: Emoticons | null) {
    if (!emoticons) return [text];

    const parts: ChatPart[] = [];
    let rest = 0;

    for (const match of text.matchAll(CODE)) {
        const emoticon = lookup(emoticons, match[0]);
        if (!emoticon) continue;

        if (match.index > rest) parts.push(text.slice(rest, match.index));
        parts.push(emoticon);
        rest = match.index + match[0].length;
    }

    if (rest < text.length) parts.push(text.slice(rest));
    return parts;
}
