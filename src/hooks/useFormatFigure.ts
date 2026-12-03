import { useFormatter, useTranslations } from "use-intl";

import type { FormAxis } from "@/api/stats";

/** An axis's number as the scoreboard reads it. */
export function useFormatFigure() {
    const t = useTranslations("radar");
    const format = useFormatter();

    return (axis: FormAxis, value: number) => {
        if (axis === "killParticipation")
            return format.number(value, { style: "percent" });
        if (axis === "survival") return t("deaths", { count: value });

        const digits = value >= 1000 ? 1 : 0;
        return format.number(value, {
            notation: "compact",
            maximumFractionDigits: digits,
        });
    };
}
