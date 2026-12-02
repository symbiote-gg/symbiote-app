import dayjs from "dayjs";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "use-intl";
import { useLocation } from "wouter";

import { useWeekRange } from "@/hooks/useWeekRange";
import { Select } from "@/ui";
import { toDay } from "@/utils/date-range";

// Older weeks stay reachable through the arrows.
const LISTED_MONTHS = 6;

const YEAR = { year: true };

export interface WeekSelectProps {
    week: string;
    latest: string;
    /** Monday dates, as `YYYY-MM-DD`, newest first. */
    weeks: readonly string[];
}

export function WeekSelect({ week, latest, weeks }: WeekSelectProps) {
    const t = useTranslations("recap");
    const weekRange = useWeekRange(YEAR);
    const [, setLocation] = useLocation();

    const since = toDay(dayjs(latest).subtract(LISTED_MONTHS, "month"));

    const options = weeks
        .filter((played) => played >= since)
        .map((played) => ({ value: played, label: weekRange(played) }));

    const onChange = (value: string | null) => {
        if (value) setLocation(`/recap/${value}`);
    };

    return (
        <Select
            icon={<CalendarDays />}
            label={t("week")}
            options={options}
            value={week}
            emptyLabel={weekRange(week)}
            onChange={onChange}
        />
    );
}
