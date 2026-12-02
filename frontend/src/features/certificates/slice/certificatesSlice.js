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

export const certificatesInitialState = {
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
            });
    },
});

export const certificatesReducer = certificatesSlice.reducer;
export const selectCertificateLookup = (state) => state.certificates;
