import { useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useApp, useSpace } from "@/components/app/AppProvider";
import { PageHeader, Panel } from "@/components/app/bits";
import { APP_NAME } from "@/lib/config";
import { bnplEnabled } from "@/lib/bnpl-actions";
import { borrowTrackingEnabled } from "@/lib/borrow-actions";
import { mainSpaces } from "@/lib/selectors";
import { matchesHelpSearch } from "@/lib/help-search";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_shell/help")({
  head: () => ({
    meta: [
      { title: `Help — ${APP_NAME}` },
      {
        name: "description",
        content: "Guides and answers for using your PocketVault ledger.",
      },
      { property: "og:title", content: `Help — ${APP_NAME}` },
      {
        property: "og:description",
        content: "Guides and answers for using your PocketVault ledger.",
      },
    ],
  }),
  component: Help,
});

function HelpPanel({
  query,
  searchText,
  title,
  children,
}: {
  query: string;
  searchText: string;
  title: string;
  children: ReactNode;
}) {
  if (!matchesHelpSearch(query, searchText)) return null;
  return <Panel title={title}>{children}</Panel>;
}

function Help() {
  const [search, setSearch] = useState("");
  const { snap } = useApp();
  const { space } = useSpace();
  const isPersonalSpace = !!space && mainSpaces(snap.spaces).some((item) => item.id === space.id);
  const bnplOn = isPersonalSpace && !!space && bnplEnabled(snap, space.id);
  const borrowOn = isPersonalSpace && !!space && borrowTrackingEnabled(snap, space.id);
  const searchableSections = [
    "Spaces Personal Managed sub-space Main Space archive delete categories switch space accounts transactions budgets loans borrowers",
    "Accounts balances cash bank e-wallet savings opening balance income expenses transfers movements corrections",
    "Transactions add expense income transfer date amount account category note groceries salary editing records",
    "Budgets monthly spending limit expense category Food Transport recorded spending remaining over month space",
    "Analysis reportable income expenses selected period net cash flow expense shares category trends transfers Borrow excluded reports",
    "Buy now pay later BNPL installment provider purchase plan schedule upcoming overdue payments platform payment monthly allowance budget settings Before you buy calculator purchase price fee interest estimated late fee first due date repayment estimate",
    "Borrow tracking lend money Borrow category expense repayment income Borrow repaid person outstanding balance Money borrowed excluded income expense budget Analysis",
    "Offline support preparation cache readiness reconnect retry password reset reset-password privacy notice privacy-notice sensitive query internet connection",
    "Exporting backing up CSV date range JSON backup restore records private secure import Settings sync",
    "Finding pages navigation icons sidebar More mobile bottom navigation Accounts Spaces categories Settings Help highlighted nested page",
    "Keyboard assistive technology Left Right Arrow transaction tabs Home End Expense Transfer Enter Space focus screen reader progress bars loading messages",
    "Learn Share Learning Center educational lessons Community social feed Coming soon read lessons posts comments offline",
    "Quick troubleshooting missing BNPL Borrow category budget transactions account balance sync status backup restore password",
  ] as const;
  const visibleSectionCount = searchableSections.filter((section) =>
    matchesHelpSearch(search, section),
  ).length;

  return (
    <>
      <PageHeader
        title="Help"
        subtitle="Simple guides to help you keep your money records clear and organized."
      />

      <div className="mb-6 space-y-2">
        <label htmlFor="help-search" className="sr-only">
          Search Help
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="help-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search Help topics..."
            className="pl-9 pr-12"
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear Help search"
              className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
              onClick={() => setSearch("")}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
        {search && (
          <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
            {visibleSectionCount} {visibleSectionCount === 1 ? "topic" : "topics"} found
          </p>
        )}
      </div>

      {(!search || matchesHelpSearch(search, searchableSections[0] ?? "")) && (
        <div className="mb-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-sm font-semibold text-foreground">Start here</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose the right space, add your accounts, then record income, expenses and transfers.
            Your account balances are calculated from the movements you record.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <Link className="font-medium text-primary underline underline-offset-4" to="/spaces">
              Spaces & categories
            </Link>
            <Link className="font-medium text-primary underline underline-offset-4" to="/accounts">
              Accounts
            </Link>
            <Link
              className="font-medium text-primary underline underline-offset-4"
              to="/transactions"
            >
              Transactions
            </Link>
          </div>
        </div>
      )}

      {search && visibleSectionCount === 0 ? (
        <div
          className="rounded-2xl border border-dashed border-border/80 bg-card/60 px-6 py-10 text-center"
          role="status"
        >
          <p className="font-medium text-foreground">No Help topics found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different word or clear your search.
          </p>
        </div>
      ) : null}

      <div className="space-y-4">
        <HelpPanel query={search} searchText={searchableSections[0]} title="Spaces">
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              A space keeps a set of accounts, transactions and budgets separate from other spaces.
              Use a Personal space for your own money. Use a Managed sub-space for money you hold
              for someone else; it is kept separate from your personal balance.
            </p>
            <p>
              Your primary Personal space is the Main Space. BNPL and Borrow tracking are available
              in Personal spaces, not Managed sub-spaces, and each Personal space has its own
              settings. Switch spaces using the picker at the top of the app.
            </p>
            <p>
              You can archive a space to hide it from normal use. An empty secondary Personal space
              must be archived before it can be deleted. Spaces with accounts, transactions,
              budgets, loans, borrowers or child spaces cannot be deleted, and the Main Space is
              protected.
            </p>
            <Link className="font-medium text-primary underline underline-offset-4" to="/spaces">
              Manage spaces and categories
            </Link>
          </div>
        </HelpPanel>

        <HelpPanel query={search} searchText={searchableSections[1]} title="Accounts and balances">
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Add an account for each place you keep money, such as cash, a bank account, an
              e-wallet or savings. Give it a name and enter its opening balance if it already
              contains money.
            </p>
            <p>
              PocketVault calculates an account balance from its opening balance and recorded
              movements. Income adds money, expenses subtract money, and transfers move money
              between accounts. A transfer is not income or an expense.
            </p>
            <p>
              If a balance looks wrong, check that you are viewing the correct space and account,
              then review the transactions and any opening-balance corrections.
            </p>
            <Link className="font-medium text-primary underline underline-offset-4" to="/accounts">
              Open Accounts
            </Link>
          </div>
        </HelpPanel>

        <HelpPanel query={search} searchText={searchableSections[2]} title="Transactions">
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Use Add transaction to record an Expense, Income or Transfer. Choose the date, amount,
              account and a category when one applies. Add a note if you need context for the entry.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Expense: money leaving an account, such as groceries.</li>
              <li>Income: money entering an account, such as salary.</li>
              <li>Transfer: money moved from one of your accounts to another.</li>
            </ul>
            <p>
              Example: record ₱250 spent on groceries as an Expense from your Cash account. If you
              move ₱1,000 from Cash to your Bank account, record a Transfer between those accounts
              instead of recording income and an expense.
            </p>
            <p>
              Use the Transactions page to review your records. Editing an entry updates the
              recorded movement and the balance derived from it.
            </p>
            <Link
              className="font-medium text-primary underline underline-offset-4"
              to="/transactions"
            >
              View transactions
            </Link>
          </div>
        </HelpPanel>

        <HelpPanel query={search} searchText={searchableSections[3]} title="Budgets">
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              A budget sets a monthly spending limit for an expense category. Create one for
              categories you want to watch, such as Food or Transport. The page compares recorded
              spending with the limit and shows what remains or how much you are over.
            </p>
            <p>
              Example: if your Food budget is ₱4,000 and you have recorded ₱2,500 in Food expenses,
              ₱1,500 remains for that month.
            </p>
            <p>
              Budgets are separate by space. Check the selected space and month if a budget is
              missing from the page.
            </p>
            <Link className="font-medium text-primary underline underline-offset-4" to="/budgets">
              Open Budgets
            </Link>
          </div>
        </HelpPanel>

        <HelpPanel query={search} searchText={searchableSections[4]} title="Analysis">
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Analysis summarizes reportable income and expenses for the selected period. It
              includes net cash flow, expense shares by category and income-versus-expense trends.
              Use the period selector to change the dates being reviewed.
            </p>
            <p>
              Transfers are movements between your own accounts, not income or expenses. Borrow
              tracking entries are also excluded from income and expense reports.
            </p>
            <Link className="font-medium text-primary underline underline-offset-4" to="/analysis">
              Open Analysis
            </Link>
          </div>
        </HelpPanel>

        <HelpPanel
          query={search}
          searchText={searchableSections[5]}
          title="Buy now, pay later (BNPL)"
        >
          <div className="space-y-3 text-sm text-muted-foreground">
            {!isPersonalSpace ? (
              <p>
                BNPL tracking is available in Personal spaces, not Managed sub-spaces. Switch to a
                Personal space to view its BNPL status and plans.
              </p>
            ) : bnplOn ? (
              <>
                <p>
                  BNPL helps you track purchases paid through installment providers. Add a plan with
                  its purchase details and installment schedule, then review upcoming and overdue
                  amounts on the BNPL page. When an installment reminder is scheduled for today, a
                  notification-style reminder appears near the top of the BNPL page with the
                  purchase, provider, due date and remaining amount. The reminder schedule includes
                  a one-week heads-up, daily countdown reminders from five days before the due date,
                  and a due-day reminder. These are in-app reminders, not phone push notifications.
                </p>
                <p>
                  When you pay a provider, record the platform payment in BNPL so the related
                  installments are updated together. You can also review your own monthly allowance
                  and budget limits there.
                </p>
                <Link className="font-medium text-primary underline underline-offset-4" to="/bnpl">
                  Open BNPL
                </Link>
              </>
            ) : (
              <>
                <p>
                  BNPL tracking is currently turned off in this Personal space, so its page is
                  hidden from navigation. Your existing BNPL records are preserved. You can turn
                  tracking back on in Settings.
                </p>
                <Link
                  className="font-medium text-primary underline underline-offset-4"
                  to="/settings"
                >
                  Open Settings
                </Link>
              </>
            )}
          </div>
        </HelpPanel>

        <HelpPanel query={search} searchText={searchableSections[6]} title="Borrow tracking">
          <div className="space-y-3 text-sm text-muted-foreground">
            {!isPersonalSpace ? (
              <p>
                Borrow tracking is available in Personal spaces, not Managed sub-spaces. Switch to a
                Personal space to check its setting.
              </p>
            ) : borrowOn ? (
              <>
                <p>
                  Use Borrow when you lend money to someone. Add an Expense with the Borrow category
                  and choose or enter the person's name. When they pay you back, add an Income with
                  the Borrow repaid category and choose the same person.
                </p>
                <p>
                  Example: record ₱500 lent to Ana as Borrow. When Ana returns ₱200, record ₱200 as
                  Borrow repaid for Ana. PocketVault shows the remaining amount she owes.
                </p>
                <p>
                  Borrow and Borrow repaid entries affect account balances, but are excluded from
                  income, expense, budget and Analysis totals. If a person is not available when
                  recording repayment, check that they still have an outstanding balance.
                </p>
              </>
            ) : (
              <>
                <p>
                  Borrow tracking is currently turned off in this Personal space. Its categories are
                  hidden when creating new transactions, and the Money borrowed panel is not shown.
                  Existing Borrow records are preserved.
                </p>
                <p>
                  To use it, turn on Borrow tracking in Settings for this Personal space. It is
                  optional and does not change the way ordinary income or expenses are recorded.
                </p>
                <Link
                  className="font-medium text-primary underline underline-offset-4"
                  to="/settings"
                >
                  Open Settings
                </Link>
              </>
            )}
          </div>
        </HelpPanel>

        <HelpPanel
          query={search}
          searchText={searchableSections[7]}
          title="Exporting and backing up"
        >
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Settings lets you export the selected space's transactions to CSV for a date range or
              download a JSON backup of your records. A backup can be used with the app's restore
              option.
            </p>
            <p>
              Keep backup files somewhere private and secure because they contain personal financial
              information. When restoring, existing records are left unchanged and only new records
              are imported.
            </p>
            <Link className="font-medium text-primary underline underline-offset-4" to="/settings">
              Open Settings & sync
            </Link>
          </div>
        </HelpPanel>

        <HelpPanel
          query={search}
          searchText={searchableSections[8]}
          title="Finding pages in the navigation"
        >
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Navigation icons are visual shortcuts shown beside page names. The text label is the
              clearest guide to each destination. On desktop, the main pages appear in the sidebar
              and the remaining pages are under More. On mobile, use the bottom navigation and open
              More for Accounts, Spaces & categories, Settings and Help.
            </p>
            <p>
              The highlighted item shows the section you are currently viewing, including when you
              open a nested page. If you are unsure what an icon means, use its page label rather
              than relying on the picture alone.
            </p>
          </div>
        </HelpPanel>

        <HelpPanel
          query={search}
          searchText={searchableSections[9]}
          title="Keyboard and assistive technology"
        >
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Use Left and Right Arrow to move between the three transaction types. Home selects
              Expense; End selects Transfer. Enter or Space activates the focused tab.
            </p>
            <p>
              Budget progress bars announce the category and actual percentage used. Loading
              messages are announced while content is being prepared.
            </p>
          </div>
        </HelpPanel>

        <HelpPanel query={search} searchText={searchableSections[10]} title="Quick troubleshooting">
          <div className="space-y-3 text-sm text-muted-foreground">
            <div>
              <p className="font-medium text-foreground">I cannot see BNPL in the menu.</p>
              <p>
                BNPL appears when tracking is enabled in the selected Personal space. Switch out of
                any Managed sub-space and check Settings.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">The Borrow category is missing.</p>
              <p>
                Borrow categories are available when Borrow tracking is enabled in the selected
                Personal space. Check Settings and make sure you are not in a Managed sub-space.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">My budget or transactions look missing.</p>
              <p>
                First check the selected space and date or month filter. Records and budgets are
                kept separate by space.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">My account balance does not match.</p>
              <p>
                Review the account's opening balance, transactions and transfers. Analysis totals
                are not the same as an account balance because transfers are not income or expenses.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">
                A password reset or privacy page will not open offline.
              </p>
              <p>
                For safety, password reset and privacy notice pages are never saved for offline use.
                Sign-in and security links with sensitive query parameters also require an internet
                connection. Reconnect before opening those pages.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground">I still need help.</p>
              <p>
                Check the Sync status in the app, then review Settings & sync for backup and restore
                options. Do not share your password or backup file with anyone.
              </p>
            </div>
          </div>
        </HelpPanel>
        <HelpPanel query={search} searchText={searchableSections[11]} title="Learn & Share">
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Learn & Share has two areas. The Learning Center contains PocketVault educational
              lessons. Community is planned as a place for people to share experiences, but it is
              not available yet and does not accept posts, comments or reactions in this stage.
            </p>
            <p>
              Lessons are being prepared for adviser review. They will appear in the Learning Center
              only after the required review and verification steps are complete.
            </p>
            <Link className="font-medium text-primary underline underline-offset-4" to="/learn">
              Open Learn & Share
            </Link>
          </div>
        </HelpPanel>
      </div>
    </>
  );
}
