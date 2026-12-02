import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SubmitButton } from "@/components/common/SubmitButton";
import { CheckIcon, ErrorIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { errorMessageKey } from "@/lib/apiError";
import { STATUS } from "@/lib/asyncState";

const MAX_DOMAINS = 20;
const DOMAIN_PATTERN =
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Domains typed one per line or separated by commas or spaces, trimmed, lower-cased and de-duplicated. */
const parseDomains = (text) => [
    ...new Set(
        text
            .split(/[\s,;]+/)
            .map((entry) => entry.trim().toLowerCase())
            .filter(Boolean)
    ),
];

const sameList = (a, b) =>
    a.length === b.length && a.every((value, index) => value === b[index]);

function ToggleRow({ id, label, hint, checked, disabled, onChange }) {
    return (
        <div className="flex items-start justify-between gap-4 py-3">
            <div className="flex flex-col gap-0.5">
                <Label htmlFor={id}>{label}</Label>
                <p id={`${id}-hint`} className="text-sm text-muted-foreground">
                    {hint}
                </p>
            </div>
            <Switch
                id={id}
                checked={checked}
                disabled={disabled}
                aria-describedby={`${id}-hint`}
                onCheckedChange={onChange}
            />
        </div>
    );
}

/** The organisation's sign-up rules. Only changed settings are sent, with the version being edited. */
export function OrganisationSettingsForm({ organisation, save, onSave }) {
    const { t } = useTranslation(["admin", "errors"]);
    const saved = organisation.settings;
    const [flags, setFlags] = useState({
        allowSelfRegistration: saved.allowSelfRegistration,
        requireEmailVerification: saved.requireEmailVerification,
        allowGoogleLogin: saved.allowGoogleLogin,
    });
    const [domainText, setDomainText] = useState(
        saved.allowedEmailDomains.join("\n")
    );
    const pending = save.status === STATUS.LOADING;
    const domains = parseDomains(domainText);
    const domainsInvalid =
        domains.length > MAX_DOMAINS ||
        domains.some((domain) => !DOMAIN_PATTERN.test(domain));

    const patch = {};
    for (const key of Object.keys(flags)) {
        if (flags[key] !== saved[key]) patch[key] = flags[key];
    }
    if (!sameList(domains, saved.allowedEmailDomains))
        patch.allowedEmailDomains = domains;
    const dirty = Object.keys(patch).length > 0;

    const toggle = (key) => (value) =>
        setFlags((prev) => ({ ...prev, [key]: value }));

    return (
        <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                if (!dirty || domainsInvalid || pending) return;
                onSave({
                    settings: patch,
                    expectedVersion: organisation.version,
                });
            }}
        >
            <div className="flex flex-col divide-y divide-border">
                <ToggleRow
                    id="org-selfRegistration"
                    label={t("admin:settings.selfRegistration")}
                    hint={t("admin:settings.selfRegistrationHint")}
                    checked={flags.allowSelfRegistration}
                    disabled={pending}
                    onChange={toggle("allowSelfRegistration")}
                />
                <ToggleRow
                    id="org-emailVerification"
                    label={t("admin:settings.emailVerification")}
                    hint={t("admin:settings.emailVerificationHint")}
                    checked={flags.requireEmailVerification}
                    disabled={pending}
                    onChange={toggle("requireEmailVerification")}
                />
                <ToggleRow
                    id="org-googleLogin"
                    label={t("admin:settings.googleLogin")}
                    hint={t("admin:settings.googleLoginHint")}
                    checked={flags.allowGoogleLogin}
                    disabled={pending}
                    onChange={toggle("allowGoogleLogin")}
                />
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="org-domains">
                    {t("admin:settings.domains")}
                </Label>
                <p
                    id="org-domains-hint"
                    className="text-sm text-muted-foreground"
                >
                    {t("admin:settings.domainsHint", { max: MAX_DOMAINS })}
                </p>
                <Textarea
                    id="org-domains"
                    value={domainText}
                    disabled={pending}
                    spellCheck={false}
                    autoCapitalize="none"
                    placeholder={t("admin:settings.domainsPlaceholder")}
                    aria-invalid={domainsInvalid || undefined}
                    aria-describedby="org-domains-hint org-domains-error"
                    onChange={(event) => setDomainText(event.target.value)}
                />
                {domainsInvalid && (
                    <p
                        id="org-domains-error"
                        role="alert"
                        className="text-sm text-destructive"
                    >
                        {t("admin:settings.domainsInvalid", {
                            max: MAX_DOMAINS,
                        })}
                    </p>
                )}
            </div>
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
            {save.status === STATUS.SUCCEEDED && !dirty && (
                <p role="status" className="flex items-center gap-2 text-sm">
                    <CheckIcon
                        className="size-4 text-success-subtle-foreground"
                        aria-hidden="true"
                    />
                    {t("admin:settings.saved")}
                </p>
            )}
            <div>
                <SubmitButton
                    pending={pending}
                    disabled={!dirty || domainsInvalid}
                    className="w-auto"
                >
                    {t("admin:settings.save")}
                </SubmitButton>
            </div>
        </form>
    );
}
