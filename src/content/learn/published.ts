import { isLessonPublishable, type PublishedLesson } from "@/lib/learn-content";

// Keep this list empty until each lesson has completed its required reviews.
const reviewedLessons: PublishedLesson[] = [];

export const publishedLessons = reviewedLessons.filter(isLessonPublishable);
