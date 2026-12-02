import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsLayout } from "@/features/auth/components/SettingsLayout";
import { PreferencesForm } from "@/features/notifications/components/PreferencesForm";
import {
    fetchPreferences,
    savePreferences,
    selectPreferences,
} from "@/features/notifications/slice/preferencesSlice";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STATUS } from "@/lib/asyncState";

/** `/settings/notifications`: choose what the app tells you about, in the app and by email. */
export default function SettingsNotificationsPage() {
    const { t } = useTranslation(["auth", "common"]);
    const dispatch = useAppDispatch();
    const { load, save, data } = useAppSelector(selectPreferences);

    useDocumentTitle(
        t("common:documentTitle", { page: t("settings.notifications.title") })
    );

    useEffect(() => {
        dispatch(fetchPreferences());
    }, [dispatch]);

    let body;
    if (load.status === STATUS.FAILED) {
        body = (
            <LoadErrorAlert
                error={load.error}
                onRetry={() => dispatch(fetchPreferences())}
            />
        );
    } else if (!data) {
        body = (
            <div
                className="flex flex-col gap-3"
                aria-busy="true"
                aria-label={t("settings.loadingLabel")}
            >
                {[0, 1, 2].map((key) => (
                    <Skeleton key={key} className="h-12 w-full" />
                ))}
            </div>
        );
    } else {
        body = (
            <PreferencesForm
                initial={data}
                save={save}
                onSave={(draft) => dispatch(savePreferences(draft))}
            />
        );
    }

    return (
        <SettingsLayout
            title={t("settings.notifications.title")}
            description={t("settings.notifications.subtitle")}
        >
            {body}
        </SettingsLayout>
    );
}
