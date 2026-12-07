import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmActionDialog } from "@/components/common/ConfirmActionDialog";
import { LoadErrorAlert } from "@/components/common/LoadErrorAlert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { AdminPageFrame } from "@/features/admin/components/AdminPageFrame";
import { ListPagination } from "@/features/admin/components/ListPagination";
import { OrganisationForm } from "@/features/admin/components/OrganisationForm";
import * as adminApi from "@/features/admin/api/adminApi";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { notify } from "@/hooks/useNotify";

export default function OrganisationsPage() {
    const { t } = useTranslation(["admin", "common", "errors"]);
    const [organisations, setOrganisations] = useState([]);
    const [status, setStatus] = useState("active");
    const [page, setPage] = useState(1);
    const [meta, setMeta] = useState({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
    });
    const [loadState, setLoadState] = useState({ key: null, error: null });
    const [editing, setEditing] = useState(null);
    const [deactivating, setDeactivating] = useState(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const action = useAsyncAction();
    const requestKey = `${status}:${page}:${refreshKey}`;
    const loading = loadState.key !== requestKey;
    const loadError = loadState.key === requestKey ? loadState.error : null;

    useDocumentTitle(
        t("common:documentTitle", {
            page: t("admin:organisations.title"),
        })
    );

    const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

    useEffect(() => {
        let current = true;
        adminApi
            .listOrganisations({ status, page, limit: 20 })
            .then(({ items, meta: nextMeta }) => {
                if (current) {
                    setOrganisations(items);
                    setMeta(nextMeta);
                    setLoadState({ key: requestKey, error: null });
                }
            })
            .catch((error) => {
                if (current) {
                    setLoadState({ key: requestKey, error });
                }
            });
        return () => {
            current = false;
        };
    }, [status, page, requestKey]);

    async function setActive(organisation, active) {
        await action.run(async () => {
            const updated = active
                ? await adminApi.restoreOrganisation({ id: organisation.id })
                : await adminApi.deactivateOrganisation({
                      id: organisation.id,
                  });
            if (!updated) throw adminApi.invalidResponse();
            await notify(
                "success",
                t(
                    active
                        ? "admin:organisations.restored"
                        : "admin:organisations.deactivated",
                    { name: updated.name }
                ),
                `organisation-state-${updated.id}`
            );
            setDeactivating(null);
            refresh();
        });
    }

    return (
        <AdminPageFrame
            title={t("admin:organisations.title")}
            description={t("admin:organisations.subtitle")}
        >
            {!editing && (
                <OrganisationForm
                    action={action}
                    t={t}
                    onSaved={() => {
                        refresh();
                        setPage(1);
                    }}
                />
            )}
            {editing && (
                <OrganisationForm
                    key={editing.id}
                    organisation={editing}
                    action={action}
                    t={t}
                    onCancel={() => {
                        setEditing(null);
                        action.clearFailure();
                    }}
                    onSaved={() => {
                        setEditing(null);
                        refresh();
                    }}
                />
            )}
            <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="type-h2">
                    {t("admin:organisations.listTitle")}
                </h2>
                <Field className="w-48">
                    <FieldLabel htmlFor="organisation-status">
                        {t("admin:organisations.statusLabel")}
                    </FieldLabel>
                    <select
                        id="organisation-status"
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                        value={status}
                        onChange={(event) => {
                            setStatus(event.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="active">
                            {t("admin:organisations.active")}
                        </option>
                        <option value="inactive">
                            {t("admin:organisations.inactive")}
                        </option>
                    </select>
                </Field>
            </div>
            {loadError ? (
                <LoadErrorAlert error={loadError} onRetry={refresh} />
            ) : loading ? (
                <p role="status">{t("admin:loading")}</p>
            ) : organisations.length === 0 ? (
                <p>{t("admin:organisations.empty")}</p>
            ) : (
                <div className="grid gap-3">
                    {organisations.map((organisation) => (
                        <Card key={organisation.id}>
                            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                                <div className="min-w-0">
                                    <h3 className="font-semibold">
                                        {organisation.name}
                                    </h3>
                                    <p className="text-sm text-muted-foreground">
                                        {t("admin:organisations.codeValue", {
                                            code: organisation.code,
                                        })}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {organisation.settings
                                            .allowedEmailDomains.length > 0
                                            ? organisation.settings.allowedEmailDomains.join(
                                                  ", "
                                              )
                                            : t(
                                                  "admin:organisations.allDomains"
                                              )}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setEditing(organisation)}
                                    >
                                        {t("admin:organisations.edit")}
                                    </Button>
                                    {organisation.active &&
                                    organisation.code !== "default" ? (
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            disabled={action.pending}
                                            onClick={() =>
                                                setDeactivating(organisation)
                                            }
                                        >
                                            {t(
                                                "admin:organisations.deactivate"
                                            )}
                                        </Button>
                                    ) : !organisation.active ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            disabled={action.pending}
                                            onClick={() =>
                                                setActive(organisation, true)
                                            }
                                        >
                                            {t("admin:organisations.restore")}
                                        </Button>
                                    ) : null}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
            {!loadError && meta.totalPages > 1 && (
                <ListPagination
                    meta={meta}
                    disabled={loading}
                    onPageChange={setPage}
                />
            )}
            <ConfirmActionDialog
                open={deactivating !== null}
                onOpenChange={(open) => {
                    if (!open) setDeactivating(null);
                }}
                destructive
                title={t("admin:organisations.deactivateTitle", {
                    name: deactivating?.name ?? "",
                })}
                description={t("admin:organisations.deactivateBody")}
                actionLabel={t("admin:organisations.deactivate")}
                onConfirm={() => setActive(deactivating, false)}
            />
        </AdminPageFrame>
    );
}
