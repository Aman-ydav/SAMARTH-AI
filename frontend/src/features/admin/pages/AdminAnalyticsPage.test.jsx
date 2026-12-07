import { screen } from "@testing-library/react";
import { http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { i18n } from "@/i18n";
import { apiUrl, errorResponse, okResponse } from "@/mocks/fixtures/envelope";
import { expectAccessible } from "@/test/axeCheck";
import { renderWithProviders } from "@/test/renderWithProviders";
import { setupMockServer } from "@/test/mockServerLifecycle";
import AdminAnalyticsPage from "./AdminAnalyticsPage";
import AdminDepartmentsPage from "./AdminDepartmentsPage";
import AdminOverviewPage from "./AdminOverviewPage";

const server = setupMockServer();
const summary = {
    totalLearners: 60,
    activeLearnersLast30Days: 45,
    averageRoleReadiness: 68.5,
    courseCompletionRate: 42.3,
};

beforeEach(async () => {
    await i18n.changeLanguage("en");
});

describe("admin analytics pages", () => {
    it("shows loading, then KPI cards and an accessible dashboard", async () => {
        server.use(
            http.get(apiUrl("/admin/analytics/summary"), async () => {
                await new Promise((resolve) => setTimeout(resolve, 25));
                return okResponse({ summary });
            })
        );
        const { container } = renderWithProviders(<AdminOverviewPage />);
        expect(screen.getByRole("status")).toBeVisible();
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Admin overview",
            })
        ).toBeVisible();
        expect(await screen.findByText("60")).toBeVisible();
        expect(screen.getByText("45")).toBeVisible();
        expect(screen.getByText("68.5%")).toBeVisible();
        expect(screen.getByText("42.3%")).toBeVisible();
        await expectAccessible(container);
    });

    it("shows a translated empty state and a retryable error state", async () => {
        server.use(
            http.get(apiUrl("/admin/analytics/summary"), () =>
                okResponse({
                    summary: {
                        totalLearners: 0,
                        activeLearnersLast30Days: 0,
                        averageRoleReadiness: 0,
                        courseCompletionRate: 0,
                    },
                })
            )
        );
        const empty = renderWithProviders(<AdminOverviewPage />);
        expect(await screen.findByText("No learner data yet")).toBeVisible();
        await expectAccessible(empty.container);
        empty.unmount();

        server.use(
            http.get(apiUrl("/admin/analytics/summary"), () =>
                errorResponse(403, "FORBIDDEN")
            )
        );
        renderWithProviders(<AdminOverviewPage />);
        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("Analytics could not be loaded.");
        const retry = screen.getByRole("button", { name: "Try again" });
        retry.focus();
        expect(retry).toHaveFocus();
    });

    it("renders the heatmap, gaps and effectiveness with text alternatives", async () => {
        const { container } = renderWithProviders(<AdminAnalyticsPage />);
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Organisation analytics",
            })
        ).toBeVisible();
        expect(
            await screen.findByRole("img", {
                name: /heatmap of average competency levels/i,
            })
        ).toBeVisible();
        expect(
            screen.getByRole("img", {
                name: /bar chart of the 1 competencies/i,
            })
        ).toBeVisible();
        expect(
            screen.getByRole("img", {
                name: /average competency change across rolling/i,
            })
        ).toBeVisible();
        expect(container.querySelectorAll("table.sr-only")).toHaveLength(3);
        await expectAccessible(container);
    });

    it("translates training bucket labels in Hindi", async () => {
        await i18n.changeLanguage("hi");
        renderWithProviders(<AdminAnalyticsPage />);
        expect(
            await screen.findByRole("row", { name: /पिछले 30 दिन/ })
        ).toBeVisible();
        expect(
            screen.getByRole("row", { name: /पिछले 60 दिन/ })
        ).toBeVisible();
        expect(
            screen.getByRole("row", { name: /पिछले 90 दिन/ })
        ).toBeVisible();
    });

    it("renders departments in Hindi with labelled readiness progress", async () => {
        await i18n.changeLanguage("hi");
        renderWithProviders(<AdminDepartmentsPage />);
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "विभाग",
            })
        ).toBeVisible();
        expect(await screen.findByRole("table")).toBeVisible();
        expect(
            screen.getByRole("progressbar", {
                name: "Survey Operations की औसत भूमिका तैयारी: 68.5%",
            })
        ).toBeVisible();
    });
});
