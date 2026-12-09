import classNames from "classnames";
import type { ComponentProps } from "react";

import {
    type ButtonSize,
    type ButtonVariant,
    buttonClassName,
} from "./class-names";

import styles from "./styles.module.css";

export interface ButtonProps extends ComponentProps<"button"> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** Ignores clicks without the disabled fade, for work already running. */
    loading?: boolean;
}

export function Button({
    variant = "primary",
    size = "md",
    loading,
    className,
    onClick,
    ...rest
}: ButtonProps) {
    return (
        <button
            className={classNames(className, buttonClassName(variant, size), {
                [styles.loading]: loading,
            })}
            aria-busy={loading || undefined}
            onClick={loading ? undefined : onClick}
            {...rest}
        />
    );
}
