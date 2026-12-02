import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/apiError";
import * as learningApi from "@/features/learning/api/learningApi";

export const fetchCourses = createAsyncThunk(
    "learning/fetchCourses",
    async (query, { signal, rejectWithValue }) => {
        try {
            return await learningApi.listCourses(query, { signal });
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    }
);

export const fetchCourse = createAsyncThunk(
    "learning/fetchCourse",
    async (courseId, { signal, rejectWithValue }) => {
        try {
            return await learningApi.getCourse(courseId, { signal });
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    }
);

export const enrolInCourse = createAsyncThunk(
    "learning/enrolInCourse",
    async (courseId, { signal, rejectWithValue }) => {
        try {
            return await learningApi.enrolInCourse(courseId, { signal });
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (courseId, { getState }) => {
            const state = getState();
            return !state?.learning?.enrolInFlight?.[courseId];
        },
    }
);

export const fetchEnrolments = createAsyncThunk(
    "learning/fetchEnrolments",
    async (_, { signal, rejectWithValue }) => {
        try {
            return await learningApi.listEnrolments({ signal });
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    }
);

export const simulateCompletion = createAsyncThunk(
    "learning/simulateCompletion",
    async (enrolmentId, { signal, dispatch, rejectWithValue }) => {
        try {
            const result = await learningApi.simulateCompletion(enrolmentId, {
                signal,
            });
            dispatch(fetchLearningPath());
            return result;
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    },
    {
        condition: (enrolmentId, { getState }) => {
            const state = getState();
            return !state?.learning?.simulateInFlight?.[enrolmentId];
        },
    }
);

export const fetchLearningPath = createAsyncThunk(
    "learning/fetchLearningPath",
    async (targetRole, { signal, rejectWithValue }) => {
        try {
            return await learningApi.getLearningPath(targetRole, { signal });
        } catch (error) {
            return rejectWithValue(toApiError(error));
        }
    }
);

const initialState = {
    lastFetchedAt: null,
    courses: {
        items: [],
        meta: { total: 0 },
        status: "idle",
        error: null,
    },
    currentCourse: {
        item: null,
        status: "idle",
        error: null,
    },
    enrolments: {
        items: [],
        status: "idle",
        error: null,
    },
    enrolInFlight: {},
    simulateInFlight: {},
    simulation: {
        status: "idle",
        result: null,
        error: null,
    },
    learningPath: {
        data: null,
        status: "idle",
        error: null,
    },
};

const learningSlice = createSlice({
    name: "learning",
    initialState,
    reducers: {
        clearSimulationResult(state) {
            state.simulation = { status: "idle", result: null, error: null };
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchCourses.pending, (state) => {
                state.courses.status = "loading";
                state.courses.error = null;
            })
            .addCase(fetchCourses.fulfilled, (state, action) => {
                state.courses.status = "succeeded";
                state.courses.items = action.payload?.items ?? [];
                state.courses.meta = action.payload?.meta ?? { total: 0 };
            })
            .addCase(fetchCourses.rejected, (state, action) => {
                state.courses.status = "failed";
                state.courses.error = action.payload ?? null;
            })

            .addCase(fetchCourse.pending, (state) => {
                state.currentCourse.status = "loading";
                state.currentCourse.error = null;
            })
            .addCase(fetchCourse.fulfilled, (state, action) => {
                state.currentCourse.status = "succeeded";
                state.currentCourse.item = action.payload ?? null;
            })
            .addCase(fetchCourse.rejected, (state, action) => {
                state.currentCourse.status = "failed";
                state.currentCourse.error = action.payload ?? null;
            })

            .addCase(enrolInCourse.pending, (state, action) => {
                state.enrolInFlight[action.meta.arg] = true;
            })
            .addCase(enrolInCourse.fulfilled, (state, action) => {
                delete state.enrolInFlight[action.meta.arg];
                const item = action.payload;
                if (item && !state.enrolments.items.some((e) => e.id === item.id)) {
                    state.enrolments.items.unshift(item);
                }
            })
            .addCase(enrolInCourse.rejected, (state, action) => {
                delete state.enrolInFlight[action.meta.arg];
            })

            .addCase(fetchEnrolments.pending, (state) => {
                state.enrolments.status = "loading";
                state.enrolments.error = null;
            })
            .addCase(fetchEnrolments.fulfilled, (state, action) => {
                state.enrolments.status = "succeeded";
                state.enrolments.items = action.payload ?? [];
            })
            .addCase(fetchEnrolments.rejected, (state, action) => {
                state.enrolments.status = "failed";
                state.enrolments.error = action.payload ?? null;
            })

            .addCase(simulateCompletion.pending, (state, action) => {
                state.simulateInFlight[action.meta.arg] = true;
                state.simulation.status = "loading";
                state.simulation.error = null;
            })
            .addCase(simulateCompletion.fulfilled, (state, action) => {
                delete state.simulateInFlight[action.meta.arg];
                state.simulation.status = "succeeded";
                state.simulation.result = action.payload;
                const updated = action.payload?.enrolment;
                if (updated) {
                    const target = state.enrolments.items.find(
                        (e) =>
                            e.id === updated.id || e.courseId === updated.courseId
                    );
                    if (target) {
                        target.status = "completed";
                        target.progressPercent = 100;
                        target.completedAt = updated.completedAt;
                    }
                }
            })
            .addCase(simulateCompletion.rejected, (state, action) => {
                delete state.simulateInFlight[action.meta.arg];
                state.simulation.status = "failed";
                state.simulation.error = action.payload ?? null;
            })

            .addCase(fetchLearningPath.pending, (state) => {
                state.learningPath.status = "loading";
                state.learningPath.error = null;
            })
            .addCase(fetchLearningPath.fulfilled, (state, action) => {
                state.learningPath.status = "succeeded";
                state.learningPath.data = action.payload ?? null;
            })
            .addCase(fetchLearningPath.rejected, (state, action) => {
                state.learningPath.status = "failed";
                state.learningPath.error = action.payload ?? null;
            });
    },
});

export const { clearSimulationResult } = learningSlice.actions;
export const learningReducer = learningSlice.reducer;
