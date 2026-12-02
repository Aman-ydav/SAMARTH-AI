import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SubmitButton } from "@/components/common/SubmitButton";
import { CheckIcon, ErrorIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { errorMessageKey } from "@/lib/apiError";
import { STATUS } from "@/lib/asyncState";

/* Notification types the server can mute, with the i18n key of their label. */
const TYPES = Object.freeze([
    { type: "job.completed", key: "jobCompleted" },
    { type: "job.failed", key: "jobFailed" },
]);

function ToggleRow({ id, label, hint, checked, disabled, onChange }) {
    return (
        <div className="flex items-start justify-between gap-4 py-3">
            <div className="flex flex-col gap-0.5">
                <Label htmlFor={id}>{label}</Label>
                {hint && (
                    <p
                        id={`${id}-hint`}
                        className="text-sm text-muted-foreground"
                    >
                        {hint}
                    </p>
                )}
            </div>
            <Switch
                id={id}
                checked={checked}
                disabled={disabled}
                aria-describedby={hint ? `${id}-hint` : undefined}
                onCheckedChange={onChange}
            />
        </div>
    );
}

/** Switches for in-app, email and each notification type, saved together with one button. */
export function PreferencesForm({ initial, save, onSave }) {
    const { t } = useTranslation(["auth", "errors"]);
    const [draft, setDraft] = useState(initial);
    const pending = save.status === STATUS.LOADING;

    const toggleType = (type, on) =>
        setDraft((prev) => ({
            ...prev,
            mutedTypes: on
                ? prev.mutedTypes.filter((entry) => entry !== type)
                : [...new Set([...prev.mutedTypes, type])],
        }));

    return (
        <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                onSave(draft);
            }}
        >
            <div className="flex flex-col divide-y divide-border">
                <ToggleRow
                    id="pref-inApp"
                    label={t("settings.notifications.inApp")}
                    hint={t("settings.notifications.inAppHint")}
                    checked={draft.inApp}
                    disabled={pending}
                    onChange={(inApp) =>
                        setDraft((prev) => ({ ...prev, inApp }))
                    }
                />
                <ToggleRow
                    id="pref-email"
                    label={t("settings.notifications.email")}
                    hint={t("settings.notifications.emailHint")}
                    checked={draft.email}
                    disabled={pending}
                    onChange={(email) =>
                        setDraft((prev) => ({ ...prev, email }))
                    }
                />
            </div>
            <fieldset
                className="flex flex-col divide-y divide-border"
                disabled={!draft.inApp || pending}
            >
                <legend className="type-h4 pb-2 text-foreground">
                    {t("settings.notifications.typesTitle")}
                </legend>
                {TYPES.map(({ type, key }) => (
                    <ToggleRow
                        key={type}
                        id={`pref-${key}`}
                        label={t(`settings.notifications.types.${key}`)}
                        checked={!draft.mutedTypes.includes(type)}
                        disabled={!draft.inApp || pending}
                        onChange={(on) => toggleType(type, on)}
                    />
                ))}
            </fieldset>
            {save.status === STATUS.FAILED && (
                <Alert variant="destructive" role="alert">
                    <ErrorIcon aria-hidden="true" />
                    <AlertDescription>
                        {t(errorMessageKey(save.error?.code), {
                            defaultValue: t("errors:codes.UNKNOWN"),
                        })}
                    </AlertDescription>
                </Alert>
            )}
            {save.status === STATUS.SUCCEEDED && (
                <p role="status" className="flex items-center gap-2 text-sm">
                    <CheckIcon
                        className="size-4 text-success-subtle-foreground"
                        aria-hidden="true"
                    />
                    {t("settings.notifications.saved")}
                </p>
            )}
            <div>
                <SubmitButton pending={pending} className="w-auto">
                    {t("settings.notifications.save")}
                </SubmitButton>
            </div>
        </form>
    );
}
