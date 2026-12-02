import { useEffect, useSyncExternalStore } from "react";

const STORAGE_KEY = "recap.seenWeek";

const listeners = new Set<() => void>();

const readSeen = () => localStorage.getItem(STORAGE_KEY);

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

/** Whether `week`'s recap was opened, as its Monday's `YYYY-MM-DD`. */
export function useRecapSeen(week: string) {
    const seen = useSyncExternalStore(subscribe, readSeen);

    return seen !== null && seen >= week;
}

/** Marks every recap up to `week` as opened once the page shows. */
export function useMarkRecapSeen(week: string) {
    useEffect(() => {
        const seen = readSeen();
        if (seen !== null && seen >= week) return;

        localStorage.setItem(STORAGE_KEY, week);
        for (const listener of listeners) listener();
    }, [week]);
}
