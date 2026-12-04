import classNames from "classnames";
import type { ReactNode } from "react";

import { useDismiss } from "@/hooks/useDismiss";
import { Popover, type PopoverPlacement } from "../popover";

import styles from "./styles.module.css";

export interface DropdownProps {
    open: boolean;
    anchor: HTMLElement | null;
    placement?: Extract<PopoverPlacement, "bottom-start" | "bottom-end">;
    id?: string;
    role?: string;
    "aria-label"?: string;
    className?: string;
    children: ReactNode;
    onClose: () => void;
}

export function Dropdown({
    open,
    anchor,
    placement = "bottom-start",
    id,
    role = "dialog",
    "aria-label": ariaLabel,
    className,
    children,
    onClose,
}: DropdownProps) {
    useDismiss(open, anchor, onClose);

    if (!open) return null;

    return (
        <Popover
            anchor={anchor}
            placement={placement}
            bare
            id={id}
            role={role}
            aria-label={ariaLabel}
            className={classNames(styles.root, className)}
        >
            {children}
        </Popover>
    );
}
