import { describe, expect, it } from "vitest";
import { draftLessons } from "@/content/learn/drafts";
import { isLessonPublishable } from "@/lib/learn-content";
import { publishedLessons } from "@/content/learn/published";

describe("Learn & Share publication safeguards", () => {
  it("does not publish any lesson before adviser review", () => {
    expect(publishedLessons).toEqual([]);
    expect(draftLessons).toHaveLength(7);
    expect(draftLessons.every((lesson) => !lesson.review.adviserApproved)).toBe(true);
  });

  it("requires adviser approval and a Bisaya check", () => {
    const ready = {
      id: "sample",
      title: "Sample",
      content: "Sample lesson",
      review: { adviserApproved: true, sourcesVerified: null, bisayaChecked: true },
    };
    expect(isLessonPublishable(ready)).toBe(true);
    expect(
      isLessonPublishable({ ...ready, review: { ...ready.review, adviserApproved: false } }),
    ).toBe(false);
    expect(
      isLessonPublishable({ ...ready, review: { ...ready.review, bisayaChecked: false } }),
    ).toBe(false);
  });

  it("requires source verification for lessons that have unresolved source checks", () => {
    const lesson = draftLessons.find((item) => item.id === "what-bnpl-really-costs");
    expect(lesson?.review.sourcesVerified).toBe(false);
    const rights = draftLessons.find((item) => item.id === "your-rights-when-you-owe");
    expect(rights?.review.sourcesVerified).toBe(false);
  });
});
