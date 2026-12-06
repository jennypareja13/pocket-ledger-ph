export type LessonReview = {
  adviserApproved: boolean;
  sourcesVerified: boolean | null;
  bisayaChecked: boolean;
};

export type PublishedLesson = {
  id: string;
  title: string;
  subtitle?: string;
  content: string;
  review: LessonReview;
};

export function isLessonPublishable(lesson: PublishedLesson): boolean {
  return (
    lesson.review.adviserApproved &&
    lesson.review.sourcesVerified !== false &&
    lesson.review.bisayaChecked
  );
}
