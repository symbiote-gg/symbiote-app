import { useQuery, useQueryClient } from "@tanstack/react-query";
import classNames from "classnames";
import { Database, Info, RefreshCw, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useFormatter, useTranslations } from "use-intl";

import { databaseStatsQuery, retentionPreviewQuery } from "@/api/queries";
import { useFormatSize } from "@/hooks/useFormatSize";
import { useIngesting } from "@/hooks/useIngestProgress";
import { useRetentionPreviews } from "@/hooks/useRetentionPreviews";
import { useSetEventRetention } from "@/hooks/useSetEventRetention";
import {
    Button,
    Card,
    CardHeader,
    ErrorMessage,
    Typography,
    richMono,
    richStrong,
} from "@/ui";
import {
    RETENTIONS,
    RETENTION_YEARS,
    type Retention,
    type RetentionChange,
    buildRetentionChange,
    bytesPerGame,
    eventBytesFor,
    restBytes,
    toRetention,
    toYears,
} from "@/utils/retention";
import { RetentionTiles } from "./retention-tiles";
import { SizeProjection } from "./size-projection";

import styles from "./styles.module.css";

export interface StorageCardProps {
    years: number | null;
}

export function StorageCard({ years }: StorageCardProps) {
    const t = useTranslations("settings.storage");
    const format = useFormatter();
    const formatSize = useFormatSize();
    const queryClient = useQueryClient();
    const { data: stats } = useQuery(databaseStatsQuery);
    const retention = useSetEventRetention();
    const importing = useIngesting();
    const [pending, setPending] = useState<Retention | null>(null);

    if (importing && pending !== null) setPending(null);

    // Prefetch every option so the confirm panel renders on click without a loading gap
    const previews = useRetentionPreviews(RETENTION_YEARS);
    const perGame = bytesPerGame(stats);
    const changes = RETENTIONS.map((value, index) =>
        buildRetentionChange(value, years, previews[index].data, perGame),
    );
    const change =
        pending === null ? null : changes[RETENTIONS.indexOf(pending)];

    const saving = retention.isPending ? retention.variables : undefined;
    const shown = pending ?? toRetention(saving === undefined ? years : saving);

    const formatMonth = (date: string | null) =>
        date === null
            ? ""
            : format.dateTime(new Date(date), {
                  month: "short",
                  year: "numeric",
              });

    const saved = toRetention(years);

    // The saved option shows the measured split, the others estimate theirs from its share per game
    const sizes = RETENTIONS.map((value, index) => {
        const kept = previews[index].data?.kept;
        if (!stats) return null;
        if (value !== saved && kept === undefined) return null;

        const events =
            value === saved
                ? stats.eventBytes
                : eventBytesFor(stats, kept ?? 0);
        const rest = restBytes(stats);

        return { events, rest, total: events + rest };
    });

    const tiles = RETENTIONS.map((value, index) => {
        const size = sizes[index];

        return {
            value,
            label:
                value === "forever"
                    ? t("forever")
                    : t("years", { count: Number(value) }),
            size: size ? formatSize(size.total) : "-",
        };
    });

    const shownSize = sizes[RETENTIONS.indexOf(shown)];
    const foreverSize = sizes[RETENTIONS.indexOf("forever")];

    const onChange = (value: Retention) => {
        if (retention.isPending) return;

        queryClient.invalidateQueries({
            queryKey: retentionPreviewQuery(toYears(value)).queryKey,
        });

        setPending(toYears(value) === years ? null : value);
    };

    const onConfirm = () => {
        if (!change) return;
        retention.mutate(change.years, { onSuccess: () => setPending(null) });
    };

    const onCancel = () => setPending(null);

    const confirmMessage = (change: RetentionChange) => {
        switch (change.kind) {
            case "delete":
                return t.rich("confirm", {
                    count: change.preview.expiring,
                    date: formatMonth(change.preview.cutoff),
                    size: formatSize(change.freed),
                    lost: change.preview.lost,
                    b: richStrong,
                    mono: richMono,
                });
            case "restore":
                return t.rich("confirmRestore", {
                    count: change.preview.restorable,
                    size: formatSize(change.restored),
                    lost: change.preview.unrestorable,
                    b: richStrong,
                    mono: richMono,
                });
            case "shorter":
                return t("confirmNone", { years: change.years ?? 0 });
            case "longer":
                return t("confirmNoRestore");
        }
    };

    const applyLabel = (change: RetentionChange) =>
        change.kind === "delete"
            ? t("remove")
            : change.kind === "restore"
              ? t("restore")
              : t("apply");

    return (
        <Card className={styles.root}>
            <CardHeader
                size="sm"
                icon={Database}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <div className={styles.body}>
                <RetentionTiles
                    label={t("title")}
                    tiles={tiles}
                    value={shown}
                    disabled={importing}
                    onChange={onChange}
                />
                {importing && (
                    <Typography size="sm" variant="tertiary">
                        {t("busy")}
                    </Typography>
                )}
                {shownSize && (
                    <SizeProjection
                        events={shownSize.events}
                        rest={shownSize.rest}
                        forever={
                            shown === "forever"
                                ? null
                                : (foreverSize?.total ?? null)
                        }
                        estimate={shown !== saved}
                    />
                )}
                {retention.error && <ErrorMessage error={retention.error} />}
            </div>
            {change && (
                <div
                    className={classNames(styles.confirm, {
                        [styles.delete]: change.kind === "delete",
                        [styles.restore]: change.kind === "restore",
                    })}
                >
                    {change.kind === "delete" ? (
                        <TriangleAlert
                            className={classNames(
                                styles.confirmIcon,
                                styles.warn,
                            )}
                        />
                    ) : change.kind === "restore" ? (
                        <RefreshCw
                            className={classNames(
                                styles.confirmIcon,
                                styles.restoreIcon,
                            )}
                        />
                    ) : (
                        <Info className={styles.confirmIcon} />
                    )}
                    <div className={styles.confirmText}>
                        {changes.map(
                            (option, index) =>
                                option && (
                                    <Typography
                                        key={RETENTIONS[index]}
                                        variant="secondary"
                                        aria-hidden={option !== change}
                                        className={classNames(styles.stacked, {
                                            [styles.hidden]: option !== change,
                                        })}
                                    >
                                        {confirmMessage(option)}
                                    </Typography>
                                ),
                        )}
                    </div>
                    <div className={styles.confirmActions}>
                        <Button
                            variant="secondary"
                            disabled={retention.isPending}
                            onClick={onCancel}
                        >
                            {t("cancel")}
                        </Button>
                        <Button
                            disabled={retention.isPending}
                            onClick={onConfirm}
                        >
                            <span className={styles.applyLabels}>
                                {changes.map(
                                    (option, index) =>
                                        option && (
                                            <span
                                                key={RETENTIONS[index]}
                                                aria-hidden={option !== change}
                                                className={classNames(
                                                    styles.stacked,
                                                    {
                                                        [styles.hidden]:
                                                            option !== change,
                                                    },
                                                )}
                                            >
                                                {applyLabel(option)}
                                            </span>
                                        ),
                                )}
                            </span>
                        </Button>
                    </div>
                </div>
            )}
        </Card>
    );
}
