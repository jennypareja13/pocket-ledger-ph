# Learn & Share — completion plan (Community first)

## 1. What Stage 1 already provides (checked in code, main at bbd8581)
- Pages: /learn (Learning Center), /learn/<lesson> (opens only published lessons), /learn/community ("Coming soon" panel with Learning Center / Community tabs).
- Lessons: all seven stay in src/content/learn/drafts.ts; the published list is empty; gates (adviser approval, source verification for 6–7, Bisaya check) live in src/lib/learn-content.ts.
- Tests: learn-content.test.ts and learn-pages.test.tsx.
- Cloud data today holds only `feedback` and `ledger_records`. Nothing for Community exists.

What remains: the whole Community feature, offline readiness for lessons (later, separate PR), and publishing lessons (only after review; not part of this plan).

## 2. Smallest useful first Community release (Stage 2)
- Feed: newest-first list of BNPL experience posts, loaded 20 at a time.
- Create post: signed-in users only; text only (no images/links preview), with an optional BNPL provider tag; 10–1,000 characters.
- Post details page: /learn/community/<post>, shows the full post.
- Own posts: author can edit or delete their own post. Delete removes it from everyone's view.
- Report a post: one button, choose a reason.
- Not in Stage 2: comments, reactions, profiles, photos, following, notifications. Reason: each adds a new abuse and moderation surface before there is any way to moderate. Comments could come in Stage 3; reactions after.

## 3. Data model and backend
This needs Lovable Cloud tables and access rules. Existing sign-in is reused; no anonymous posting.
- `community_posts`: id, author_id, display_name (copied at post time), provider_tag (optional), body, status (visible / hidden), created_at, edited_at.
- `community_reports`: id, post_id, reporter_id, reason, created_at; one report per person per post.
- Access rules:
  - Read posts: signed-in users only, and only visible posts (author also sees own hidden posts, marked "hidden").
  - Create/edit/delete: only the author, only their own rows; status cannot be changed by the author.
  - Reports: a user can create a report and see only their own; admins (existing server-set role, same as feedback) can read all and hide/unhide posts.
- Automatic hide: a post is hidden by the database once 3 different users report it.
- Posts never touch ledger, BNPL or space data; nothing from a user's finances is attached.
- One migration file, applied only after Jenny approves.

## 4. Privacy, abuse and moderation
- Identity: no real name or email shown. The display name choice is Jenny's (see section 7).
- Reminder before posting: "Do not share account numbers, full names, phone numbers or addresses."
- Spam limits enforced in the database: at most 5 posts per user per day, minimum length, no duplicate body within 24 hours.
- Ownership: only the author edits/deletes; edits show "Edited".
- Without a moderator page: reports pile up; automatic hide at 3 reports; an admin can hide/unhide using the database. A proper moderator screen would be a later stage.
- Delete is permanent removal for the user; reports for that post are removed with it.

## 5. Offline boundaries
- /learn/community requires internet: when offline, show "Community needs an internet connection" and disable posting. Nothing is queued offline (it does not use the ledger sync queue).
- Lessons offline prep stays a separate later PR. No change to public/sw.js or any offline/sync/store files.

## 6. Testing, Help, files, dependencies
- Files (estimated):
  - New: migration (posts, reports, rules, limits, auto-hide); src/lib/community-service.ts (all data calls); routes _shell.learn.community.index.tsx (feed) and _shell.learn.community.$postId.tsx; small components for post card, post form, report dialog.
  - Changed: _shell.learn.community.tsx becomes the Community layout; _shell.help.tsx Community section; tests.
- Tests: input checks (length, provider tag), owner-only edit/delete buttons, offline message, Help text; database rule checks for cross-user edit refused, signed-out read refused, auto-hide at 3 reports, daily limit.
- Dependencies: none.
- Branch: new feature branch (e.g. community-stage-2) and a PR; nothing on main, no publish.

## 7. Decisions Jenny must approve before building
1. Approve adding the two Cloud tables and their access rules (database change).
2. Public identity: (a) a nickname each user picks once, (b) an automatic name like "Member 4821", or (c) fully anonymous label "PocketVault member". Recommended: (a) with (b) as default.
3. Who can read the feed: signed-in users only (recommended) or also signed-out visitors.
4. Auto-hide threshold (3 reports suggested) and daily post limit (5 suggested).
5. Report reasons list (suggested: spam, personal information, harassment, misleading advice, other).
6. Whether posts need a "Not financial advice" note under each post.
7. Whether Stage 3 (comments) should be planned next.

## Technical details
- Rules use `(select auth.uid())`, `TO authenticated`, indexes on (status, created_at desc), (author_id, created_at desc), reports (post_id), unique (post_id, reporter_id).
- Limits and auto-hide via triggers (security definer, fixed search_path); admin check reads app_metadata.role as feedback does.
- Feed reads through React Query in community-service.ts; online check via navigator.onLine guarded for server rendering.
