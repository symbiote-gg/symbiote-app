import { useQuery } from "@tanstack/react-query";
import {
    CalendarDays,
    Clapperboard,
    Clock,
    ExternalLink,
    Folder,
    FolderSync,
    Pencil,
} from "lucide-react";
import { useFormatter, useTranslations } from "use-intl";

import { replaysFolderQuery } from "@/api/queries";
import { useChangeReplaysFolder } from "@/hooks/useChangeReplaysFolder";
import { useOpenReplaysFolder } from "@/hooks/useOpenReplaysFolder";
import {
    Button,
    Card,
    CardHeader,
    Chip,
    ErrorMessage,
    StatTile,
    Tooltip,
    Typography,
} from "@/ui";
import { usePlayedAt } from "@/utils/dates";
import { FolderPath } from "./folder-path";

import styles from "./styles.module.css";

export function ReplaysFolderCard() {
    const t = useTranslations("settings.replaysFolder");
    const format = useFormatter();
    const playedAt = usePlayedAt();
    const { data: folder, error } = useQuery(replaysFolderQuery);
    const open = useOpenReplaysFolder();
    const change = useChangeReplaysFolder();

    const onOpen = () => open.mutate();
    const onChange = () => change.mutate();

    const status = folder && (
        <Chip
            size="sm"
            tone={folder.watching ? "win" : "warn"}
            leading={<span className={styles.dot} />}
        >
            {folder.watching ? t("watching") : t("notWatching")}
        </Chip>
    );

    return (
        <Card className={styles.root}>
            <CardHeader
                size="sm"
                icon={FolderSync}
                title={t("title")}
                subtitle={t("subtitle")}
                action={status}
            />
            <div className={styles.body}>
                {error && <ErrorMessage error={error} />}
                {folder && (
                    <div className={styles.folder}>
                        <Folder className={styles.icon} />
                        {folder.path ? (
                            <>
                                <FolderPath path={folder.path} />
                                <Tooltip content={t("open")}>
                                    <Button
                                        variant="ghost"
                                        size="iconSm"
                                        aria-label={t("open")}
                                        disabled={open.isPending}
                                        onClick={onOpen}
                                    >
                                        <ExternalLink />
                                    </Button>
                                </Tooltip>
                            </>
                        ) : (
                            <Typography
                                variant="tertiary"
                                className={styles.notFound}
                            >
                                {t("notFound")}
                            </Typography>
                        )}
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={change.isPending}
                            onClick={onChange}
                        >
                            <Pencil />
                            {folder.path ? t("change") : t("choose")}
                        </Button>
                    </div>
                )}
                {open.error && <ErrorMessage error={open.error} />}
                {change.error && <ErrorMessage error={change.error} />}
                {folder && (
                    <div className={styles.tiles}>
                        <StatTile
                            variant="panel"
                            size="sm"
                            icon={Clapperboard}
                            label={t("replays")}
                            value={format.number(folder.replays)}
                        />
                        <StatTile
                            variant="panel"
                            size="sm"
                            icon={Clock}
                            label={t("lastImport")}
                            value={
                                folder.lastImport
                                    ? playedAt(folder.lastImport)
                                    : "-"
                            }
                        />
                        <StatTile
                            variant="panel"
                            size="sm"
                            icon={CalendarDays}
                            label={t("oldestGame")}
                            value={
                                folder.oldestGame
                                    ? format.dateTime(
                                          new Date(folder.oldestGame),
                                          {
                                              day: "numeric",
                                              month: "short",
                                              year: "numeric",
                                          },
                                      )
                                    : "-"
                            }
                        />
                    </div>
                )}
            </div>
        </Card>
    );
}
