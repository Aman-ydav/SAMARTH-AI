import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPageFrame } from "@/features/admin/components/AdminPageFrame";
import { OrganisationSettingsForm } from "@/features/admin/components/OrganisationSettingsForm";
import {
    fetchOrganisationSettings,
    saveOrganisationSettings,
    selectOrganisationSettings,
} from "@/features/admin/slice/organisationSettingsSlice";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STATUS } from "@/lib/asyncState";

/** `/admin/settings`: the sign-up rules of the admin's own organisation. The API enforces who may open it. */
export default function AdminSettingsPage() {
    const { t } = useTranslation(["admin", "common"]);
    const dispatch = useAppDispatch();
    const { load, save, organisation } = useAppSelector(
        selectOrganisationSettings
    );

    useDocumentTitle(
        t("common:documentTitle", { page: t("admin:settings.title") })
    );

    useEffect(() => {
        dispatch(fetchOrganisationSettings());
    }, [dispatch]);

    let body;
    if (load.status === STATUS.FAILED && !organisation) {
        body = (
            <LoadErrorAlert
                error={load.error}
                onRetry={() => dispatch(fetchOrganisationSettings())}
            />
        );
    } else if (!organisation) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                {[0, 1, 2].map((key) => (
                    <Skeleton key={key} className="h-12 w-full" />
                ))}
            </div>
        );
    } else {
        body = (
            <OrganisationSettingsForm
                /* A new version (after a save or a refresh) resets the form to the stored values. */
                key={organisation.version}
                organisation={organisation}
                save={save}
                onSave={(draft) => dispatch(saveOrganisationSettings(draft))}
            />
        );
    }

    return (
        <AdminPageFrame
            title={t("admin:settings.title")}
            description={t("admin:settings.subtitle", {
                name: organisation?.name ?? "",
            })}
        >
            {body}
        </AdminPageFrame>
    );
}
