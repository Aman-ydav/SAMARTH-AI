import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { AdminPageFrame } from "@/features/admin/components/AdminPageFrame";
import { fetchAdminAnalyticsDepartments } from "@/features/admin/slice/adminAnalyticsSlice";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { Progress } from "@/components/ui/progress";
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { AnalyticsPanelState } from "./AnalyticsPanelState";

export default function AdminDepartmentsPage() {
    const { t, i18n } = useTranslation(["admin", "common"]);
    const dispatch = useAppDispatch();
    const report = useAppSelector((state) => state.adminAnalytics.departments);

    useDocumentTitle(
        t("common:documentTitle", {
            page: t("admin:analytics.departments.title"),
        })
    );

    useEffect(() => {
        dispatch(fetchAdminAnalyticsDepartments());
    }, [dispatch]);

    const retry = () =>
        dispatch(fetchAdminAnalyticsDepartments({ force: true }));
    const formatter = new Intl.NumberFormat(i18n.language);
    const departments = report.data ?? [];
    const emptyMessage = (
        <span>
            <span className="block font-medium text-foreground">
                {t("admin:analytics.departments.emptyTitle")}
            </span>
            {t("admin:analytics.departments.emptyBody")}
        </span>
    );

    return (
        <AdminPageFrame
            title={t("admin:analytics.departments.title")}
            description={t("admin:analytics.departments.subtitle")}
        >
            <AnalyticsPanelState
                status={report.status}
                hasData={departments.length > 0}
                onRetry={retry}
                emptyMessage={emptyMessage}
            >
                <Table>
                    <TableCaption>
                        {t("admin:analytics.departments.tableCaption")}
                    </TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>
                                {t("admin:analytics.departments.department")}
                            </TableHead>
                            <TableHead className="text-right">
                                {t("admin:analytics.departments.learners")}
                            </TableHead>
                            <TableHead>
                                {t("admin:analytics.departments.readiness")}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {departments.map((department) => (
                            <TableRow key={department.department}>
                                <TableHead scope="row" className="text-foreground">
                                    {department.department}
                                </TableHead>
                                <TableCell className="text-right">
                                    {formatter.format(department.learnerCount)}
                                </TableCell>
                                <TableCell>
                                    <div className="flex min-w-36 items-center gap-3">
                                        <Progress
                                            value={department.averageReadiness}
                                            aria-label={t(
                                                "admin:analytics.departments.progressLabel",
                                                {
                                                    department:
                                                        department.department,
                                                    value: department.averageReadiness,
                                                }
                                            )}
                                        />
                                        <span className="min-w-12 text-right tabular-nums">
                                            {formatter.format(
                                                department.averageReadiness
                                            )}
                                            %
                                        </span>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </AnalyticsPanelState>
        </AdminPageFrame>
    );
}
