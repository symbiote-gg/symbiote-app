import { useEffect, useState } from "react";

import { type Emoticons, loadEmoticons } from "@/utils/timeline/emoticons";

/** The emoticon lookup, or null while it loads. */
export function useEmoticons() {
    const [emoticons, setEmoticons] = useState<Emoticons | null>(null);

    useEffect(() => {
        let live = true;
        loadEmoticons().then((loaded) => live && setEmoticons(loaded));
        return () => {
            live = false;
        };
    }, []);

    return emoticons;
}
