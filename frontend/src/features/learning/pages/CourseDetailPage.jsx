import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { CheckCircleIcon, ExternalLinkIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
    enrolInCourse,
    fetchCourse,
    fetchEnrolments,
} from "@/features/learning/slice/learningSlice";
import { useNotify } from "@/hooks/useNotify";
import { errorMessageKey } from "@/lib/apiError";
import { PATHS } from "@/lib/paths";
import { safeExternalUrl } from "@/lib/safeUrl";

export default function CourseDetailPage() {
    const { id } = useParams();
    const { t } = useTranslation(["learning", "errors", "common"]);
    const dispatch = useAppDispatch();
    const notify = useNotify();
    const { currentCourse, enrolments, enrolInFlight } = useAppSelector(
        (state) => state.learning
    );

    useEffect(() => {
        if (id) {
            dispatch(fetchCourse(id));
            dispatch(fetchEnrolments());
        }
    }, [dispatch, id]);

    const course = currentCourse.item;
    const isEnrolled = enrolments.items.some(
        (e) => e.courseId === id || e.course?.id === id
    );
    const isInFlight = Boolean(id && enrolInFlight[id]);

    const handleEnrol = async () => {
        if (!id || isInFlight) return;
        const result = await dispatch(enrolInCourse(id));
        if (enrolInCourse.rejected.match(result)) {
            const code = result.payload?.code;
            notify(
                "error",
                t(errorMessageKey(code), {
                    defaultValue: t("errors:codes.UNKNOWN"),
                }),
                "course-detail-enrol"
            );
        } else if (enrolInCourse.fulfilled.match(result)) {
            notify(
                "success",
                t("learning:courseDetail.enrolSuccess"),
                "course-detail-enrol"
            );
        }
    };

    if (currentCourse.status === "failed") {
        return (
            <main id="main-content" tabIndex={-1} className="max-w-4xl">
                <LoadErrorAlert
                    error={currentCourse.error}
                    onRetry={() => id && dispatch(fetchCourse(id))}
                />
            </main>
        );
    }

    if (currentCourse.status === "loading" || !course) {
        return (
            <div className="flex justify-center items-center py-20">
                <Spinner className="w-8 h-8 text-primary" />
            </div>
        );
    }

    const safeCourseUrl = safeExternalUrl(course.url);

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex flex-col gap-8 max-w-4xl focus:outline-none"
        >
            <div>
                <Button asChild variant="ghost" size="sm" className="mb-4">
                    <Link to={PATHS.courses}>
                        {t("learning:courseDetail.backToCourses")}
                    </Link>
                </Button>

                <div className="flex flex-wrap items-center gap-3 mb-2">
                    <Badge
                        variant={
                            course.source === "tpac" ? "default" : "secondary"
                        }
                    >
                        {course.provider}
                    </Badge>
                    <Badge variant="outline">{course.domain}</Badge>
                    <Badge variant="outline">{course.competencyId}</Badge>
                </div>

                <h1 className="type-h1 text-foreground mb-2">{course.title}</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 flex flex-col gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>{t("learning:courseDetail.title")}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="type-body text-foreground leading-relaxed">
                                {course.description}
                            </p>
                            <div className="p-3 rounded-lg bg-muted/50 border border-border">
                                <p className="text-xs font-medium text-muted-foreground mb-1">
                                    {t("learning:courseDetail.recommendationReason")}
                                </p>
                                <p className="text-sm text-foreground">
                                    {t(
                                        "learning:courseDetail.recommendationFallback",
                                        {
                                            competency: course.competencyId,
                                            level: course.targetLevel,
                                        }
                                    )}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {course.curriculum?.length > 0 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>
                                    {t("learning:courseDetail.curriculum")}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ul className="list-disc pl-5 space-y-2 text-sm text-foreground">
                                    {course.curriculum.map((topic, index) => (
                                        <li key={index}>{topic}</li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                {t("learning:courseDetail.metadataTitle")}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4 text-sm">
                            <div>
                                <span className="text-muted-foreground block text-xs">
                                    {t("learning:courseDetail.provider")}
                                </span>
                                <span className="font-medium text-foreground">
                                    {course.provider}
                                </span>
                            </div>

                            <div>
                                <span className="text-muted-foreground block text-xs">
                                    {t("learning:courseDetail.duration")}
                                </span>
                                <span className="font-medium text-foreground">
                                    {t("learning:courses.duration", {
                                        hours: course.durationHours,
                                    })}
                                </span>
                            </div>

                            <div>
                                <span className="text-muted-foreground block text-xs">
                                    {t("learning:courseDetail.competency")}
                                </span>
                                <span className="font-medium text-foreground">
                                    {course.competencyId}
                                </span>
                            </div>

                            <div>
                                <span className="text-muted-foreground block text-xs">
                                    {t("learning:courseDetail.targetLevel")}
                                </span>
                                <span className="font-medium text-foreground">
                                    {t("learning:courseDetail.levelValue", {
                                        level: course.targetLevel,
                                    })}
                                </span>
                            </div>

                            <div className="pt-4 border-t border-border flex flex-col gap-3">
                                <Button
                                    className="w-full"
                                    disabled={isEnrolled || isInFlight}
                                    aria-busy={isInFlight ? "true" : undefined}
                                    onClick={handleEnrol}
                                >
                                    {isInFlight ? (
                                        t("learning:courses.enrolling")
                                    ) : isEnrolled ? (
                                        <span className="flex items-center gap-1">
                                            <CheckCircleIcon className="w-4 h-4" />
                                            <span>
                                                {t(
                                                    "learning:courseDetail.alreadyEnrolled"
                                                )}
                                            </span>
                                        </span>
                                    ) : (
                                        t("learning:courseDetail.enrolNow")
                                    )}
                                </Button>

                                {safeCourseUrl && (
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full"
                                    >
                                        <a
                                            href={safeCourseUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <span className="flex items-center gap-2">
                                                <span>
                                                    {t(
                                                        "learning:courseDetail.openIgot"
                                                    )}
                                                </span>
                                                <ExternalLinkIcon className="w-3.5 h-3.5" />
                                            </span>
                                        </a>
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </main>
    );
}
