import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { SubmitButton } from "@/components/common/SubmitButton";
import { CheckIcon, ErrorIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SettingsLayout } from "@/features/auth/components/SettingsLayout";
import { selectCurrentUser } from "@/features/auth/slice/authSlice";
import { updateProfile } from "@/features/auth/slice/profileSlice";
import { PROFILE_LOCALES } from "@/features/auth/schemas/settingsSchemas";
import { useLanguage } from "@/features/preferences";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { errorMessageKey, toApiError } from "@/lib/apiError";

/** `/settings/language`: choose the interface language; it is saved to the account and applied at once. */
export default function SettingsLanguagePage() {
    const { t } = useTranslation(["auth", "common", "errors"]);
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectCurrentUser);
    const { language, setLanguage } = useLanguage();
    const saved = PROFILE_LOCALES.includes(user?.locale) ? user.locale : language;
    const [choice, setChoice] = useState(saved);
    const [state, setState] = useState({ pending: false, done: false, error: null });

    useDocumentTitle(
        t("common:documentTitle", { page: t("settings.language.title") })
    );

    const onSubmit = async (event) => {
        event.preventDefault();
        if (state.pending || choice === saved) return;
        setState({ pending: true, done: false, error: null });
        try {
            await dispatch(updateProfile({ locale: choice })).unwrap();
            if (choice !== language) setLanguage(choice);
            setState({ pending: false, done: true, error: null });
        } catch (error) {
            setState({ pending: false, done: false, error: toApiError(error) });
        }
    };

    return (
        <SettingsLayout
            title={t("settings.language.title")}
            description={t("settings.language.subtitle")}
        >
            <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
                <RadioGroup
                    value={choice}
                    onValueChange={(next) => {
                        setChoice(next);
                        setState((prev) => ({ ...prev, done: false }));
                    }}
                    disabled={state.pending}
                    aria-label={t("settings.language.title")}
                >
                    {PROFILE_LOCALES.map((value) => (
                        <div key={value} className="flex items-center gap-3">
                            <RadioGroupItem value={value} id={`lang-${value}`} />
                            <Label htmlFor={`lang-${value}`} lang={value}>
                                {t(`common:language.${value}`)}
                            </Label>
                        </div>
                    ))}
                </RadioGroup>
                {state.error && (
                    <Alert variant="destructive" role="alert">
                        <ErrorIcon aria-hidden="true" />
                        <AlertDescription>
                            {t(errorMessageKey(state.error.code), {
                                defaultValue: t("errors:codes.UNKNOWN"),
                            })}
                        </AlertDescription>
                    </Alert>
                )}
                {state.done && (
                    <p role="status" className="flex items-center gap-2 text-sm">
                        <CheckIcon
                            className="size-4 text-success-subtle-foreground"
                            aria-hidden="true"
                        />
                        {t("settings.language.saved")}
                    </p>
                )}
                <div>
                    <SubmitButton
                        pending={state.pending}
                        disabled={choice === saved}
                        className="w-auto"
                    >
                        {t("settings.language.save")}
                    </SubmitButton>
                </div>
            </form>
        </SettingsLayout>
    );
}
