import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Receipt } from "lucide-react";
import { useApp, useSpace } from "@/components/app/AppProvider";
import { Empty, PageHeader, Panel, Stat } from "@/components/app/bits";
import { TxRow } from "@/components/app/TxRow";
import { SyncBadge } from "@/components/app/SyncBadge";
import { Button } from "@/components/ui/button";
import { PeriodFilter } from "@/components/app/PeriodFilter";
import { APP_NAME } from "@/lib/config";
import { formatPeriodLabel, periodDateRange, todayManila, type DatePeriod } from "@/lib/dates";
import { formatPHP } from "@/lib/money";
import { accountBalance, homeSpaceOverview, mainSpaces, spaceCash } from "@/lib/selectors";
import { periodTotalsBetween } from "@/lib/period-totals";
import { CoinStack } from "@/components/app/illustrations";
import { borrowTrackingEnabled } from "@/lib/borrow-actions";
import { borrowOutstandingByPerson } from "@/lib/borrow";

export const Route = createFileRoute("/_shell/")({
  head: () => ({
    meta: [
      { title: `Dashboard — ${APP_NAME}` },
      {
        name: "description",
        content: "Your balances, income, expenses and recent transactions at a glance.",
      },
      { property: "og:title", content: `Dashboard — ${APP_NAME}` },
      {
        property: "og:description",
        content: "Your balances, income, expenses and recent transactions at a glance.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { snap, openTx } = useApp();
  const { space, spaceId, accounts, categories, transactions } = useSpace();
  const [period, setPeriod] = useState<DatePeriod>("month");
  const [anchor, setAnchor] = useState(todayManila());
  if (!space || !spaceId) return null;
  const range = periodDateRange(period, anchor);
  const periodLabel = formatPeriodLabel(period, anchor);
  const t = periodTotalsBetween(spaceId, snap.transactions, range.from, range.to, categories);
  const cash = spaceCash(spaceId, snap.accounts, snap.transactions);
  const managed = homeSpaceOverview(spaceId, snap.spaces);
  const isManaged = space.data.type === "managed";
  const activeAccounts = accounts.filter((a) => !a.data.archived);
  const isMainSpace = mainSpaces(snap.spaces).some((item) => item.id === spaceId);
  const borrowOn = isMainSpace && borrowTrackingEnabled(snap, spaceId);
  const borrowBalances = borrowOn
    ? borrowOutstandingByPerson(
        transactions,
        snap.categories.filter((category) => category.space_id === spaceId),
      )
    : [];
  const borrowTotal = borrowBalances.reduce((sum, person) => sum + person.outstanding, 0);
  const repaidCategory = snap.categories.find(
    (category) => category.space_id === spaceId && category.data.system === "borrow_repaid",
  );

  return (
    <>
      <PageHeader
        title={space.data.name}
        subtitle={`${isManaged ? "Managed fund" : "Personal"} · ${periodLabel}`}
        actions={
          <PeriodFilter
            period={period}
            anchor={anchor}
            onPeriodChange={setPeriod}
            onAnchorChange={setAnchor}
          />
        }
      />
      <div className="mb-4 hidden md:block">
        <SyncBadge />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="col-span-2 lg:col-span-2">
          <Stat
            label={isManaged ? "Fund cash on hand" : "Available balance"}
            value={cash}
            hint={`${activeAccounts.length} active account(s)`}
            footer={
              <div className="relative z-10 mt-2 space-y-2">
                {activeAccounts.length === 0 ? (
                  <Link
                    to="/accounts"
                    className="inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-semibold text-[#CCF8FF] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CCF8FF]"
                  >
                    Add an account
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                ) : (
                  <>
                    <ul className="space-y-1.5">
                      {activeAccounts.slice(0, 4).map((account) => (
                        <li
                          key={account.id}
                          className="flex min-w-0 items-center justify-between gap-3 text-xs"
                        >
                          <span className="truncate text-white/80">{account.data.name}</span>
                          <span className="num shrink-0 font-semibold text-white">
                            {formatPHP(accountBalance(account.id, snap.transactions))}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {activeAccounts.length > 4 && (
                      <p className="text-xs text-white/80">+{activeAccounts.length - 4} more</p>
                    )}
                    <Link
                      to="/accounts"
                      className="inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-semibold text-[#CCF8FF] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CCF8FF]"
                    >
                      Manage accounts
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  </>
                )}
              </div>
            }
            tone={isManaged ? "managed" : undefined}
            variant="hero"
          />
        </div>
        <Stat label="Income" value={t.income} tone="income" hint={periodLabel} />
        <Stat label="Expenses" value={t.expense} tone="expense" hint={periodLabel} />
        <div className="col-span-2 lg:col-span-1">
          <Stat
            label="Net cash flow"
            value={t.net}
            tone="net"
            hint="Only reportable income and expense entries"
          />
        </div>
      </div>

      {borrowOn && (
        <Panel title="Money borrowed" className="mt-4">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted-foreground">Total still owed</span>
            <span className="num text-xl font-semibold">{formatPHP(borrowTotal)}</span>
          </div>
          {borrowBalances.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody owes you money.</p>
          ) : (
            <ul className="divide-y">
              {borrowBalances.map((person) => (
                <li key={person.key}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-primary"
                    onClick={() =>
                      repaidCategory &&
                      openTx({
                        preset: {
                          type: "income",
                          category_id: repaidCategory.id,
                          counterparty: person.name,
                        },
                      })
                    }
                  >
                    <span>{person.name}</span>
                    <span className="flex items-center gap-2">
                      <span className="num font-semibold">{formatPHP(person.outstanding)}</span>
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {managed.length > 0 && (
        <Panel title="Managed funds - held for others" className="mt-4">
          <p className="mb-2 text-xs text-muted-foreground">
            Not your personal money and not included in your balance
          </p>
          {managed.map((s) => (
            <div key={s.id} className="flex justify-between py-1 text-sm">
              <span>{s.data.name}</span>
              <span className="num font-medium">
                {formatPHP(spaceCash(s.id, snap.accounts, snap.transactions))}
              </span>
            </div>
          ))}
        </Panel>
      )}

      <div className="mt-4 w-full">
        <Panel
          title="Recent transactions"
          action={
            <Link to="/transactions" className="text-xs font-medium text-primary">
              See all
            </Link>
          }
        >
          {transactions.length === 0 ? (
            <Empty
              icon={<Receipt />}
              illustration={<CoinStack className="size-14" />}
              title="No transactions yet"
              action={
                <Button size="sm" onClick={() => openTx()}>
                  Add your first
                </Button>
              }
            >
              Record income, expenses or transfers. Everything saves on this device first.
            </Empty>
          ) : (
            <div className="-mx-2">
              {transactions.slice(0, 7).map((tx) => (
                <TxRow key={tx.id} tx={tx} />
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
