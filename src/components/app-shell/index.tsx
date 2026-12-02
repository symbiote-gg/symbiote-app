import { useQuery } from "@tanstack/react-query";
import classNames from "classnames";
import {
    CalendarDays,
    Clapperboard,
    Crown,
    House,
    Info,
    Settings,
    UserRound,
} from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useRef } from "react";
import { useTranslations } from "use-intl";
import { Link, useLocation } from "wouter";

import { playedWeeksQuery } from "@/api/queries";
import { SymbioteLogo, SymbioteWordmark } from "@/assets";
import { useLastCompletedWeek } from "@/hooks/useLastCompletedWeek";
import { usePrefetchRecap } from "@/hooks/usePrefetchRecap";
import { useRecapSeen } from "@/hooks/useRecapSeen";
import { Chip, Tooltip } from "@/ui";
import { IngestProgress } from "../ingest-progress";

import styles from "./styles.module.css";

const NAV = [
    { key: "home", href: "/", Icon: House },
    { key: "replays", href: "/replays", Icon: Clapperboard },
    { key: "heroes", href: "/heroes", Icon: Crown },
    { key: "profile", href: "/profile", Icon: UserRound },
] as const;

const RECAP_HREF = "/recap";

const UTILITY = [
    { key: "about", href: "/about", Icon: Info },
    { key: "settings", href: "/settings", Icon: Settings },
] as const;

const isActive = (location: string, href: string) =>
    href === "/"
        ? location === "/"
        : location === href || location.startsWith(`${href}/`);

type NavLinkProps = ComponentProps<typeof Link> & {
    href: string;
    active: boolean;
};

function NavLink({ active, className, ...rest }: NavLinkProps) {
    return (
        <Link
            {...rest}
            className={classNames(styles.link, className, {
                [styles.active]: active,
            })}
        />
    );
}

function RecapNavLink({ active }: { active: boolean }) {
    const t = useTranslations("nav");
    const week = useLastCompletedWeek();
    const seen = useRecapSeen(week);
    const prefetch = usePrefetchRecap(week);
    const { data: playedWeeks } = useQuery(playedWeeksQuery());

    const fresh = !seen && !!playedWeeks?.includes(week);

    return (
        <NavLink href={RECAP_HREF} active={active} {...prefetch}>
            <CalendarDays className={styles.icon} />
            {t("recap")}
            {fresh && (
                <Chip size="sm" tone="win" uppercase>
                    {t("new")}
                </Chip>
            )}
        </NavLink>
    );
}

export function AppShell({ children }: { children: ReactNode }) {
    const t = useTranslations("nav");
    const [location] = useLocation();
    const main = useRef<HTMLElement>(null);

    const page = location.split("/").slice(0, 3).join("/");

    useEffect(() => {
        main.current?.scrollTo({ top: 0 });
    }, [page]);

    return (
        <div className={styles.root}>
            <header className={styles.header}>
                <Link href="/" className={styles.brand}>
                    <SymbioteLogo className={styles.logo} />
                    <SymbioteWordmark className={styles.wordmark} />
                </Link>
                <nav className={styles.group}>
                    {NAV.map(({ key, href, Icon }) => (
                        <NavLink
                            key={key}
                            href={href}
                            active={isActive(location, href)}
                        >
                            <Icon className={styles.icon} />
                            {t(key)}
                        </NavLink>
                    ))}
                    <RecapNavLink active={isActive(location, RECAP_HREF)} />
                </nav>
                <div className={styles.end}>
                    <IngestProgress />
                    <div className={styles.group}>
                        {UTILITY.map(({ key, href, Icon }) => (
                            <Tooltip
                                key={key}
                                content={t(key)}
                                placement="bottom"
                            >
                                <NavLink
                                    href={href}
                                    aria-label={t(key)}
                                    active={location === href}
                                    className={styles.iconLink}
                                >
                                    <Icon className={styles.icon} />
                                </NavLink>
                            </Tooltip>
                        ))}
                    </div>
                </div>
            </header>
            <main ref={main} className={styles.content}>
                {children}
            </main>
        </div>
    );
}
