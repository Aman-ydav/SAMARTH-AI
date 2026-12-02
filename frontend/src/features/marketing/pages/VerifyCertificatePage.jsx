import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { ErrorIcon, SearchIcon, VerifiedIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
    selectCertificateLookup,
    verifyCertificate,
} from "@/features/certificates/slice/certificatesSlice";
import { StatePage } from "@/features/marketing/components/StatePage";
import { STATUS } from "@/lib/asyncState";
import { formatDate } from "@/lib/format";
import { PATHS } from "@/lib/paths";

const CERTIFICATE_CODE = /^[A-Za-z0-9-]{8,64}$/;

/** `/verify/:code`: public certificate verification. Shows the learner, course and date for a valid code, never an email. */
export default function VerifyCertificatePage() {
    const { t, i18n } = useTranslation("errors");
    const dispatch = useAppDispatch();
    const { code } = useParams();
    const validCode = CERTIFICATE_CODE.test(code ?? "") ? code : null;
    const lookup = useAppSelector(selectCertificateLookup);
    const current = validCode !== null && lookup.code === validCode;

    useEffect(() => {
        if (validCode) dispatch(verifyCertificate(validCode));
    }, [dispatch, validCode]);

    const k = (key) => t(`pages.verifyCertificate.${key}`);
    const notFound =
        current &&
        lookup.status === STATUS.FAILED &&
        (lookup.error?.code === "CERTIFICATE_NOT_FOUND" ||
            lookup.error?.statusCode === 404);
    const failed = current && lookup.status === STATUS.FAILED && !notFound;
    const found =
        current && lookup.status === STATUS.SUCCEEDED && lookup.certificate;
    const revoked = found && lookup.certificate.status === "revoked";

    let view;
    if (!validCode || notFound) {
        view = {
            icon: SearchIcon,
            title: k("notFound.title"),
            body: k("notFound.body"),
        };
    } else if (failed) {
        view = {
            icon: ErrorIcon,
            title: k("error.title"),
            body: k("error.body"),
            retry: true,
        };
    } else if (found) {
        view = {
            icon: revoked ? ErrorIcon : VerifiedIcon,
            title: revoked ? k("revoked.title") : k("valid.title"),
            body: revoked ? k("revoked.body") : k("valid.body"),
        };
    } else {
        view = { icon: VerifiedIcon, title: k("title"), body: k("checking") };
    }

    return (
        <StatePage
            icon={view.icon}
            title={view.title}
            body={view.body}
            primary={
                view.retry
                    ? {
                          label: k("retry"),
                          onClick: () => dispatch(verifyCertificate(validCode)),
                      }
                    : { label: k("primary"), to: PATHS.home }
            }
            secondary={{ label: k("secondary"), to: PATHS.about }}
        >
            {!found && !failed && validCode && !notFound ? (
                <Spinner className="size-6" />
            ) : null}
            {found ? (
                <dl className="flex flex-col gap-2 text-start">
                    <div>
                        <dt className="type-small text-muted-foreground">
                            {k("learner")}
                        </dt>
                        <dd className="font-medium">
                            {lookup.certificate.learnerName}
                        </dd>
                    </div>
                    <div>
                        <dt className="type-small text-muted-foreground">
                            {k("course")}
                        </dt>
                        <dd className="font-medium">
                            {lookup.certificate.courseTitle}
                        </dd>
                    </div>
                    <div>
                        <dt className="type-small text-muted-foreground">
                            {k("issued")}
                        </dt>
                        <dd className="font-medium">
                            {formatDate(
                                lookup.certificate.issuedAt,
                                i18n.language
                            )}
                        </dd>
                    </div>
                </dl>
            ) : null}
            {found ? (
                <Badge variant={revoked ? "destructive" : "outline"}>
                    {revoked ? k("revoked.status") : k("valid.status")}
                </Badge>
            ) : null}
            {validCode ? (
                <p className="type-small text-muted-foreground">
                    {k("codeLabel")}:{" "}
                    <code className="type-code text-foreground">
                        {validCode}
                    </code>
                </p>
            ) : null}
        </StatePage>
    );
}
