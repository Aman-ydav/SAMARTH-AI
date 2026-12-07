import { combineReducers } from "@reduxjs/toolkit";
import { resetApp } from "@/app/actions";
import {
    accountReducer,
    authInitialState,
    authReducer,
    profileReducer,
    registrationReducer,
    sessionsReducer,
} from "@/features/auth";
import {
    adminUsersReducer,
    auditReducer,
    invitesReducer,
} from "@/features/admin";
import { adminAnalyticsReducer } from "@/features/admin/slice/adminAnalyticsSlice";
import { certificatesReducer } from "@/features/certificates/slice/certificatesSlice";
import { organisationSettingsReducer } from "@/features/admin/slice/organisationSettingsSlice";
import { competencyProfileReducer } from "@/features/competencies/slice/competencyProfileSlice";
import { dashboardReducer } from "@/features/dashboard/slice/dashboardSlice";
import { learningReducer } from "@/features/learning";
import { notificationsReducer } from "@/features/notifications";
import { preferencesReducer as notificationPreferencesReducer } from "@/features/notifications/slice/preferencesSlice";
import { onboardingReducer } from "@/features/onboarding";
import { quizReducer } from "@/features/quiz/slice/quizSlice";
import { uiReducer } from "@/features/preferences";

const appReducer = combineReducers({
    auth: authReducer,
    account: accountReducer,
    profile: profileReducer,
    registration: registrationReducer,
    sessions: sessionsReducer,
    invites: invitesReducer,
    adminUsers: adminUsersReducer,
    adminAnalytics: adminAnalyticsReducer,
    audit: auditReducer,
    certificates: certificatesReducer,
    competencyProfile: competencyProfileReducer,
    dashboard: dashboardReducer,
    learning: learningReducer,
    notifications: notificationsReducer,
    organisationSettings: organisationSettingsReducer,
    notificationPreferences: notificationPreferencesReducer,
    onboarding: onboardingReducer,
    quiz: quizReducer,
    ui: uiReducer,
});

/** Root reducer with the `resetApp` wipe: no data of a previous user survives (FE-12). */
export function rootReducer(state, action) {
    if (resetApp.match(action)) {
        const anonymous = {
            ...authInitialState,
            bootstrapped: true,
            sessionEnd: state?.auth?.sessionEnd ?? null,
        };
        return appReducer({ ui: state?.ui, auth: anonymous }, action);
    }
    return appReducer(state, action);
}
