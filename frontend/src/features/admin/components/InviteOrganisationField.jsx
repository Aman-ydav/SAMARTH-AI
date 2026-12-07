import { Controller } from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export function InviteOrganisationField({
    control,
    error,
    disabled,
    organisations,
    organisationError,
    text,
    t,
}) {
    return (
        <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="invite-organisation">
                {t("admin:invites.form.organisation")}
            </FieldLabel>
            <Controller
                control={control}
                name="organisationId"
                render={({ field }) => (
                    <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={disabled}
                    >
                        <SelectTrigger
                            id="invite-organisation"
                            ref={field.ref}
                            onBlur={field.onBlur}
                            className="w-full"
                            aria-invalid={error ? true : undefined}
                            aria-describedby={
                                error ? "invite-organisation-error" : undefined
                            }
                        >
                            <SelectValue
                                placeholder={t(
                                    "admin:invites.form.organisationPlaceholder"
                                )}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {organisations.map((organisation) => (
                                <SelectItem
                                    key={organisation.id}
                                    value={organisation.id}
                                >
                                    {organisation.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
            />
            <FieldError id="invite-organisation-error">
                {text(error?.message)}
            </FieldError>
            {organisationError && (
                <p role="alert" className="text-sm text-destructive">
                    {t("admin:organisations.loadError")}
                </p>
            )}
        </Field>
    );
}
