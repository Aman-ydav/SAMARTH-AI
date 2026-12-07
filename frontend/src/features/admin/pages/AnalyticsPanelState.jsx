import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUS } from "@/lib/asyncState";

export function AnalyticsPanelState({
    status,
    hasData,
    onRetry,
    emptyMessage,
    children,
}) {
    const { t } = useTranslation(["admin"]);

    if (status === STATUS.IDLE || status === STATUS.LOADING) {
        return (
            <div
                role="status"
                aria-busy="true"
                aria-label={t("admin:analytics.loading")}
                className="grid gap-3"
            >
                <Skeleton className="h-5 w-2/5" />
                <Skeleton className="h-56 w-full" />
            </div>
        );
    }

    if (status === STATUS.FAILED) {
        return (
            <Alert variant="destructive" role="alert">
                <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>{t("admin:analytics.error")}</span>
                    <Button type="button" variant="outline" onClick={onRetry}>
                        {t("admin:analytics.retry")}
                    </Button>
                </AlertDescription>
            </Alert>
        );
    }

    if (!hasData) {
        return (
            <p className="py-8 text-center text-muted-foreground">
                {emptyMessage}
            </p>
        );
    }

    return children;
}
