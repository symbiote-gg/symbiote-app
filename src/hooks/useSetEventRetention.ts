import { useMutation, useQueryClient } from "@tanstack/react-query";

import { databaseStatsQuery, queryKeys, settingsQuery } from "@/api/queries";
import { setEventRetention } from "@/api/settings";

export function useSetEventRetention() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: setEventRetention,
        onSuccess: async (_, years) => {
            // Sizes are measured for the saved retention, so they refetch before it moves
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: databaseStatsQuery.queryKey,
                }),
                queryClient.invalidateQueries({
                    queryKey: queryKeys.retentionPreviews,
                }),
            ]);

            // Set rather than refetched, so the old value can't show again meanwhile.
            queryClient.setQueryData(
                settingsQuery.queryKey,
                (settings) =>
                    settings && { ...settings, eventRetentionYears: years },
            );

            return queryClient.invalidateQueries({
                queryKey: queryKeys.replayDetails,
            });
        },
    });
}
