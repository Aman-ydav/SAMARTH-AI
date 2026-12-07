import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { AdminPageFrame } from "@/features/admin/components/AdminPageFrame";
import {
    fetchAdminAnalyticsEffectiveness,
    fetchAdminAnalyticsHeatmap,
    fetchAdminAnalyticsTopGaps,
} from "@/features/admin/slice/adminAnalyticsSlice";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
    TopGapsChart,
    TrainingEffectivenessChart,
} from "./AnalyticsCharts";
import { CompetencyHeatmap } from "./CompetencyHeatmap";

export default function AdminAnalyticsPage() {
    const { t } = useTranslation(["admin", "common"]);
    const dispatch = useAppDispatch();
    const heatmap = useAppSelector((state) => state.adminAnalytics.heatmap);
    const gaps = useAppSelector((state) => state.adminAnalytics.topGaps);
    const effectiveness = useAppSelector(
        (state) => state.adminAnalytics.effectiveness
    );

    useDocumentTitle(
        t("common:documentTitle", { page: t("admin:analytics.title") })
    );

    useEffect(() => {
        dispatch(fetchAdminAnalyticsHeatmap());
        dispatch(fetchAdminAnalyticsTopGaps());
        dispatch(fetchAdminAnalyticsEffectiveness());
    }, [dispatch]);

    return (
        <AdminPageFrame
            title={t("admin:analytics.title")}
            description={t("admin:analytics.subtitle")}
        >
            <div className="grid gap-6">
                <CompetencyHeatmap
                    rows={heatmap.data ?? []}
                    status={heatmap.status}
                    onRetry={() =>
                        dispatch(fetchAdminAnalyticsHeatmap({ force: true }))
                    }
                />
                <div className="grid gap-6 xl:grid-cols-2">
                    <TopGapsChart
                        gaps={gaps.data ?? []}
                        status={gaps.status}
                        onRetry={() =>
                            dispatch(
                                fetchAdminAnalyticsTopGaps({ force: true })
                            )
                        }
                    />
                    <TrainingEffectivenessChart
                        buckets={effectiveness.data ?? []}
                        status={effectiveness.status}
                        onRetry={() =>
                            dispatch(
                                fetchAdminAnalyticsEffectiveness({
                                    force: true,
                                })
                            )
                        }
                    />
                </div>
            </div>
        </AdminPageFrame>
    );
}
