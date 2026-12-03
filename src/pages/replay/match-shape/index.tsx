import { Hexagon } from "lucide-react";
import { useTranslations } from "use-intl";

import type { FormAxisRow, ShapeAxisRow } from "@/api/stats";
import { Radar } from "@/components";
import { Card, CardHeader } from "@/ui";

import styles from "./styles.module.css";

export interface MatchShapeProps {
    shape: ShapeAxisRow[];
}

export function MatchShape({ shape }: MatchShapeProps) {
    const t = useTranslations("replay.matchShape");

    if (!shape.some((row) => row.value !== null)) return null;

    const axes: FormAxisRow[] = shape.map((row) => ({
        axis: row.axis,
        recent: row.value,
        previous: null,
    }));

    return (
        <Card className={styles.root}>
            <CardHeader
                size="sm"
                icon={Hexagon}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <div className={styles.body}>
                <Radar axes={axes} />
            </div>
        </Card>
    );
}
