import { type Emoticons, splitEmoticons } from "@/utils/timeline/emoticons";

import styles from "./styles.module.css";

interface ChatTextProps {
    text: string;
    emoticons: Emoticons | null;
}

export function ChatText({ text, emoticons }: ChatTextProps) {
    return splitEmoticons(text, emoticons).map((part, index) =>
        typeof part === "string" ? (
            part
        ) : (
            <img
                key={index}
                src={part.src}
                alt={part.alias}
                title={part.alias}
                className={styles.emoticon}
            />
        ),
    );
}
