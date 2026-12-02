import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import {
    fetchEnrolments,
    simulateCompletion,
} from "@/features/learning/slice/learningSlice";
import { useNotify } from "@/hooks/useNotify";
import { errorMessageKey } from "@/lib/apiError";
import { env } from "@/lib/env";
import { PATHS } from "@/lib/paths";

export default function EnrolmentsPage() {
    const { t } = useTranslation(["learning", "errors", "common"]);
    const dispatch = useAppDispatch();
    const notify = useNotify();
    const { enrolments, simulateInFlight, simulation } = useAppSelector(
        (state) => state.learning
    );

    useEffect(() => {
        dispatch(fetchEnrolments());
    }, [dispatch]);

    const isMockMode = env.igotMode === "mock";

    const handleSimulate = async (enrolmentId) => {
        const result = await dispatch(simulateCompletion(enrolmentId));
        if (simulateCompletion.rejected.match(result)) {
            const code = result.payload?.code;
            notify(
                "error",
                t(errorMessageKey(code), {
                    defaultValue: t("errors:codes.UNKNOWN"),
                }),
                "enrolments-simulate"
            );
        }
    };

    const statusLabel = (status, pct) => {
        if (status === "completed" || pct >= 100) {
            return t("learning:enrolments.statusCompleted");
        }
        if (status === "in_progress" || pct > 0) {
            return t("learning:enrolments.statusInProgress");
        }
        return t("learning:enrolments.statusEnrolled");
    };

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex flex-col gap-8 focus:outline-none"
        >
            <header className="flex flex-col gap-2">
                <h1 className="type-h1 text-foreground">
                    {t("learning:enrolments.title")}
                </h1>
                <p className="type-body text-muted-foreground">
                    {t("learning:enrolments.subtitle")}
                </p>
            </header>

            {simulation.status === "succeeded" && simulation.result?.updatedCompetency && (
                <div className="p-4 bg-muted/60 border border-border rounded-xl flex flex-wrap items-center justify-between gap-4">
                    <p className="text-sm font-medium text-foreground">
                        {t("learning:enrolments.simulatedSuccess", {
                            level: simulation.result.updatedCompetency.currentLevel,
                            competency:
                                simulation.result.updatedCompetency.competencyId,
                        })}
                    </p>
                    <Button asChild size="sm" variant="outline">
                        <Link to={PATHS.path}>
                            {t("learning:enrolments.viewPath")}
                        </Link>
                    </Button>
                </div>
            )}

            {enrolments.status === "failed" ? (
                <LoadErrorAlert
                    error={enrolments.error}
                    onRetry={() => dispatch(fetchEnrolments())}
                />
            ) : enrolments.status === "loading" && enrolments.items.length === 0 ? (
                <div className="flex justify-center items-center py-20">
                    <Spinner className="w-8 h-8 text-primary" />
                </div>
            ) : enrolments.items.length === 0 ? (
                <div className="text-center py-16 bg-card border border-border rounded-xl flex flex-col items-center gap-4">
                    <p className="text-muted-foreground">
                        {t("learning:enrolments.empty")}
                    </p>
                    <Button asChild>
                        <Link to={PATHS.courses}>
                            {t("learning:enrolments.exploreCourses")}
                        </Link>
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {enrolments.items.map((item) => {
                        const course = item.course || {};
                        const pct = item.progressPercent ?? 0;
                        const isCompleted =
                            item.status === "completed" || pct >= 100;
                        const isSimulating = Boolean(simulateInFlight[item.id]);

                        return (
                            <Card
                                key={item.id}
                                className="flex flex-col justify-between"
                            >
                                <CardHeader>
                                    <div className="flex justify-between items-start gap-2 mb-2">
                                        <Badge
                                            variant={
                                                isCompleted
                                                    ? "default"
                                                    : "secondary"
                                            }
                                        >
                                            {statusLabel(item.status, pct)}
                                        </Badge>
                                        <span className="text-xs text-muted-foreground">
                                            {pct}%
                                        </span>
                                    </div>
                                    <CardTitle className="text-lg">
                                        <Link
                                            to={PATHS.courseDetail.replace(
                                                ":id",
                                                course.id || item.courseId
                                            )}
                                            className="hover:underline text-foreground"
                                        >
                                            {course.title || item.courseId}
                                        </Link>
                                    </CardTitle>
                                    {course.provider && (
                                        <CardDescription>
                                            {course.provider}
                                        </CardDescription>
                                    )}
                                </CardHeader>

                                <CardContent className="space-y-4">
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-xs text-muted-foreground">
                                            <span>
                                                {t("learning:enrolments.progress")}
                                            </span>
                                            <span>{pct}%</span>
                                        </div>
                                        <Progress value={pct} className="h-2" />
                                    </div>
                                </CardContent>

                                <CardFooter className="flex justify-between items-center gap-2 pt-3 border-t border-border">
                                    <Button asChild variant="outline" size="sm">
                                        <Link
                                            to={PATHS.courseDetail.replace(
                                                ":id",
                                                course.id || item.courseId
                                            )}
                                        >
                                            {t("learning:courses.viewDetails")}
                                        </Link>
                                    </Button>

                                    {isMockMode && !isCompleted && (
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            disabled={isSimulating}
                                            aria-busy={
                                                isSimulating ? "true" : undefined
                                            }
                                            onClick={() => handleSimulate(item.id)}
                                        >
                                            {isSimulating
                                                ? t("learning:enrolments.simulating")
                                                : t(
                                                      "learning:enrolments.simulateCompletion"
                                                  )}
                                        </Button>
                                    )}
                                </CardFooter>
                            </Card>
                        );
                    })}
                </div>
            )}
        </main>
    );
}
