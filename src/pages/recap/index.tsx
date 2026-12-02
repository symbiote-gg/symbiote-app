import { useQuery } from "@tanstack/react-query";
import { Redirect, useParams } from "wouter";

import { weeklyRecapQuery } from "@/api/queries";
import { Page } from "@/components";
import { useLastCompletedWeek } from "@/hooks/useLastCompletedWeek";
import { useMarkRecapSeen } from "@/hooks/useRecapSeen";
import { parseWeek } from "@/utils/week";
import { RecapHeader } from "./header";
import { BestsCard, HeroesCard, PlayersCard, RolesCard } from "./lists";
import {
    BestsCardSkeleton,
    HeroesCardSkeleton,
    PlayersCardSkeleton,
    RolesCardSkeleton,
} from "./skeleton";

export function Recap() {
    const { week: param } = useParams<{ week?: string }>();
    const latest = useLastCompletedWeek();
    const week = parseWeek(param);

    if (param !== undefined && (!week || week > latest)) {
        return <Redirect to="/recap" replace />;
    }

    return <RecapWeek week={week ?? latest} latest={latest} />;
}

interface RecapWeekProps {
    week: string;
    latest: string;
}

function RecapWeek({ week, latest }: RecapWeekProps) {
    const { data, error } = useQuery(weeklyRecapQuery(week));
    useMarkRecapSeen(latest);

    const played = !!data && data.record.games.length > 0;

    return (
        <Page>
            <RecapHeader
                week={week}
                latest={latest}
                recap={data}
                error={error}
            />
            {data && played && (
                <>
                    <BestsCard recap={data} />
                    <RolesCard recap={data} />
                    <HeroesCard recap={data} />
                    <PlayersCard recap={data} />
                </>
            )}
            {!data && !error && (
                <>
                    <BestsCardSkeleton />
                    <RolesCardSkeleton />
                    <HeroesCardSkeleton />
                    <PlayersCardSkeleton />
                </>
            )}
        </Page>
    );
}
