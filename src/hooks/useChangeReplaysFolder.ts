import { useMutation, useQueryClient } from "@tanstack/react-query";

import { replaysFolderQuery } from "@/api/queries";
import { changeReplaysFolder } from "@/api/settings";

export function useChangeReplaysFolder() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: changeReplaysFolder,
        onSuccess: (folder) => {
            if (folder)
                queryClient.setQueryData(replaysFolderQuery.queryKey, folder);
        },
    });
}
