# Learn & Share — Stage 1 plan (revised)

Checked against commit `01a0e73`. Nothing is built until you approve.

**Blocker:** I couldn't find the lessons PDF ("PocketVault Learn & Share Stage 1 Lessons.pdf") in the project uploads. The only uploaded file is the logo image. Please attach it again. The lesson text will be copied from it word for word, so lesson wording isn't part of this plan.

## What you will see
- **Computer screen side menu:** Home, Budgets, (BNPL), Analysis, **Learn & Share**, More.
- **Phone bottom bar:** Home, Budgets, (BNPL), Analysis, **Learn & Share**. More moves to a "More" button at the top right, next to the sync badge. It opens the same More panel as before.
- **Learn & Share page** with two tabs that are separate page addresses (routes): **Learning Center** (`/learn`) and **Community** (`/learn/community`, "Coming soon": no posting, comments, reactions, profiles or backend).
- **Help page:** a new Learn & Share section covering both tabs, the Coming soon state, and that lessons are a reviewed draft.

## Fitting "Learn & Share" on phones without cutting it off
- With BNPL on there are 5 slots, each about 64 px wide on a 320 px phone. "Learn & Share" at the current 11 px is about 70 px on one line, so it wouldn't fit.
- The fix: let this label wrap to two centered lines ("Learn &" / "Share") with tight line spacing, and remove the forced single line from this item only. The bar is already at least 64 px tall, so two 11 px lines fit under the icon without making it taller. No ellipsis (…) cut-off, no smaller font.
- Other items keep one line. All items line up on the icon row.
- The browser check covers 320, 360 and 390 px widths, with BNPL on and off.

## Draft / unpublished enforcement
Every lesson carries review metadata in the code itself, and the app only shows a lesson when that metadata says it is approved.

```ts
type LessonGate = "survey-general" | "needs-current-source-verification";
type LessonReview = {
  adviserApproved: boolean;          // all false now
  sourcesVerified: boolean | null;   // null = not applicable (L1–5); false for L6–7
  bisayaChecked: boolean;            // native-speaker check, false now
};
type Lesson = {
  id: string; order: number; title: string;
  disclaimer: string;                // verbatim per lesson (L7 keeps the "not legal advice" text)
  blocks: LessonBlock[];             // verbatim paragraphs, lists, examples, Bisaya phrases, caveats
  gate: LessonGate; review: LessonReview;
  outstanding: string[];             // the PDF's open items for that lesson, verbatim
};
```
- `isLessonPublishable(l)` requires adviser approval. Lessons with `needs-current-source-verification` (Lessons 6–7) also require `sourcesVerified === true`. Lessons with Bisaya text also require `bisayaChecked`.
- `getPublishedLessons()` and `getLesson(id)` only return lessons that pass that check. Today that means no lessons, so Learning Center shows a calm empty state: "Lessons are being reviewed and will appear here soon."
- A lesson address (`/learn/<id>`) for an unapproved lesson shows "Lesson not found / not yet available". The page content and its address don't leak the draft text.
- Draft text still sits in the app files (the app's code bundle), so a technical person could find it. To avoid that, the draft lessons live in `src/content/learn/drafts.ts`, which no page imports. Only lessons moved to `published.ts` after approval get shipped. **Recommended**: this two-file split, which keeps unreviewed text out of the live app entirely. Approving a lesson later means: set its review flags, move it to `published.ts`, and the tests below must pass.
- No approval switch in the app or database. Approval is a reviewed code change only.

## Content fidelity rules
- Text is copied from the PDF exactly, in the PDF's order. Bisaya phrases, labels, examples, caveats and spelling are kept as written, with no corrections.
- The block types display the PDF's own text without adding words. Peso examples keep their "illustrative" label. Survey findings keep their descriptive wording, with no added causal or comparison claims.
- Lessons 6–7 never show "verified" or "current" wording. Their gate shows as "Pending verification" in the draft data.
- Open items (provider fee/rule check, SEC circular and complaint-channel check, adviser review of every lesson, Bisaya native-speaker check) stay listed in `outstanding` and in `roadmap.md` until you confirm them.

## Files touched
1. `src/lib/navigation.ts`: add a `learn` item (label "Learn & Share" on both screens). On phones it takes More's slot.
2. `src/routes/_shell.tsx`: add the icon, the two-line label rule for this item, and a top-bar "More" button beside the sync badge (at least 44 px, opens the existing panel, marked current on More pages).
3. New: `src/lib/learn-content.ts` (types and publish gate), `src/content/learn/drafts.ts` (verbatim PDF lessons, not imported by pages), `src/content/learn/published.ts` (empty list now).
4. New pages: `_shell.learn.tsx` (title and tabs layout), `_shell.learn.index.tsx`, `_shell.learn.$lessonId.tsx`, `_shell.learn.community.tsx`, each with its own title and description.
5. `src/routes/_shell.help.tsx`: Learn & Share help section.
6. Tests:
   - `navigation.test.ts`: order and labels on both screens, with BNPL on and off; More not in the phone bar; Learn & Share is active on sub-pages.
   - `learn-content.test.ts`:
     - all 7 draft lessons are present, in PDF order, with unique ids and none called "community"
     - every lesson has its disclaimer, and Lesson 7's is the legal one
     - Lessons 6–7 are gated `needs-current-source-verification`
     - no draft passes `isLessonPublishable`
     - `published.ts` is empty
     - Lessons 6–7 can't publish without `sourcesVerified` even when the adviser has approved them
     - the page files don't import `drafts.ts`
     - a few exact-text checks against the PDF wording
   - The help search test is updated if needed.

No dependencies, database, migrations, row security rules (RLS), Supabase calls, service worker, offline, sync, auth, data or BNPL changes.

## Remaining notes
- The phone top bar gets one more button. The space picker stays on its own row.
- The service worker may already cache visited pages. Real offline rules come in the later PR.

## Checks after building
Run vitest on the navigation and learn tests, then the full suite. Read the build log. Check the phone label at 320–390 px and the computer layout in the browser, if it can be done without accepting the privacy notice on your account.
