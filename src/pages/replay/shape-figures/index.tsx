import classNames from "classnames";
import { ListOrdered } from "lucide-react";
import { useTranslations } from "use-intl";

import type { ReplayPlayerDetail } from "@/api/replays";
import type { ShapeAxisRow, ShapeFigure } from "@/api/stats";
import { SidePortrait } from "@/components";
import { useFormatFigure } from "@/hooks/useFormatFigure";
import { Card, CardHeader, TableHead, Typography } from "@/ui";
import { LobbyStrip } from "./lobby-strip";

import styles from "./styles.module.css";

export interface ShapeFiguresProps {
    shape: ShapeAxisRow[];
    players: ReplayPlayerDetail[];
    allyTeam: number;
    ownerId: number;
}

export function ShapeFigures({
    shape,
    players,
    allyTeam,
    ownerId,
}: ShapeFiguresProps) {
    const t = useTranslations("replay.shapeFigures");
    const tAxes = useTranslations("radar.axes");
    const formatFigure = useFormatFigure();

    if (!shape.some((row) => row.figure !== null)) return null;

    const tied = (figure: ShapeFigure) =>
        figure.lobby.filter((entry) => entry.value === figure.value).length > 1;

    return (
        <Card className={styles.root}>
            <CardHeader
                size="sm"
                icon={ListOrdered}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <div className={styles.table}>
                <TableHead
                    className={classNames(styles.row, styles.headerRow)}
                    columns={[
                        { key: "stat", label: t("stat") },
                        { key: "you", label: t("you"), className: styles.you },
                        { key: "place", label: t("place") },
                        { key: "lobby", label: t("lobby") },
                        { key: "best", label: t("best") },
                    ]}
                />
                {shape.map(({ axis, figure }) => {
                    const leader = figure
                        ? players.find((p) => p.playerId === figure.leaderId)
                        : undefined;

                    return (
                        <div
                            key={axis}
                            className={classNames(styles.row, styles.bodyRow)}
                        >
                            <Typography weight="semibold" uppercase noWrap>
                                {tAxes(axis)}
                            </Typography>
                            <Typography
                                size="sm"
                                weight="semibold"
                                mono
                                noWrap
                                className={styles.you}
                            >
                                {figure
                                    ? formatFigure(axis, figure.value)
                                    : t("noValue")}
                            </Typography>
                            <Typography size="sm" variant="tertiary" noWrap>
                                {figure
                                    ? t("ordinal", {
                                          place: figure.place,
                                          tied: String(tied(figure)),
                                      })
                                    : t("noValue")}
                            </Typography>
                            {figure ? (
                                <LobbyStrip
                                    axis={axis}
                                    figure={figure}
                                    players={players}
                                    allyTeam={allyTeam}
                                    ownerId={ownerId}
                                />
                            ) : (
                                <span />
                            )}
                            {figure && leader ? (
                                <span className={styles.best}>
                                    <SidePortrait
                                        player={leader}
                                        side={
                                            leader.team === allyTeam
                                                ? "ally"
                                                : "enemy"
                                        }
                                        owner={leader.playerId === ownerId}
                                        size="sm"
                                    />
                                    <span className={styles.bestName}>
                                        <Typography
                                            as="span"
                                            size="sm"
                                            weight="semibold"
                                            truncate
                                        >
                                            {leader.playerId === ownerId
                                                ? t("you")
                                                : leader.heroName}
                                        </Typography>
                                        <Typography
                                            as="span"
                                            size="sm"
                                            variant="tertiary"
                                            mono
                                            noWrap
                                        >
                                            {formatFigure(
                                                axis,
                                                figure.leaderValue,
                                            )}
                                        </Typography>
                                    </span>
                                </span>
                            ) : (
                                <span />
                            )}
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
