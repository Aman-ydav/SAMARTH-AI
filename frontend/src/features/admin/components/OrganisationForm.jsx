import { useState } from "react";
import { FormFailureAlert } from "@/components/common/FormFailureAlert";
import { SubmitButton } from "@/components/common/SubmitButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import * as adminApi from "@/features/admin/api/adminApi";
import { notify } from "@/hooks/useNotify";

const EMPTY_FORM = Object.freeze({
    name: "",
    code: "",
    allowedEmailDomains: "",
    allowSelfRegistration: true,
    requireEmailVerification: true,
    allowGoogleLogin: true,
});

function formValues(organisation) {
    if (!organisation) return { ...EMPTY_FORM };
    return {
        name: organisation.name,
        code: organisation.code,
        allowedEmailDomains:
            organisation.settings.allowedEmailDomains.join(", "),
        allowSelfRegistration: organisation.settings.allowSelfRegistration,
        requireEmailVerification:
            organisation.settings.requireEmailVerification,
        allowGoogleLogin: organisation.settings.allowGoogleLogin,
    };
}

function settingsFromForm(data) {
    return {
        allowSelfRegistration: data.allowSelfRegistration,
        allowedEmailDomains: data.allowedEmailDomains
            .split(",")
            .map((domain) => domain.trim().toLowerCase())
            .filter(Boolean),
        requireEmailVerification: data.requireEmailVerification,
        allowGoogleLogin: data.allowGoogleLogin,
    };
}

export function OrganisationForm({
    organisation,
    onCancel,
    onSaved,
    action,
    t,
}) {
    const [values, setValues] = useState(() => formValues(organisation));
    const update = (key, value) =>
        setValues((current) => ({ ...current, [key]: value }));

    async function submit(event) {
        event.preventDefault();
        const body = {
            name: values.name.trim(),
            code: values.code.trim().toLowerCase(),
            settings: settingsFromForm(values),
            ...(organisation ? { expectedVersion: organisation.version } : {}),
        };
        await action.run(async () => {
            const saved = organisation
                ? await adminApi.updateOrganisation({
                      id: organisation.id,
                      ...body,
                  })
                : await adminApi.createOrganisation(body);
            if (!saved) throw adminApi.invalidResponse();
            await notify(
                "success",
                t(
                    organisation
                        ? "admin:organisations.updated"
                        : "admin:organisations.created",
                    { name: saved.name }
                ),
                `organisation-saved-${saved.id}`
            );
            if (!organisation) setValues({ ...EMPTY_FORM });
            onSaved(saved);
        });
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="type-h3">
                    {t(
                        organisation
                            ? "admin:organisations.editTitle"
                            : "admin:organisations.createTitle"
                    )}
                </CardTitle>
            </CardHeader>
            <CardContent>
                <form
                    noValidate
                    onSubmit={submit}
                    aria-busy={action.pending}
                    className="flex flex-col gap-5"
                >
                    <fieldset
                        disabled={action.pending}
                        className="grid gap-4 md:grid-cols-2"
                    >
                        <Field>
                            <FieldLabel htmlFor="organisation-name">
                                {t("admin:organisations.name")}
                            </FieldLabel>
                            <Input
                                id="organisation-name"
                                required
                                minLength={2}
                                maxLength={120}
                                value={values.name}
                                onChange={(event) =>
                                    update("name", event.target.value)
                                }
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="organisation-code">
                                {t("admin:organisations.code")}
                            </FieldLabel>
                            <Input
                                id="organisation-code"
                                required
                                minLength={2}
                                maxLength={20}
                                pattern="[a-zA-Z0-9]+([\-][a-zA-Z0-9]+)*"
                                value={values.code}
                                onChange={(event) =>
                                    update("code", event.target.value)
                                }
                            />
                        </Field>
                        <Field className="md:col-span-2">
                            <FieldLabel htmlFor="organisation-domains">
                                {t("admin:organisations.domains")}
                            </FieldLabel>
                            <Input
                                id="organisation-domains"
                                placeholder={t(
                                    "admin:organisations.domainsPlaceholder"
                                )}
                                value={values.allowedEmailDomains}
                                onChange={(event) =>
                                    update(
                                        "allowedEmailDomains",
                                        event.target.value
                                    )
                                }
                            />
                            <p className="text-sm text-muted-foreground">
                                {t("admin:organisations.domainsHint")}
                            </p>
                        </Field>
                        {[
                            [
                                "allowSelfRegistration",
                                "admin:organisations.selfRegistration",
                            ],
                            [
                                "requireEmailVerification",
                                "admin:organisations.emailVerification",
                            ],
                            ["allowGoogleLogin", "admin:organisations.google"],
                        ].map(([key, label]) => (
                            <Field
                                key={key}
                                className="flex-row items-center justify-between"
                            >
                                <FieldLabel htmlFor={`organisation-${key}`}>
                                    {t(label)}
                                </FieldLabel>
                                <Switch
                                    id={`organisation-${key}`}
                                    checked={values[key]}
                                    onCheckedChange={(checked) =>
                                        update(key, checked)
                                    }
                                />
                            </Field>
                        ))}
                    </fieldset>
                    <FormFailureAlert
                        failure={action.failure}
                        cooldownSec={action.cooldownSec}
                    />
                    <div className="flex flex-wrap gap-2">
                        <SubmitButton
                            pending={action.pending}
                            disabled={
                                !values.name.trim() ||
                                !values.code.trim() ||
                                action.cooldownSec > 0
                            }
                            className="w-auto"
                        >
                            {t("admin:organisations.save")}
                        </SubmitButton>
                        {organisation && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={action.pending}
                                onClick={onCancel}
                            >
                                {t("common:cancel")}
                            </Button>
                        )}
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
