import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { AdminPageFrame } from "@/features/admin/components/AdminPageFrame";
import { fetchAdminAnalyticsSummary } from "@/features/admin/slice/adminAnalyticsSlice";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnalyticsPanelState } from "./AnalyticsPanelState";

export default function AdminOverviewPage() {
    const { t, i18n } = useTranslation(["admin", "common"]);
    const dispatch = useAppDispatch();
    const report = useAppSelector((state) => state.adminAnalytics.summary);

    useDocumentTitle(
        t("common:documentTitle", { page: t("admin:overview.title") })
    );

    useEffect(() => {
        dispatch(fetchAdminAnalyticsSummary());
    }, [dispatch]);

    const retry = () => dispatch(fetchAdminAnalyticsSummary({ force: true }));
    const summary = report.data;
    const number = new Intl.NumberFormat(i18n.language);
    const percent = new Intl.NumberFormat(i18n.language, {
        style: "percent",
        maximumFractionDigits: 1,
    });
    const metrics = summary
        ? [
              {
                  label: t("admin:overview.totalLearners"),
                  value: number.format(summary.totalLearners),
              },
              {
                  label: t("admin:overview.activeLearners"),
                  value: number.format(summary.activeLearnersLast30Days),
              },
              {
                  label: t("admin:overview.roleReadiness"),
                  value: percent.format(summary.averageRoleReadiness / 100),
              },
              {
                  label: t("admin:overview.courseCompletion"),
                  value: percent.format(summary.courseCompletionRate / 100),
              },
          ]
        : [];

    return (
        <AdminPageFrame
            title={t("admin:overview.title")}
            description={t("admin:overview.subtitle")}
        >
            <AnalyticsPanelState
                status={report.status}
                hasData={summary?.totalLearners > 0}
                onRetry={retry}
                emptyMessage={
                    <span>
                        <span className="block font-medium text-foreground">
                            {t("admin:overview.emptyTitle")}
                        </span>
                        {t("admin:overview.emptyBody")}
                    </span>
                }
            >
                <section
                    aria-label={t("admin:overview.title")}
                    className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                    {metrics.map((metric) => (
                        <Card key={metric.label}>
                            <CardHeader>
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    {metric.label}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="type-h2 tabular-nums text-foreground">
                                    {metric.value}
                                </p>
                            </CardContent>
                        </Card>
                    ))}
                </section>
            </AnalyticsPanelState>
        </AdminPageFrame>
    );
}
