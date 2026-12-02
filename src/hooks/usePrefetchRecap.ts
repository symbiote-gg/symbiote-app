import { noop, useQueryClient } from "@tanstack/react-query";

import { weeklyRecapQuery } from "@/api/queries";
import { useHoverPrefetch } from "./useHoverPrefetch";

export function usePrefetchRecap(week: string) {
    const queryClient = useQueryClient();

    return useHoverPrefetch(() => {
        queryClient.query(weeklyRecapQuery(week)).catch(noop);
    });
}
