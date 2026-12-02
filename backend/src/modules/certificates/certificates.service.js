import { randomInt } from "node:crypto";
import { ERROR_CODES } from "#constants/errorCodes.js";
import { User } from "#modules/users/index.js";
import { ApiError } from "#utils/apiError.js";
import { Certificate } from "./certificate.model.js";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const MAX_CODE_ATTEMPTS = 5;
const DUPLICATE_KEY = 11000;

/** Cryptographically random code, e.g. `k7qm-2xpa-9twd-hc4r` (lower case, shown upper case) (never Math.random). */
export function generateCode() {
    const chars = Array.from(
        { length: 16 },
        () => ALPHABET[randomInt(ALPHABET.length)]
    );
    return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

/** What the owner sees: includes the code to share. */
export const toPublicCertificate = (c) => ({
    id: String(c._id ?? c.id),
    code: c.code.toUpperCase(),
    courseId: c.courseId,
    courseTitle: c.courseTitle,
    issuedAt: c.issuedAt,
    revoked: Boolean(c.revokedAt),
});

/**
 * Issues the certificate for a completed course. Idempotent: a second call returns the existing one. Only the learner's
 * display name and the course title are stored, so verification never exposes an email or an account id.
 */
export async function issueCertificate({ userId, courseId, courseTitle }) {
    const existing = await Certificate.findOne({ userId, courseId }).lean();
    if (existing) return toPublicCertificate(existing);
    const user = await User.findById(userId).select("name orgId").lean();
    if (!user) throw ApiError.notFound(ERROR_CODES.NOT_FOUND);
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
        try {
            const created = await Certificate.create({
                code: generateCode(),
                userId,
                orgId: user.orgId,
                courseId,
                courseTitle,
                learnerName: user.name,
            });
            return toPublicCertificate(created);
        } catch (error) {
            if (error?.code !== DUPLICATE_KEY) throw error;
            const raced = await Certificate.findOne({
                userId,
                courseId,
            }).lean();
            if (raced) return toPublicCertificate(raced);
            // Otherwise a code collision: draw a new code and try again.
        }
    }
    throw new Error("Could not allocate a unique certificate code.");
}

export async function listMyCertificates({ userId }) {
    const items = await Certificate.find({ userId })
        .sort({ issuedAt: -1 })
        .limit(100)
        .lean();
    return items.map(toPublicCertificate);
}

/** Public verification: only learner name, course, issue date and status are returned. An unknown code is a 404. */
export async function verifyCertificate({ code }) {
    const cert = await Certificate.findOne({ code: code.toLowerCase() }).lean();
    if (!cert) throw ApiError.notFound(ERROR_CODES.CERTIFICATE_NOT_FOUND);
    return {
        code: cert.code.toUpperCase(),
        learnerName: cert.learnerName,
        courseTitle: cert.courseTitle,
        issuedAt: cert.issuedAt,
        status: cert.revokedAt ? "revoked" : "valid",
    };
}
