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
import { Skeleton } from "@/components/ui/skeleton";
import {
    fetchMyCertificates,
    selectMyCertificates,
} from "@/features/certificates/slice/certificatesSlice";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STATUS } from "@/lib/asyncState";
import { formatDate } from "@/lib/format";
import { PATHS } from "@/lib/paths";

/** `/certificates`: the learner's own certificates, each with its shareable code and a link to the public check page. */
export default function CertificatesPage() {
    const { t, i18n } = useTranslation(["learning", "common"]);
    const dispatch = useAppDispatch();
    const { status, error, items } = useAppSelector(selectMyCertificates);

    useDocumentTitle(
        t("common:documentTitle", { page: t("learning:certificates.title") })
    );

    useEffect(() => {
        dispatch(fetchMyCertificates());
    }, [dispatch]);

    let body;
    if (status === STATUS.FAILED) {
        body = (
            <LoadErrorAlert
                error={error}
                onRetry={() => dispatch(fetchMyCertificates())}
            />
        );
    } else if (status !== STATUS.SUCCEEDED) {
        body = (
            <div
                className="grid grid-cols-1 gap-6 md:grid-cols-2"
                aria-busy="true"
            >
                {[0, 1].map((key) => (
                    <Skeleton key={key} className="h-40 w-full" />
                ))}
            </div>
        );
    } else if (items.length === 0) {
        body = (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card py-16 text-center">
                <p className="text-muted-foreground">
                    {t("learning:certificates.empty")}
                </p>
                <Button asChild>
                    <Link to={PATHS.courses}>
                        {t("learning:certificates.explore")}
                    </Link>
                </Button>
            </div>
        );
    } else {
        body = (
            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {items.map((item) => (
                    <li key={item.id}>
                        <Card className="h-full">
                            <CardHeader>
                                <Badge
                                    variant={
                                        item.revoked ? "destructive" : "default"
                                    }
                                    className="w-fit"
                                >
                                    {item.revoked
                                        ? t("learning:certificates.revoked")
                                        : t("learning:certificates.valid")}
                                </Badge>
                                <CardTitle className="type-h4">
                                    {item.courseTitle}
                                </CardTitle>
                                <CardDescription>
                                    {t("learning:certificates.issued", {
                                        date: formatDate(
                                            item.issuedAt,
                                            i18n.language
                                        ),
                                    })}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="type-small text-muted-foreground">
                                    {t("learning:certificates.code")}
                                </p>
                                <code className="type-code text-foreground">
                                    {item.code}
                                </code>
                            </CardContent>
                            <CardFooter>
                                <Button asChild size="sm" variant="outline">
                                    <Link
                                        to={PATHS.verifyCertificate.replace(
                                            ":code",
                                            encodeURIComponent(item.code)
                                        )}
                                    >
                                        {t("learning:certificates.verify")}
                                    </Link>
                                </Button>
                            </CardFooter>
                        </Card>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <main
            id="main-content"
            tabIndex={-1}
            className="flex flex-col gap-8 focus:outline-none"
        >
            <header className="flex flex-col gap-2">
                <h1 className="type-h1 text-foreground">
                    {t("learning:certificates.title")}
                </h1>
                <p className="type-body text-muted-foreground">
                    {t("learning:certificates.subtitle")}
                </p>
            </header>
            {body}
        </main>
    );
}
