import { useTranslation } from "react-i18next";
import { ChartErrorBoundary } from "@/components/charts/ChartErrorBoundary";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
    Line,
    LineChart,
    XAxis,
    YAxis,
} from "@/components/ui/chart";
import { AnalyticsPanelState } from "./AnalyticsPanelState";
import { AnalyticsChartCard } from "./AnalyticsChartCard";

export function TopGapsChart({ gaps = [], status, onRetry }) {
    const { t } = useTranslation("admin");
    const config = {
        learners: {
            label: t("analytics.gaps.learners"),
            color: "var(--chart-1)",
        },
    };
    const chartData = gaps.map((gap) => ({
        competency: gap.name,
        learners: gap.learnerCountBelowRequired,
    }));
    const chartDescription = t("analytics.gaps.aria", {
        count: chartData.length,
    });
    const fallback = <p role="alert">{t("analytics.error")}</p>;

    return (
        <AnalyticsChartCard
            title={t("analytics.gaps.title")}
            description={t("analytics.gaps.description")}
        >
            <AnalyticsPanelState
                status={status}
                hasData={gaps.length > 0}
                onRetry={onRetry}
                emptyMessage={t("analytics.gaps.empty")}
            >
                <ChartErrorBoundary fallback={fallback}>
                    <div
                        role="img"
                        aria-label={chartDescription}
                        className="w-full"
                    >
                        <ChartContainer
                            config={config}
                            className="h-72 min-h-72 w-full aspect-auto"
                        >
                            <BarChart
                                data={chartData}
                                layout="vertical"
                                margin={{ left: 8, right: 12 }}
                            >
                                <CartesianGrid horizontal={false} />
                                <XAxis type="number" allowDecimals={false} />
                                <YAxis
                                    type="category"
                                    dataKey="competency"
                                    width={130}
                                />
                                <ChartTooltip
                                    content={<ChartTooltipContent />}
                                />
                                <Bar
                                    dataKey="learners"
                                    fill="var(--color-learners)"
                                    radius={4}
                                    isAnimationActive={false}
                                />
                            </BarChart>
                        </ChartContainer>
                    </div>
                    <table className="sr-only">
                        <caption>{chartDescription}</caption>
                        <thead>
                            <tr>
                                <th scope="col">
                                    {t("analytics.gaps.competency")}
                                </th>
                                <th scope="col">
                                    {t("analytics.gaps.learners")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {gaps.map((gap) => (
                                <tr key={gap.competencyId}>
                                    <th scope="row">{gap.name}</th>
                                    <td>{gap.learnerCountBelowRequired}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </ChartErrorBoundary>
            </AnalyticsPanelState>
        </AnalyticsChartCard>
    );
}

export function TrainingEffectivenessChart({ buckets = [], status, onRetry }) {
    const { t } = useTranslation("admin");
    const localizedBuckets = buckets.map((bucket) => ({
        ...bucket,
        bucket:
            [30, 60, 90].includes(bucket.days)
                ? t(`analytics.effectiveness.periods.${bucket.days}`)
                : bucket.bucket,
    }));
    const config = {
        averageLevelChange: {
            label: t("analytics.effectiveness.averageChange"),
            color: "var(--chart-2)",
        },
    };
    const description = t("analytics.effectiveness.aria");
    const fallback = <p role="alert">{t("analytics.error")}</p>;

    return (
        <AnalyticsChartCard
            title={t("analytics.effectiveness.title")}
            description={t("analytics.effectiveness.description")}
        >
            <AnalyticsPanelState
                status={status}
                hasData={buckets.some((bucket) => bucket.eventCount > 0)}
                onRetry={onRetry}
                emptyMessage={t("analytics.effectiveness.empty")}
            >
                <ChartErrorBoundary fallback={fallback}>
                    <div
                        role="img"
                        aria-label={description}
                        className="w-full"
                    >
                        <ChartContainer
                            config={config}
                            className="h-72 min-h-72 w-full aspect-auto"
                        >
                            <LineChart
                                data={localizedBuckets}
                                margin={{ left: 8, right: 12 }}
                            >
                                <CartesianGrid vertical={false} />
                                <XAxis dataKey="bucket" />
                                <YAxis
                                    allowDecimals
                                    domain={["auto", "auto"]}
                                />
                                <ChartTooltip
                                    content={<ChartTooltipContent />}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="averageLevelChange"
                                    stroke="var(--color-averageLevelChange)"
                                    strokeWidth={2}
                                    dot
                                    isAnimationActive={false}
                                />
                            </LineChart>
                        </ChartContainer>
                    </div>
                    <table className="sr-only">
                        <caption>{description}</caption>
                        <thead>
                            <tr>
                                <th scope="col">
                                    {t("analytics.effectiveness.period")}
                                </th>
                                <th scope="col">
                                    {t("analytics.effectiveness.averageChange")}
                                </th>
                                <th scope="col">
                                    {t("analytics.effectiveness.events")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {localizedBuckets.map((bucket) => (
                                <tr key={bucket.bucket}>
                                    <th scope="row">{bucket.bucket}</th>
                                    <td>{bucket.averageLevelChange}</td>
                                    <td>{bucket.eventCount}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </ChartErrorBoundary>
            </AnalyticsPanelState>
        </AnalyticsChartCard>
    );
}
