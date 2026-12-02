import dayjs from "dayjs";
import { useFormatter, useTranslations } from "use-intl";

const RANGE_FORMAT = { month: "short", day: "numeric" } as const;

const DAY_FORMAT = { day: "numeric" } as const;

const YEAR_FORMAT = { year: "numeric" } as const;

/**
 * Formats a week, given as its Monday's `YYYY-MM-DD`, as its first and last day,
 * the last without its month when it shares the first's, and with its year when
 * `year` is set and it isn't this year.
 */
export function useWeekRange({ year = false } = {}) {
    const t = useTranslations("recap");
    const format = useFormatter();

    return (week: string) => {
        const start = dayjs(week);
        const end = start.add(6, "day");
        const dated = year && !end.isSame(dayjs(), "year");

        const range = {
            start: format.dateTime(start.toDate(), RANGE_FORMAT),
            end: format.dateTime(
                end.toDate(),
                end.isSame(start, "month") ? DAY_FORMAT : RANGE_FORMAT,
            ),
        };

        return dated
            ? t("rangeYear", {
                  ...range,
                  year: format.dateTime(end.toDate(), YEAR_FORMAT),
              })
            : t("range", range);
    };
}
