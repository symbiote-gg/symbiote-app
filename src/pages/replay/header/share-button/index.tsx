import { Check, Copy, Download, LoaderCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "use-intl";

import type { ReplayDetail, ReplayPlayerDetail } from "@/api/replays";
import { useMatchCard } from "@/hooks/useMatchCard";
import { Button, Dropdown, Typography } from "@/ui";
import { MatchCard } from "../../match-card";

import styles from "./styles.module.css";

// Header values must be ASCII, so accents go and anything else non-ASCII or
// not allowed in file names is dropped.
const fileSafe = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\x20-\x7e]|[\\/:*?"<>|]/g, "")
        .trim();

const fileName = (replay: ReplayDetail) =>
    `${[replay.heroName, replay.mapName, replay.timestamp.slice(0, 10)]
        .map(fileSafe)
        .filter(Boolean)
        .join(" - ")}.png`;

export interface ShareButtonProps {
    replay: ReplayDetail;
    owner: ReplayPlayerDetail;
    className?: string;
    labelClassName?: string;
}

export function ShareButton({
    replay,
    owner,
    className,
    labelClassName,
}: ShareButtonProps) {
    const t = useTranslations("replay.matchCard");
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const [open, setOpen] = useState(false);

    const card = useMatchCard(fileName(replay));

    const onShare = () => {
        card.build();
        setOpen(true);
    };

    const onClose = () => setOpen(false);

    const onCopy = () => card.copy();

    const onSave = () => card.save();

    const copying = card.status === "copying";
    const copied = card.status === "copied";
    const CopyIcon = copied ? Check : Copy;

    const shown = open && (!!card.previewUrl || card.buildFailed);

    const message = card.buildFailed
        ? t("buildFailed")
        : card.saveFailed
          ? t("saveFailed")
          : card.copyFailed
            ? t("copyFailed")
            : t("hint");

    return (
        <>
            <Button
                ref={setAnchor}
                variant="secondary"
                size="sm"
                onClick={onShare}
                disabled={card.staged}
                aria-label={card.staged ? t("building") : t("share")}
                aria-expanded={shown}
                className={className}
            >
                {card.staged ? (
                    <LoaderCircle className={styles.spinner} />
                ) : (
                    <Share2 />
                )}
                <span className={labelClassName}>{t("share")}</span>
            </Button>

            <Dropdown
                open={shown}
                anchor={anchor}
                placement="bottom-end"
                aria-label={t("title")}
                className={styles.popover}
                onClose={onClose}
            >
                <div className={styles.heading}>
                    <Typography weight="semibold">{t("title")}</Typography>
                    <Typography size="sm" variant="secondary">
                        {message}
                    </Typography>
                </div>
                {card.previewUrl && (
                    <div className={styles.frame}>
                        <img
                            src={card.previewUrl}
                            alt={t("preview")}
                            className={styles.preview}
                        />
                        <div className={styles.buttons}>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={onSave}
                            >
                                <Download />
                                {t("save")}
                            </Button>
                            <Button
                                size="sm"
                                onClick={onCopy}
                                loading={copying}
                            >
                                {copying ? (
                                    <LoaderCircle className={styles.spinner} />
                                ) : (
                                    <CopyIcon />
                                )}
                                {copied ? t("copied") : t("copy")}
                            </Button>
                        </div>
                    </div>
                )}
            </Dropdown>

            {card.staged &&
                createPortal(
                    <div className={styles.stage} aria-hidden>
                        <MatchCard
                            replay={replay}
                            owner={owner}
                            ref={card.setNode}
                        />
                    </div>,
                    document.body,
                )}
        </>
    );
}
