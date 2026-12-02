import { ERROR_CODES } from "#constants/errorCodes.js";
import { ApiError } from "#utils/apiError.js";
import { User } from "#modules/users/index.js";

/** The stored shape with defaults filled in, so an older account without the field reads as "everything on". */
export function toPublicPreferences(stored) {
    return {
        inApp: stored?.inApp ?? true,
        email: stored?.email ?? true,
        mutedTypes: [...new Set(stored?.mutedTypes ?? [])],
    };
}

/** `GET /me/notifications/preferences`: the caller's own preferences (scoped by `_id` and `orgId`). */
export async function getPreferences({ userId, orgId }) {
    const user = await User.findOne({ _id: userId, orgId })
        .select("notificationPreferences")
        .lean();
    if (!user) throw ApiError.notFound(ERROR_CODES.NOT_FOUND);
    return toPublicPreferences(user.notificationPreferences);
}

/** `PUT /me/notifications/preferences`: replaces the three settings as a whole; nothing else on the user can change. */
export async function updatePreferences({ userId, orgId, input }) {
    const user = await User.findOneAndUpdate(
        { _id: userId, orgId },
        {
            $set: {
                notificationPreferences: {
                    inApp: input.inApp,
                    email: input.email,
                    mutedTypes: [...new Set(input.mutedTypes)],
                },
            },
        },
        { returnDocument: "after", runValidators: true }
    )
        .select("notificationPreferences")
        .lean();
    if (!user) throw ApiError.notFound(ERROR_CODES.NOT_FOUND);
    return toPublicPreferences(user.notificationPreferences);
}

/** True when this user wants an in-app notification of `type`. A missing user counts as "yes" so nothing is lost silently. */
export async function wantsInApp({ userId, orgId, type }) {
    const user = await User.findOne({ _id: userId, orgId })
        .select("notificationPreferences")
        .lean();
    if (!user) return true;
    const prefs = toPublicPreferences(user.notificationPreferences);
    return prefs.inApp && !prefs.mutedTypes.includes(type);
}
