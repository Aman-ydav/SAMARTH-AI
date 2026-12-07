import { useTranslation } from "react-i18next";
import { AnalyticsChartCard } from "./AnalyticsChartCard";
import { AnalyticsPanelState } from "./AnalyticsPanelState";

export function CompetencyHeatmap({ rows = [], status, onRetry }) {
    const { t } = useTranslation("admin");
    const departments = [...new Set(rows.map((row) => row.department))].sort();
    const competencies = [
        ...new Set(rows.map((row) => row.competencyId)),
    ].sort();
    const levels = new Map(
        rows.map((row) => [`${row.department}:${row.competencyId}`, row])
    );
    const description = t("analytics.heatmap.aria", {
        departments: departments.length,
        competencies: competencies.length,
    });

    return (
        <AnalyticsChartCard
            title={t("analytics.heatmap.title")}
            description={t("analytics.heatmap.description")}
        >
            <AnalyticsPanelState
                status={status}
                hasData={rows.length > 0}
                onRetry={onRetry}
                emptyMessage={t("analytics.heatmap.empty")}
            >
                <div className="overflow-x-auto">
                    <div
                        role="img"
                        aria-label={description}
                        className="grid min-w-[48rem] gap-1"
                        style={{
                            gridTemplateColumns: `minmax(9rem, 1.4fr) repeat(${competencies.length}, minmax(4rem, 1fr))`,
                        }}
                    >
                        <div aria-hidden="true" />
                        {competencies.map((competency) => (
                            <div
                                key={competency}
                                className="truncate px-1 py-2 text-center text-xs font-medium text-muted-foreground"
                                title={competency}
                            >
                                {competency}
                            </div>
                        ))}
                        {departments.map((department) => (
                            <div key={department} className="contents">
                                <div className="flex items-center px-2 py-2 text-sm font-medium">
                                    {department}
                                </div>
                                {competencies.map((competency) => {
                                    const row = levels.get(
                                        `${department}:${competency}`
                                    );
                                    const level = row?.averageLevel;
                                    const mix = Math.round(
                                        (Math.max(0, Math.min(5, level ?? 0)) /
                                            5) *
                                            25
                                    );
                                    return (
                                        <div
                                            key={`${department}:${competency}`}
                                            className="rounded border border-border px-2 py-2 text-center text-sm tabular-nums text-foreground"
                                            style={{
                                                backgroundColor: `color-mix(in oklch, var(--chart-1) ${mix}%, var(--card))`,
                                            }}
                                            title={
                                                row
                                                    ? t(
                                                          "analytics.heatmap.averageLevel"
                                                      )
                                                    : undefined
                                            }
                                        >
                                            {row ? level.toFixed(1) : "—"}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>
                <table className="sr-only">
                    <caption>{description}</caption>
                    <thead>
                        <tr>
                            <th scope="col">
                                {t("analytics.heatmap.department")}
                            </th>
                            {competencies.map((competency) => (
                                <th scope="col" key={competency}>
                                    {competency}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {departments.map((department) => (
                            <tr key={department}>
                                <th scope="row">{department}</th>
                                {competencies.map((competency) => (
                                    <td key={`${department}:${competency}`}>
                                        {levels.get(
                                            `${department}:${competency}`
                                        )?.averageLevel ?? "—"}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </AnalyticsPanelState>
        </AnalyticsChartCard>
    );
}
