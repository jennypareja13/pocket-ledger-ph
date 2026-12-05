# Learn & Share — Stage 1 plan

Checked against commit `01a0e73`. Nothing is built until you approve.

## What you will see
- **Computer screen side menu:** Home, Budgets, (BNPL), Analysis, **Learn & Share**, More.
- **Phone bottom bar:** Home, Budgets, (BNPL), Analysis, **Learn**. More moves to a small "More" button in the top bar, next to the sync badge. It opens the same More panel as before.
- **Learn & Share page** with two tabs, each with its own page address (route):
  - **Learning Center** (`/learn`): about 6 official PocketVault lessons, such as "Why money is tracked to the centavo", "Transfers and fees", "Lending and repayments", "Budgets that work", "Using spaces for money you hold for others" and "BNPL: paying in instalments without double counting". Each lesson opens its own page (`/learn/<lesson>`) with short sections and tips.
  - **Community** (`/learn/community`): a clear "Coming soon" message that explains the future idea of sharing experiences. It has no posting, comments, reactions, profiles or sign-up.
- **Help page:** a new "Learn & Share" section that explains both tabs and the Coming soon state. The existing help search will find it.

## Route design
```text
_shell.learn.tsx             -> layout: page title + tab strip (Learning Center | Community) + <Outlet/>
_shell.learn.index.tsx       -> /learn            lesson list
_shell.learn.$lessonId.tsx   -> /learn/$lessonId  one lesson (unknown id -> friendly "Lesson not found")
_shell.learn.community.tsx   -> /learn/community  Coming soon
```
The tabs are real links, so the Community page never loads lesson code and lesson pages never load Community code. This keeps them separate for the later offline work. `community` is a fixed address, so it always wins over the `$lessonId` lesson address.

## Content structure (ready for offline later)
- New file `src/lib/learn-content.ts`: plain typed data with no network calls or imports from data, sync or the database.
  - `type Lesson = { id; title; summary; minutes; sections: { heading; body: string[] }[]; tips?: string[] }`
  - `export const LESSONS: readonly Lesson[]`, `getLesson(id)`
  - `export const LEARN_CONTENT_VERSION = 1` (for future offline cache use; no effect now)
- Community does not use this file.

## Files touched (smallest scope)
1. `src/lib/navigation.ts`: add a `learn` item (desktop label "Learn & Share", phone label "Learn"). On phones, `learn` takes More's slot. Widen the types. Make `isActiveNavItem("/learn")` cover the sub-pages too (that rule already exists).
2. `src/routes/_shell.tsx`: add a `GraduationCap` icon to `NAV_ICONS`. In the phone top bar, add a "More" icon button (`Menu`, aria-label "More", at least 44 px) beside `SyncBadge`, wired to the existing `moreOpen` panel and `aria-current` when a More page is active. Remove nothing else.
3. New: `src/lib/learn-content.ts`, plus the 4 route files above (each with its own `head()` title and description).
4. `src/routes/_shell.help.tsx`: add the Learn & Share help section.
5. Tests: update `src/test/navigation.test.ts` (desktop order with and without BNPL; phone shows Learn and no More; active state for `/learn/community` and `/learn/<id>`). Add `src/test/learn-content.test.ts` (unique lesson ids, no id equals "community", every lesson has at least one section, `getLesson` returns undefined for an unknown id). Update `help-search.test.ts` only if it lists sections.

The plan adds no dependencies, database tables, migrations, row security rules (RLS), Supabase calls or backend code. It makes no changes to `public/sw.js`, `service-worker.ts`, sync, auth, data or BNPL.

## Conflicts and decisions to note
- **Phone top bar is crowded.** It already wraps the logo, sync badge and space picker. The More button goes on the first row beside the sync badge, and the space picker stays on its own row. Very narrow phones (320 px) need a check.
- **No More in the bottom bar on phones.** People used to the old spot will find it at the top right. The More panel and its pages stay the same.
- **Phone label length.** "Learn & Share" is too long for a 5-item bar, so phones show "Learn". The page title still says "Learn & Share".
- **Offline today.** The service worker may already cache visited pages, including the new ones. Stage 1 does not change that. Real offline rules (lessons yes, Community no) come in the later PR.
- **Old `/reports` page** remains unchanged.

## Checks after building
Run vitest on the navigation, learn-content and help tests, then the full suite. Read the build log. Check phone and computer sizes in the browser, if the privacy notice allows it without accepting on your account.
