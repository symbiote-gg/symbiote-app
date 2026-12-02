import dayjs from "dayjs";
import { useEffect, useState } from "react";

import { lastCompletedWeek, weekStart } from "@/utils/week";

// Past the week's turn, so a timer firing a touch early still reads the new week.
const MARGIN_MS = 1_000;

/** As {@link lastCompletedWeek}, moving on when a week ends with the app open. */
export function useLastCompletedWeek() {
    const [week, setWeek] = useState(() => lastCompletedWeek());

    useEffect(() => {
        const now = dayjs();
        const turn = weekStart(now).add(1, "week");

        const timeout = setTimeout(
            () => setWeek(lastCompletedWeek()),
            turn.diff(now) + MARGIN_MS,
        );

        return () => clearTimeout(timeout);
    }, [week]);

    return week;
}
