import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { portraitSrc } from "@/utils/portraits";
import {
    type BuildKey,
    type HeroDetail,
    getHeroDetail,
    getHeroList,
    getRandomBuild,
} from "../heroes";
import type { ReplayFilters } from "../replays";
import { type ScoreScope, getHeroForm } from "../stats";
import { queryKeys } from "./keys";
import { preloadImage } from "./preload";

const headerArt = (hero: HeroDetail) =>
    [
        hero.banner && `/game/heroportraits/${hero.banner}`,
        hero.portrait && portraitSrc(hero.portrait, "xl"),
        hero.bestGame?.loadingScreen &&
            `/game/loadingscreens/${hero.bestGame.loadingScreen}`,
        hero.lastGame?.loadingScreen &&
            `/game/loadingscreens/${hero.lastGame.loadingScreen}`,
    ].filter((src): src is string => !!src);

export const heroDetailQuery = (heroId: number, scope: ScoreScope) =>
    queryOptions({
        queryKey: [...queryKeys.stats, "heroes", "detail", heroId, scope],
        // Another scope keeps the page up until its own stats come, but another
        // hero never shows the last one's.
        placeholderData: (previous) =>
            previous?.heroId === heroId ? previous : undefined,
        // Resolve with the header art decoded, so the page doesn't paint before it.
        queryFn: async () => {
            const hero = await getHeroDetail(heroId, scope);
            if (hero) await Promise.all(headerArt(hero).map(preloadImage));
            return hero;
        },
    });

const HERO_FORM_HERO_ID = queryKeys.stats.length + 2;

export const heroFormQuery = (heroId: number, scope: ScoreScope) =>
    queryOptions({
        queryKey: [...queryKeys.stats, "heroes", "form", heroId, scope],
        gcTime: Infinity,
        // The windows end at the hero's last game, so only a new game moves them.
        staleTime: 60 * 60 * 1000,
        // Another scope morphs from the shape on screen, but another hero never
        // shows the last one's.
        placeholderData: (previous, query) =>
            query?.queryKey[HERO_FORM_HERO_ID] === heroId
                ? previous
                : undefined,
        queryFn: () => getHeroForm(heroId, scope),
    });

export const heroListQuery = (filters: ReplayFilters) =>
    queryOptions({
        queryKey: [...queryKeys.stats, "heroes", "list", filters],
        placeholderData: keepPreviousData,
        queryFn: () => getHeroList(filters),
    });

/** Each `roll` draws another build than `exclude`, the one shown before it. */
export const randomBuildQuery = (
    heroId: number,
    scope: ScoreScope,
    roll: number,
    exclude: BuildKey | null,
) =>
    queryOptions({
        queryKey: [...queryKeys.randomBuilds, heroId, scope, roll],
        placeholderData: keepPreviousData,
        // Each mount draws its own roll, so past ones are never read again.
        gcTime: 0,
        queryFn: () => getRandomBuild(heroId, scope, exclude),
    });
