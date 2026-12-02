import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import * as organisationSettingsApi from "@/features/admin/api/organisationSettingsApi";
import { ApiError, toApiError } from "@/lib/apiError";
import { STATUS } from "@/lib/asyncState";

const op = () => ({ status: STATUS.IDLE, error: null });
const noData = () => new ApiError({ statusCode: 502, code: "UNKNOWN" });

export const fetchOrganisationSettings = createAsyncThunk(
    "organisationSettings/fetchOrganisationSettings",
    async (_arg, { signal, rejectWithValue }) => {
        try {
            const data = await organisationSettingsApi.getOrganisation({
                signal,
            });
            return data ?? rejectWithValue(noData());
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (_arg, { getState }) =>
            getState().organisationSettings.load.status !== STATUS.LOADING,
    }
);

/** Single-flight: a second click while a save runs is dropped. */
export const saveOrganisationSettings = createAsyncThunk(
    "organisationSettings/saveOrganisationSettings",
    async (body, { signal, rejectWithValue }) => {
        try {
            const data = await organisationSettingsApi.saveOrganisationSettings(
                body,
                { signal }
            );
            return data ?? rejectWithValue(noData());
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (_arg, { getState }) =>
            getState().organisationSettings.save.status !== STATUS.LOADING,
    }
);

export const organisationSettingsInitialState = {
    load: op(),
    save: op(),
    organisation: null,
};

const failed = (action) => ({
    status: STATUS.FAILED,
    error: action.payload ?? toApiError(action.error),
});

const organisationSettingsSlice = createSlice({
    name: "organisationSettings",
    initialState: organisationSettingsInitialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchOrganisationSettings.pending, (state) => {
                state.load = { status: STATUS.LOADING, error: null };
            })
            .addCase(fetchOrganisationSettings.fulfilled, (state, action) => {
                state.load = { status: STATUS.SUCCEEDED, error: null };
                state.organisation = action.payload;
            })
            .addCase(fetchOrganisationSettings.rejected, (state, action) => {
                if (!action.meta.aborted) state.load = failed(action);
            })
            .addCase(saveOrganisationSettings.pending, (state) => {
                state.save = { status: STATUS.LOADING, error: null };
            })
            .addCase(saveOrganisationSettings.fulfilled, (state, action) => {
                state.save = { status: STATUS.SUCCEEDED, error: null };
                state.organisation = action.payload;
            })
            .addCase(saveOrganisationSettings.rejected, (state, action) => {
                if (!action.meta.aborted) state.save = failed(action);
            });
    },
});

export const organisationSettingsReducer = organisationSettingsSlice.reducer;
export const selectOrganisationSettings = (state) =>
    state.organisationSettings;
