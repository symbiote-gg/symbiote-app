import { Tooltip, Typography } from "@/ui";

import styles from "./styles.module.css";

// The last folders tell paths apart, so the cut goes in the middle.
const KEPT_SEGMENTS = 2;

export interface FolderPathProps {
    path: string;
}

export function FolderPath({ path }: FolderPathProps) {
    const segments = path.split(/(?=[/\\])/);
    const head = segments.slice(0, -KEPT_SEGMENTS).join("");
    const tail = segments.slice(-KEPT_SEGMENTS).join("");

    return (
        <Tooltip
            content={path}
            className={styles.path}
            panelClassName={styles.pathTooltip}
        >
            {head && (
                <Typography as="span" mono truncate variant="tertiary">
                    {head}
                </Typography>
            )}
            <Typography as="span" mono noWrap className={styles.tail}>
                {tail}
            </Typography>
        </Tooltip>
    );
}
