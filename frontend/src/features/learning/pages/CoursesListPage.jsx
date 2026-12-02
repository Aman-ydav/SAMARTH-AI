import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { CheckCircleIcon, ClockIcon } from "@/components/icons";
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
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
    enrolInCourse,
    fetchCourses,
    fetchEnrolments,
} from "@/features/learning/slice/learningSlice";
import { useNotify } from "@/hooks/useNotify";
import { errorMessageKey } from "@/lib/apiError";
import { PATHS } from "@/lib/paths";

export default function CoursesListPage() {
    const { t } = useTranslation(["learning", "errors", "common"]);
    const dispatch = useAppDispatch();
    const notify = useNotify();
    const { courses, enrolments, enrolInFlight } = useAppSelector(
        (state) => state.learning
    );

    const [search, setSearch] = useState("");
    const [domain, setDomain] = useState("");
    const [source, setSource] = useState("");

    useEffect(() => {
        dispatch(
            fetchCourses({
                search: search || undefined,
                domain: domain || undefined,
                source: source || undefined,
            })
        );
    }, [dispatch, search, domain, source]);

    useEffect(() => {
        dispatch(fetchEnrolments());
    }, [dispatch]);

    const enrolledIds = new Set(
        enrolments.items.map((e) => e.courseId || e.course?.id)
    );

    const handleEnrol = async (courseId) => {
        const result = await dispatch(enrolInCourse(courseId));
        if (enrolInCourse.rejected.match(result)) {
            const code = result.payload?.code;
            notify(
                "error",
                t(errorMessageKey(code), {
                    defaultValue: t("errors:codes.UNKNOWN"),
                }),
                "courses-enrol"
            );
        } else if (enrolInCourse.fulfilled.match(result)) {
            notify("success", t("learning:courseDetail.enrolSuccess"), "courses-enrol");
        }
    };

    const retry = () => {
        dispatch(
            fetchCourses({
                search: search || undefined,
                domain: domain || undefined,
                source: source || undefined,
            })
        );
    };

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex flex-col gap-8 focus:outline-none"
        >
            <header className="flex flex-col gap-2">
                <h1 className="type-h1 text-foreground">
                    {t("learning:courses.title")}
                </h1>
                <p className="type-body text-muted-foreground">
                    {t("learning:courses.subtitle")}
                </p>
            </header>

            <div className="flex flex-wrap items-center gap-4 bg-card p-4 rounded-xl border border-border">
                <div className="flex-1 min-w-60">
                    <Input
                        type="search"
                        placeholder={t("learning:courses.searchPlaceholder")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        aria-label={t("learning:courses.domainLabel")}
                        value={domain}
                        onChange={(e) => setDomain(e.target.value)}
                        className="h-10 px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="">{t("learning:courses.allDomains")}</option>
                        <option value="Statistical">{t("learning:courses.statistical")}</option>
                        <option value="Technical">{t("learning:courses.technical")}</option>
                        <option value="Digital Governance">{t("learning:courses.governance")}</option>
                        <option value="Leadership & Management">{t("learning:courses.leadership")}</option>
                    </select>

                    <select
                        aria-label={t("learning:courses.sourceLabel")}
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className="h-10 px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        <option value="">{t("learning:courses.allSources")}</option>
                        <option value="igot">{t("learning:courses.igotSource")}</option>
                        <option value="tpac">{t("learning:courses.tpacSource")}</option>
                    </select>
                </div>
            </div>

            {courses.status === "failed" ? (
                <LoadErrorAlert error={courses.error} onRetry={retry} />
            ) : courses.status === "loading" && courses.items.length === 0 ? (
                <div className="flex justify-center items-center py-20">
                    <Spinner className="w-8 h-8 text-primary" />
                </div>
            ) : courses.items.length === 0 ? (
                <div className="text-center py-16 bg-card border border-border rounded-xl">
                    <p className="text-muted-foreground">
                        {t("learning:courses.empty")}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {courses.items.map((course) => {
                        const isEnrolled = enrolledIds.has(course.id);
                        const isInFlight = Boolean(enrolInFlight[course.id]);

                        return (
                            <Card
                                key={course.id}
                                className="flex flex-col justify-between hover:shadow-md transition-shadow"
                            >
                                <CardHeader>
                                    <div className="flex justify-between items-start gap-2 mb-2">
                                        <Badge
                                            variant={
                                                course.source === "tpac"
                                                    ? "default"
                                                    : "secondary"
                                            }
                                        >
                                            {course.provider}
                                        </Badge>
                                        <Badge variant="outline">
                                            {course.competencyId}
                                        </Badge>
                                    </div>
                                    <CardTitle className="line-clamp-2 text-lg">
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
                                    <CardDescription className="line-clamp-1">
                                        {course.domain}
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="flex flex-col gap-3">
                                    <p className="text-sm text-muted-foreground line-clamp-2">
                                        {course.description}
                                    </p>

                                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border">
                                        <span className="flex items-center gap-1">
                                            <ClockIcon className="w-3.5 h-3.5" />
                                            {t("learning:courses.duration", {
                                                hours: course.durationHours,
                                            })}
                                        </span>
                                        <span>
                                            {t("learning:courses.targetLevel", {
                                                level: course.targetLevel,
                                            })}
                                        </span>
                                    </div>
                                </CardContent>

                                <CardFooter className="flex justify-between items-center gap-2 pt-3 border-t border-border">
                                    <Button asChild variant="outline" size="sm">
                                        <Link
                                            to={PATHS.courseDetail.replace(
                                                ":id",
                                                course.id
                                            )}
                                        >
                                            {t("learning:courses.viewDetails")}
                                        </Link>
                                    </Button>

                                    <Button
                                        size="sm"
                                        variant={
                                            isEnrolled ? "secondary" : "default"
                                        }
                                        disabled={isEnrolled || isInFlight}
                                        aria-busy={isInFlight ? "true" : undefined}
                                        onClick={() => handleEnrol(course.id)}
                                    >
                                        {isInFlight ? (
                                            t("learning:courses.enrolling")
                                        ) : isEnrolled ? (
                                            <span className="flex items-center gap-1">
                                                <CheckCircleIcon className="w-4 h-4" />
                                                <span>
                                                    {t("learning:courses.enrolled")}
                                                </span>
                                            </span>
                                        ) : (
                                            t("learning:courses.enrol")
                                        )}
                                    </Button>
                                </CardFooter>
                            </Card>
                        );
                    })}
                </div>
            )}
        </main>
    );
}
