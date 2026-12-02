import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import * as preferencesApi from "@/features/notifications/api/preferencesApi";
import { ApiError, toApiError } from "@/lib/apiError";
import { STATUS } from "@/lib/asyncState";

const op = () => ({ status: STATUS.IDLE, error: null });
const noData = () => new ApiError({ statusCode: 502, code: "UNKNOWN" });

export const fetchPreferences = createAsyncThunk(
    "notificationPreferences/fetch",
    async (_arg, { signal, rejectWithValue }) => {
        try {
            const data = await preferencesApi.getPreferences({ signal });
            if (!data) throw noData();
            return data;
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (_arg, { getState }) =>
            getState().notificationPreferences.load.status !== STATUS.LOADING,
    }
);

/** Single-flight: a second click while a save runs is dropped. */
export const savePreferences = createAsyncThunk(
    "notificationPreferences/save",
    async (body, { signal, rejectWithValue }) => {
        try {
            const data = await preferencesApi.savePreferences(body, { signal });
            if (!data) throw noData();
            return data;
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (_arg, { getState }) =>
            getState().notificationPreferences.save.status !== STATUS.LOADING,
    }
);

export const preferencesInitialState = {
    load: op(),
    save: op(),
    data: null,
};

const failed = (action) => ({
    status: STATUS.FAILED,
    error: action.payload ?? toApiError(action.error),
});

const preferencesSlice = createSlice({
    name: "notificationPreferences",
    initialState: preferencesInitialState,
    reducers: {
        saveCleared(state) {
            state.save = op();
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchPreferences.pending, (state) => {
                state.load = { status: STATUS.LOADING, error: null };
            })
            .addCase(fetchPreferences.fulfilled, (state, { payload }) => {
                state.load = { status: STATUS.SUCCEEDED, error: null };
                state.data = payload;
            })
            .addCase(fetchPreferences.rejected, (state, action) => {
                if (!action.meta.aborted) state.load = failed(action);
            })
            .addCase(savePreferences.pending, (state) => {
                state.save = { status: STATUS.LOADING, error: null };
            })
            .addCase(savePreferences.fulfilled, (state, { payload }) => {
                state.save = { status: STATUS.SUCCEEDED, error: null };
                state.data = payload;
            })
            .addCase(savePreferences.rejected, (state, action) => {
                if (!action.meta.aborted) state.save = failed(action);
            });
    },
});

export const { saveCleared } = preferencesSlice.actions;
export const preferencesReducer = preferencesSlice.reducer;
export const selectPreferences = (state) => state.notificationPreferences;
