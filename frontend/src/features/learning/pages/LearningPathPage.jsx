import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { ClockIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { fetchLearningPath } from "@/features/learning/slice/learningSlice";
import { PATHS } from "@/lib/paths";

export default function LearningPathPage() {
    const { t } = useTranslation(["learning", "common"]);
    const dispatch = useAppDispatch();
    const { learningPath } = useAppSelector((state) => state.learning);

    useEffect(() => {
        dispatch(fetchLearningPath());
    }, [dispatch]);

    const path = learningPath.data;
    const stages = path?.stages ?? [];

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex flex-col gap-8 focus:outline-none max-w-5xl"
        >
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <h1 className="type-h1 text-foreground">
                        {t("learning:path.title")}
                    </h1>
                    <p className="type-body text-muted-foreground">
                        {t("learning:path.subtitle")}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {typeof path?.readinessScore === "number" && (
                        <Badge variant="default" className="px-3 py-1.5 text-xs">
                            {t("learning:path.readiness", {
                                score: path.readinessScore,
                            })}
                        </Badge>
                    )}
                    {typeof path?.totalHours === "number" && (
                        <Badge variant="outline" className="px-3 py-1.5 text-xs">
                            {t("learning:path.totalHours", {
                                hours: path.totalHours,
                            })}
                        </Badge>
                    )}
                    <Button asChild size="sm" variant="outline">
                        <Link to={PATHS.courses}>
                            {t("learning:path.browseCatalogue")}
                        </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                        <Link to={PATHS.enrolments}>
                            {t("learning:path.myEnrolments")}
                        </Link>
                    </Button>
                </div>
            </header>

            {learningPath.status === "failed" ? (
                <LoadErrorAlert
                    error={learningPath.error}
                    onRetry={() => dispatch(fetchLearningPath())}
                />
            ) : learningPath.status === "loading" && !path ? (
                <div className="flex justify-center items-center py-20">
                    <Spinner className="w-8 h-8 text-primary" />
                </div>
            ) : stages.length === 0 ? (
                <div className="text-center py-16 bg-card border border-border rounded-xl">
                    <p className="text-muted-foreground">
                        {t("learning:path.empty")}
                    </p>
                </div>
            ) : (
                <div className="space-y-8">
                    {stages.map((stage) => (
                        <section key={stage.stage} className="space-y-4">
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <div>
                                    <h2 className="type-h2 text-lg font-semibold text-foreground flex items-center gap-2">
                                        <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                                            {stage.stage}
                                        </span>
                                        <span>{stage.name}</span>
                                    </h2>
                                    {stage.description && (
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {stage.description}
                                        </p>
                                    )}
                                </div>
                                <span className="text-xs text-muted-foreground font-medium">
                                    {t("learning:path.stageHours", {
                                        hours: stage.estimatedHours,
                                    })}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {(stage.courses ?? []).map((course) => (
                                    <Card
                                        key={course.id}
                                        className="flex flex-col justify-between"
                                    >
                                        <CardHeader className="pb-2">
                                            <div className="flex justify-between items-start gap-2 mb-1">
                                                <Badge variant="secondary">
                                                    {course.provider}
                                                </Badge>
                                                <Badge variant="outline">
                                                    {course.competencyId}
                                                </Badge>
                                            </div>
                                            <CardTitle className="text-base line-clamp-2">
                                                <Link
                                                    to={PATHS.courseDetail.replace(
                                                        ":id",
                                                        course.id
                                                    )}
                                                    className="hover:underline text-foreground"
                                                >
                                                    {course.title}
                                                </Link>
                                            </CardTitle>
                                        </CardHeader>

                                        <CardContent className="space-y-3">
                                            {course.aiReason && (
                                                <p className="text-xs text-muted-foreground line-clamp-3">
                                                    {course.aiReason}
                                                </p>
                                            )}
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <span className="flex items-center gap-1">
                                                    <ClockIcon className="w-3.5 h-3.5" />
                                                    {t(
                                                        "learning:courses.duration",
                                                        {
                                                            hours: course.durationHours,
                                                        }
                                                    )}
                                                </span>
                                                <span>
                                                    {t(
                                                        "learning:courses.targetLevel",
                                                        {
                                                            level: course.targetLevel,
                                                        }
                                                    )}
                                                </span>
                                            </div>
                                            <Button
                                                asChild
                                                variant="outline"
                                                size="sm"
                                                className="w-full"
                                            >
                                                <Link
                                                    to={PATHS.courseDetail.replace(
                                                        ":id",
                                                        course.id
                                                    )}
                                                >
                                                    {t(
                                                        "learning:path.startCourse"
                                                    )}
                                                </Link>
                                            </Button>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </main>
    );
}
