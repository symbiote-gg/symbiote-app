import dayjs, { type Dayjs } from "dayjs";

import { toDay } from "./date-range";

/** The local Monday the week holding `date` starts on, at midnight. */
export const weekStart = (date: Dayjs) =>
    date.startOf("day").subtract((date.day() + 6) % 7, "day");

/** The last week to have ended, as its Monday's `YYYY-MM-DD`. */
export const lastCompletedWeek = (today = dayjs()) =>
    toDay(weekStart(today).subtract(1, "week"));

const WEEK = /^\d{4}-\d{2}-\d{2}$/;

/** Reads a week from a URL, snapped to its Monday, `null` when it isn't a day. */
export function parseWeek(param: string | undefined) {
    if (!param || !WEEK.test(param)) return null;

    const day = dayjs(param);
    return day.isValid() ? toDay(weekStart(day)) : null;
}
