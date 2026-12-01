import classNames from "classnames";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";

import { useEmoticons } from "@/hooks/useEmoticons";
import { usePlotWidth } from "@/hooks/usePlotWidth";
import { sideClass } from "@/ui";
import type { ChatPhrase } from "@/utils/timeline/chat-summary";
import { ChatText } from "../timeline/chat-lane/chat-text";
import {
    type Layout,
    fontRem,
    layoutWords,
    sideOfPhrase,
    topWords,
} from "./cloud-layout";

import styles from "./styles.module.css";

interface CloudProps {
    words: ChatPhrase[];
}

export function Cloud({ words }: CloudProps) {
    const t = useTranslations("replay.chatSummary");
    const emoticons = useEmoticons();
    const { ref, width } = usePlotWidth();
    const [placed, setPlaced] = useState<{
        words: ChatPhrase[];
        layout: Layout;
    } | null>(null);

    // Measured on a canvas once the fonts are in, so the layout lands in one pass.
    useEffect(() => {
        const frame = ref.current;
        if (!frame) return;

        let live = true;
        document.fonts.ready.then(() => {
            if (!live) return;

            const family = getComputedStyle(frame).fontFamily;
            const remPx = parseFloat(
                getComputedStyle(document.documentElement).fontSize,
            );
            setPlaced({
                words,
                layout: layoutWords(words, family, remPx, emoticons),
            });
        });

        return () => {
            live = false;
        };
    }, [words, emoticons]);

    // A layout built for earlier words would misplace these by index, but its
    // height holds the frame until the new one lands.
    const sized = placed?.layout ?? null;
    const layout = placed?.words === words ? placed.layout : null;

    const shown = topWords(words);
    const max = shown[0]?.count ?? 1;

    const scale =
        sized && sized.width > 0 && width > 0
            ? Math.min(1, width / sized.width)
            : 1;
    const offset = sized ? (width - sized.width * scale) / 2 : 0;

    return (
        <div
            ref={ref}
            className={styles.cloudFrame}
            style={{ height: sized ? sized.height * scale : 0 }}
        >
            {layout && (
                <ul
                    className={styles.cloud}
                    aria-label={t("title")}
                    style={{
                        transform: `translateX(${offset}px) scale(${scale})`,
                    }}
                >
                    {shown.map((word, index) => {
                        const side = sideOfPhrase(word);
                        const box = layout.boxes[index];

                        return (
                            <li
                                key={word.key}
                                className={classNames(styles.phrase, {
                                    [sideClass(side)]: side,
                                    [styles.side]: side,
                                })}
                                style={{
                                    fontSize: `${fontRem(word.count, max)}rem`,
                                    left: box?.x,
                                    top: box?.y,
                                }}
                            >
                                <ChatText
                                    text={word.label}
                                    emoticons={emoticons}
                                />
                                <span className="sr-only">
                                    {t("times", { count: word.count })}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
