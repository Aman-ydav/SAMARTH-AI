import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import * as certificatesApi from "@/features/certificates/api/certificatesApi";
import { ApiError, toApiError } from "@/lib/apiError";
import { STATUS } from "@/lib/asyncState";

/** Looks a certificate code up. The state remembers which code it answers, so a late reply for an older code is ignored. */
export const verifyCertificate = createAsyncThunk(
    "certificates/verifyCertificate",
    async (code, { rejectWithValue }) => {
        try {
            const data = await certificatesApi.verifyCertificate(code);
            if (!data)
                return rejectWithValue(
                    new ApiError({ statusCode: 502, code: "UNKNOWN" })
                );
            return data;
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    }
);

/** The signed-in learner's own certificates; refetched on each visit. */
export const fetchMyCertificates = createAsyncThunk(
    "certificates/fetchMyCertificates",
    async (_arg, { signal, rejectWithValue }) => {
        try {
            return await certificatesApi.listMyCertificates({ signal });
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (_arg, { getState }) =>
            getState().certificates.mine.status !== STATUS.LOADING,
    }
);

export const certificatesInitialState = {
    mine: { status: STATUS.IDLE, error: null, items: [] },
    status: STATUS.IDLE,
    error: null,
    code: null,
    certificate: null,
};

const certificatesSlice = createSlice({
    name: "certificates",
    initialState: certificatesInitialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(verifyCertificate.pending, (state, { meta }) => {
                state.status = STATUS.LOADING;
                state.error = null;
                state.code = meta.arg;
                state.certificate = null;
            })
            .addCase(
                verifyCertificate.fulfilled,
                (state, { payload, meta }) => {
                    if (meta.arg !== state.code) return;
                    state.status = STATUS.SUCCEEDED;
                    state.certificate = payload;
                }
            )
            .addCase(verifyCertificate.rejected, (state, action) => {
                if (action.meta.arg !== state.code) return;
                state.status = STATUS.FAILED;
                state.error = action.payload ?? toApiError(action.error);
            })
            .addCase(fetchMyCertificates.pending, (state) => {
                state.mine.status = STATUS.LOADING;
                state.mine.error = null;
            })
            .addCase(fetchMyCertificates.fulfilled, (state, { payload }) => {
                state.mine = {
                    status: STATUS.SUCCEEDED,
                    error: null,
                    items: payload,
                };
            })
            .addCase(fetchMyCertificates.rejected, (state, action) => {
                if (action.meta.aborted) {
                    state.mine.status = STATUS.IDLE;
                    return;
                }
                state.mine.status = STATUS.FAILED;
                state.mine.error = action.payload ?? toApiError(action.error);
            });
    },
});

export const certificatesReducer = certificatesSlice.reducer;
export const selectCertificateLookup = (state) => state.certificates;
export const selectMyCertificates = (state) => state.certificates.mine;
