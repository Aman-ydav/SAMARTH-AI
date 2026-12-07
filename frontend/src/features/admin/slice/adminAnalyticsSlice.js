import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import * as adminApi from "@/features/admin/api/adminApi";
import { API_ERROR_CODES, toApiError } from "@/lib/apiError";
import { STATUS, TTL, asyncInitial, isFresh } from "@/lib/asyncState";

const REPORTS = Object.freeze({
    summary: adminApi.getAnalyticsSummary,
    heatmap: adminApi.getAnalyticsHeatmap,
    topGaps: adminApi.getAnalyticsTopGaps,
    effectiveness: adminApi.getAnalyticsEffectiveness,
    departments: adminApi.getAnalyticsDepartments,
});

const reportState = () => ({
    ...asyncInitial,
    data: null,
    requestId: null,
});

export const adminAnalyticsInitialState = Object.fromEntries(
    Object.keys(REPORTS).map((key) => [key, reportState()])
);

function makeReportThunk(name, load) {
    return createAsyncThunk(
        `adminAnalytics/${name}`,
        async (arg, { signal, rejectWithValue }) => {
            try {
                const data = await load({ signal });
                if (data === null) {
                    return rejectWithValue(adminApi.invalidResponse());
                }
                return { data, fetchedAt: Date.now() };
            } catch (error) {
                return rejectWithValue(toApiError(error));
            }
        },
        {
            condition: (arg, { getState }) => {
                const report = getState().adminAnalytics[name];
                if (report.status === STATUS.LOADING) return false;
                if (arg?.force) return true;
                return !(report.data && isFresh(report.lastFetchedAt, TTL.dashboard));
            },
        }
    );
}

export const fetchAdminAnalyticsSummary = makeReportThunk(
    "summary",
    REPORTS.summary
);
export const fetchAdminAnalyticsHeatmap = makeReportThunk(
    "heatmap",
    REPORTS.heatmap
);
export const fetchAdminAnalyticsTopGaps = makeReportThunk(
    "topGaps",
    REPORTS.topGaps
);
export const fetchAdminAnalyticsEffectiveness = makeReportThunk(
    "effectiveness",
    REPORTS.effectiveness
);
export const fetchAdminAnalyticsDepartments = makeReportThunk(
    "departments",
    REPORTS.departments
);

const THUNKS = Object.freeze({
    summary: fetchAdminAnalyticsSummary,
    heatmap: fetchAdminAnalyticsHeatmap,
    topGaps: fetchAdminAnalyticsTopGaps,
    effectiveness: fetchAdminAnalyticsEffectiveness,
    departments: fetchAdminAnalyticsDepartments,
});

const isCancelled = ({ payload, meta }) =>
    meta.aborted || payload?.code === API_ERROR_CODES.REQUEST_CANCELED;

const adminAnalyticsSlice = createSlice({
    name: "adminAnalytics",
    initialState: adminAnalyticsInitialState,
    reducers: {},
    extraReducers: (builder) => {
        for (const [name, thunk] of Object.entries(THUNKS)) {
            builder
                .addCase(thunk.pending, (state, { meta }) => {
                    state[name].status = STATUS.LOADING;
                    state[name].error = null;
                    state[name].requestId = meta.requestId;
                })
                .addCase(thunk.fulfilled, (state, { payload, meta }) => {
                    if (meta.requestId !== state[name].requestId) return;
                    state[name].data = payload.data;
                    state[name].status = STATUS.SUCCEEDED;
                    state[name].lastFetchedAt = payload.fetchedAt;
                })
                .addCase(thunk.rejected, (state, action) => {
                    if (action.meta.requestId !== state[name].requestId) return;
                    if (isCancelled(action)) {
                        state[name].status = state[name].data
                            ? STATUS.SUCCEEDED
                            : STATUS.IDLE;
                        return;
                    }
                    state[name].status = STATUS.FAILED;
                    state[name].error =
                        action.payload ?? toApiError(action.error);
                });
        }
    },
});

export const adminAnalyticsReducer = adminAnalyticsSlice.reducer;
export const selectAdminAnalyticsReport = (state, name) =>
    state.adminAnalytics[name] ?? reportState();
