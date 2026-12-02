import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http } from "msw";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { setupStore } from "@/app/store";
import CourseDetailPage from "@/features/learning/pages/CourseDetailPage";
import CoursesListPage from "@/features/learning/pages/CoursesListPage";
import EnrolmentsPage from "@/features/learning/pages/EnrolmentsPage";
import LearningPathPage from "@/features/learning/pages/LearningPathPage";
import { apiUrl, errorResponse, okResponse } from "@/mocks/fixtures/envelope";
import { setupMockServer } from "@/test/mockServerLifecycle";

const server = setupMockServer();

const makeCourse = (overrides = {}) => ({
    id: "igot_stat_01",
    externalId: "igot_stat_01",
    source: "igot",
    title: "Modern Survey Sampling Methods & Weight Calibration",
    provider: "iGOT Karmayogi",
    domain: "Statistical",
    competencyId: "S02",
    targetLevel: 3,
    durationHours: 14,
    rating: 4.8,
    url: "https://igotkarmayogi.gov.in/learn/course/sampling-methods",
    description: "Stratified multi-stage sampling designs and calibration.",
    curriculum: ["Probability Sampling", "Stratification"],
    ...overrides,
});

const makeEnrolment = (overrides = {}) => ({
    id: "64b7f0c2a1b2c3d4e5f60011",
    courseId: "igot_stat_01",
    status: "enrolled",
    progressPercent: 0,
    enrolledAt: "2026-11-28T10:00:00.000Z",
    completedAt: null,
    course: makeCourse(),
    ...overrides,
});

function renderWithStore(ui, { route = "/courses", path } = {}) {
    return render(
        <Provider store={setupStore()}>
            <MemoryRouter initialEntries={[route]}>
                {path ? (
                    <Routes>
                        <Route path={path} element={ui} />
                    </Routes>
                ) : (
                    ui
                )}
            </MemoryRouter>
        </Provider>
    );
}

describe("Learning feature MSW tests", () => {
    it("renders course catalogue and handles enrolment failure without falsely marking enrolled", async () => {
        server.use(
            http.get(apiUrl("/learning/courses"), () =>
                okResponse({ items: undefined, courses: [makeCourse()] })
            ),
            http.get(apiUrl("/learning/me/enrolments"), () =>
                okResponse({ enrolments: [] })
            ),
            http.post(apiUrl("/learning/me/enrolments"), () =>
                errorResponse(500, "INTERNAL", { message: "Enrol failed" })
            )
        );

        renderWithStore(<CoursesListPage />, { route: "/courses" });

        await waitFor(() => {
            expect(
                screen.getByText(
                    "Modern Survey Sampling Methods & Weight Calibration"
                )
            ).toBeInTheDocument();
        });

        const enrolBtn = screen.getByRole("button", { name: /enrol/i });
        fireEvent.click(enrolBtn);

        await waitFor(() => {
            expect(
                screen.getByRole("button", { name: /enrol/i })
            ).not.toBeDisabled();
        });
    });

    it("renders CourseDetailPage with safe external iGOT link and blocks unsafe urls", async () => {
        server.use(
            http.get(apiUrl("/learning/courses/igot_stat_01"), () =>
                okResponse({ course: makeCourse() })
            ),
            http.get(apiUrl("/learning/courses/bad_url"), () =>
                okResponse({
                    course: makeCourse({
                        id: "bad_url",
                        url: "javascript:alert(1)",
                    }),
                })
            ),
            http.get(apiUrl("/learning/me/enrolments"), () =>
                okResponse({ enrolments: [] })
            )
        );

        renderWithStore(<CourseDetailPage />, {
            route: "/courses/igot_stat_01",
            path: "/courses/:id",
        });

        await waitFor(() => {
            const link = screen.getByRole("link", {
                name: /open on igot karmayogi/i,
            });
            expect(link).toHaveAttribute(
                "href",
                "https://igotkarmayogi.gov.in/learn/course/sampling-methods"
            );
        });
    });

    it("suppresses unsafe external iGOT links on CourseDetailPage", async () => {
        server.use(
            http.get(apiUrl("/learning/courses/bad_url"), () =>
                okResponse({
                    course: makeCourse({
                        id: "bad_url",
                        url: "javascript:alert(1)",
                    }),
                })
            ),
            http.get(apiUrl("/learning/me/enrolments"), () =>
                okResponse({ enrolments: [] })
            )
        );

        renderWithStore(<CourseDetailPage />, {
            route: "/courses/bad_url",
            path: "/courses/:id",
        });

        await waitFor(() => {
            expect(
                screen.getByText(
                    "Modern Survey Sampling Methods & Weight Calibration"
                )
            ).toBeInTheDocument();
        });
        expect(
            screen.queryByRole("link", { name: /open on igot karmayogi/i })
        ).toBeNull();
    });

    it("renders EnrolmentsPage, triggers simulate completion in mock mode, and updates progress to 100%", async () => {
        const enrolment = makeEnrolment();
        server.use(
            http.get(apiUrl("/learning/me/enrolments"), () =>
                okResponse({ enrolments: [enrolment] })
            ),
            http.post(
                apiUrl(
                    "/learning/me/enrolments/64b7f0c2a1b2c3d4e5f60011/simulate-completion"
                ),
                () =>
                    okResponse({
                        enrolment: {
                            ...enrolment,
                            status: "completed",
                            progressPercent: 100,
                            completedAt: "2026-12-02T10:00:00.000Z",
                        },
                        course: makeCourse(),
                        updatedCompetency: {
                            competencyId: "S02",
                            currentLevel: 3,
                            confidenceScore: 0.9,
                        },
                        gapSummary: { readinessScore: 72 },
                    })
            ),
            http.get(apiUrl("/learning/me/learning-path"), () =>
                okResponse({
                    learningPath: {
                        readinessScore: 72,
                        totalHours: 14,
                        stages: [
                            {
                                stage: 1,
                                name: "Phase 1: Foundational Skill Recovery",
                                estimatedHours: 14,
                                courses: [makeCourse()],
                            },
                        ],
                    },
                })
            )
        );

        renderWithStore(<EnrolmentsPage />, { route: "/enrolments" });

        await waitFor(() => {
            expect(
                screen.getByRole("button", { name: /simulate completion/i })
            ).toBeInTheDocument();
        });

        fireEvent.click(
            screen.getByRole("button", { name: /simulate completion/i })
        );

        await waitFor(() => {
            expect(screen.getAllByText(/100%/i).length).toBeGreaterThan(0);
            expect(
                screen.getByText(
                    /course completed and competency updated to level 3/i
                )
            ).toBeInTheDocument();
        });
    });

    it("renders 3-stage LearningPathPage from API", async () => {
        server.use(
            http.get(apiUrl("/learning/me/learning-path"), () =>
                okResponse({
                    learningPath: {
                        readinessScore: 64,
                        totalHours: 24,
                        stages: [
                            {
                                stage: 1,
                                name: "Phase 1: Foundational Skill Recovery",
                                estimatedHours: 10,
                                courses: [makeCourse()],
                            },
                            {
                                stage: 2,
                                name: "Phase 2: Core Domain",
                                estimatedHours: 8,
                                courses: [],
                            },
                            {
                                stage: 3,
                                name: "Phase 3: Advanced Analytics",
                                estimatedHours: 6,
                                courses: [],
                            },
                        ],
                    },
                })
            )
        );

        renderWithStore(<LearningPathPage />, { route: "/path" });

        await waitFor(() => {
            expect(
                screen.getByText("Phase 1: Foundational Skill Recovery")
            ).toBeInTheDocument();
            expect(
                screen.getByText("Phase 2: Core Domain")
            ).toBeInTheDocument();
            expect(
                screen.getByText("Phase 3: Advanced Analytics")
            ).toBeInTheDocument();
        });
    });
});
