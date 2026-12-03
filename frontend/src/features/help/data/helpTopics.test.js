import { describe, expect, it } from "vitest";
import { HELP_SECTIONS } from "@/features/help/data/helpTopics";
import { PATHS } from "@/lib/paths";

const topics = HELP_SECTIONS.flatMap((section) => section.topics);
const byKey = (name) =>
    topics.find((topic) => topic.titleKey === `topics.${name}.title`);

describe("help topics", () => {
    it("links the built learner screens so they show as Available", () => {
        expect(byKey("gaps").to).toBe(PATHS.gaps);
        expect(byKey("recommendations").to).toBe(PATHS.recommendations);
        expect(byKey("quizzes").to).toBe(PATHS.quizzes);
    });

    it.each([
        "tutor",
        "labs",
        "content",
        "generate",
        "review",
        "trainerQuizzes",
        "overview",
        "analytics",
        "departments",
        "framework",
        "system",
    ])("leaves the unbuilt %s topic without a link", (name) => {
        expect(byKey(name)).toBeDefined();
        expect(byKey(name).to).toBeUndefined();
    });
});
