import type { LessonReview } from "@/lib/learn-content";

export type DraftLesson = {
  id: string;
  title: string;
  subtitle?: string;
  content: string;
  review: LessonReview;
};

// Adviser-review drafts only. This module must not be imported by app routes or components.
export const draftLessons: DraftLesson[] = [
  {
    id: "the-installment-illusion",
    title: "The installment illusion",
    subtitle: "Hinay-hinay lang. Slow down.",
    review: { adviserApproved: false, sourcesVerified: null, bisayaChecked: false },
    content: `Why this matters. Most students in the survey agreed that paying in installments makes something feel cheaper than it really is. That feeling has a name: payment decoupling. Paying later separates the happy moment of buying from the painful moment of paying.

Illustrative example. A pair of shoes costs ₱3,600. The app shows "₱1,200 a month for 3 months." ₱1,200 sounds small. But the total is still ₱3,600, plus any fees. On a ₱5,000 monthly allowance, that is 24% of your allowance, every month, for 3 months. On a ₱3,000 allowance it is 40%.

What to do.
1. Look at the total first, installment second.
2. Compare the installment to your allowance, not to the price.
3. Ask: "Would I buy this if I had to pay all of it today?"

Try it in PocketVault. Use the Before you buy calculator to see the full cost before you tap pay later.

Takeaway: a small monthly number does not make a small purchase.

For learning only. Not financial advice.`,
  },
  {
    id: "fear-of-missing-a-deal",
    title: "Fear of missing a deal",
    subtitle: "Hunahunaa una. Think first.",
    review: { adviserApproved: false, sourcesVerified: null, bisayaChecked: false },
    content: `Why this matters. The most common impulse in the survey was the fear of missing a good deal. Countdown timers, "only 3 left," and vouchers that expire tonight are built to make you act before you think.

Illustrative example. A jacket drops from ₱1,500 to ₱1,200. You "save" ₱300, but you still spend ₱1,200 on something you did not plan to buy. A discount is only a saving if you were already going to buy it.

What to do.
1. Use the 24-hour rule. Put it in your cart or wishlist and come back tomorrow.
2. Sort it: need, want, or just a deal?
3. If it only feels urgent because of the timer, it is probably the timer.
4. There will be another sale. There will not be another allowance this month.

Takeaway: the deal does not disappear if you wait one day. Your money does disappear if you buy it.

For learning only. Not financial advice.`,
  },
  {
    id: "budgeting-a-3000-5000-allowance",
    title: "Budgeting a ₱3,000–₱5,000 allowance with BNPL",
    subtitle: "Pila ang akong kuwarta karon? How much money do I have now?",
    review: { adviserApproved: false, sourcesVerified: null, bisayaChecked: false },
    content: `Most students in the survey live on an allowance below ₱5,000. At that size, one or two installments can take a big share. The fix is a ceiling you set before you shop.

Illustrative example. Allowance: ₱4,000 a month.

Item — Amount
Essentials (fare, food, school) — ₱2,800
Savings — ₱400
Left to spend freely — ₱800
BNPL ceiling (half of what is left) — ₱400

The split above is an example, not a rule. Your essentials will be different.

What to do.
1. List what you must pay every month.
2. Decide a BNPL ceiling before you shop, and write it down.
3. Add up every installment from every app, not just one. They stack.
4. If this month's installments already hit your ceiling, you are done buying with BNPL this month.
5. Match due dates to the day your allowance arrives.

Try it in PocketVault. Set your BNPL monthly budget on the Budgets page and check it against the BNPL page.

Takeaway: decide how much BNPL you can carry before the app decides for you.

For learning only. Not financial advice.`,
  },
  {
    id: "before-you-buy-checklist",
    title: "Before you buy checklist",
    subtitle: "Ayaw pagdali. Do not rush.",
    review: { adviserApproved: false, sourcesVerified: null, bisayaChecked: false },
    content: `Ask these five questions before you tap pay later. If you cannot answer one, wait.

1. Need or want? If it is a want, can it wait a week?
2. What is the total? Price plus every fee, not the monthly number.
3. Does it fit my ceiling? Add it to all my other installments.
4. When is it due? Is my allowance in my hand by then?
5. What if I cannot pay? Who do I tell, and what do I give up first?

If you answered all five, buy it with a clear head. If not, close the app and come back tomorrow.

For learning only. Not financial advice.`,
  },
  {
    id: "when-repayments-start-to-squeeze",
    title: "When repayments start to squeeze",
    review: { adviserApproved: false, sourcesVerified: null, bisayaChecked: false },
    content: `The survey found that strain from BNPL repayments is present among students, though it was the mildest of the four areas measured. You are not alone, and noticing it early is the point of this lesson.

Five signs it is getting tight.
• Difficulty: paying for food, fare or school needs is harder because of an installment.
• Stress: worrying about due dates keeps you up or distracted.
• Feeling behind: you feel worse off than classmates because of what you owe.
• Social limits: you skip hanging out, events or trips to save for repayments.
• School: you cut back on things you need for classes, such as printing, projects or fare. (In the survey this was the lowest sign, but it is the one to catch first.)

If two or more sound familiar.
1. Stop taking new installments.
2. List every installment with its amount and due date.
3. Cover essentials first: food, fare, school.
4. Contact the provider before the due date. Ask what options exist. Do not wait until after you miss it.
5. Do not use one BNPL to pay another. That is how a small problem becomes a big one.
6. Tell someone you trust, such as a parent, a sibling or a close friend. Carrying it alone makes it heavier.

Takeaway: the earlier you act, the smaller the problem.

For learning only. Not financial advice.`,
  },
  {
    id: "what-bnpl-really-costs",
    title: "What BNPL really costs (SPayLater as the worked example)",
    subtitle: "Basaha una. Read first.",
    review: { adviserApproved: false, sourcesVerified: false, bisayaChecked: false },
    content: `Why this matters. The monthly number you see at checkout is not the price. Interest and a processing fee are added on top, and they change by person and by product. This lesson uses SPayLater because its rules are public. Charges below are from Shopee's Help Center as of December 5, 2026, and they can change.

Standard SPayLater charges
Charge — What Shopee says
Processing fee — 0% to 7% of the checkout amount, spread over the monthly payments
Interest — Up to 3.95% per month, set by your credit profile
Late charge — 2.5% to 5% per month on the overdue amount, including fees and interest

Shopee's own sample. Buying ₱10,000 over 6 months at 3.95% a month:
Monthly payment — ₱2,067.42
Interest over 6 months — ₱2,370.17
Processing fee (total) — ₱34.32
Total to repay — ₱12,404.52

That is ₱2,404.52 more than the price, about 24%.

Illustrative example for a student budget. The same terms on a ₱3,000 purchase come to about ₱3,721 in total, or about ₱620 a month for 6 months. Your own rate may be lower or higher. Always read the total on your checkout screen.

What a missed payment adds. If a ₱2,067.42 payment is overdue, the late charge is about ₱52 at 2.5% or ₱103 at 5%, for each month it stays overdue. Shopee also says late payment can freeze your use of SPayLater at checkout, restrict vouchers, create a record of late payments, and lower your credit limit.

What to do.
1. Find Total amount to repay before you confirm. Compare it with the cash price.
2. A longer plan lowers the monthly payment, but interest runs for more months. Check the new total before you switch.
3. 0% interest offers exist on some promotions and merchants. Shopee notes they do not carry over if you later switch to a longer plan.
4. If you pay through a payment center, pay at least 2 days before the due date, as Shopee advises.
5. Other products (GCredit/GGives, Maya, Atome, LazPayLater, TikTok PayLater) have their own rates and rules. Read each one. Do not assume they match SPayLater.

Takeaway: the real price is the total you repay, not the monthly payment.

For learning only. Not financial advice.

Sources
Checked on December 5, 2026. Verify every fee and rule on the official page before publishing a lesson.
• Shopee Help Center: How do I calculate my SPayLater installment?. Page opened. Source of the fees, the ₱10,000 sample, and the note on 0% promotions.
• Shopee Help Center: SPayLater terms. Search excerpt only, not opened. Source of the provider name and SEC statement.
• Shopee Help Center: Other SPayLater FAQs. Search excerpt only, not opened. Source of the late-payment consequences and the 2-day payment-center advice.

Sources
Checked on December 5, 2026. Verify every fee and rule on the official page before publishing.
• Shopee Help Center: How do I calculate my SPayLater installment?. Page opened. Source of the fees, the ₱10,000 sample, and the note on 0% promotions.
• Shopee Help Center: SPayLater terms. Search excerpt only, not opened. Source of the provider name and SEC statement.
• Shopee Help Center: Other SPayLater FAQs. Search excerpt only, not opened. Source of the late-payment consequences and the 2-day payment-center advice.
• SEC Memorandum Circular No. 18, s. 2019. Copy of the circular seen in search, not opened. Confirm the text on sec.gov.ph.
• Inquirer: SEC, government agencies boost crackdown on abusive lending practices. Search excerpt only, not opened. Source of the complaint channels (SEC, NBI, PNP).

Open items before publishing
• Lesson 6: fees for products other than SPayLater (GCredit/GGives, Maya, Atome, LazPayLater, TikTok PayLater), from each provider's current terms.
• Lesson 7: confirm the SEC circular and complaint channels on sec.gov.ph, and check whether any BSP rule applies to your products.
• Adviser review of every lesson.
• Native-speaker check of the Bisaya phrases.`,
  },
  {
    id: "your-rights-when-you-owe",
    title: "Your rights when you owe",
    subtitle: "Aduna kay katungod. You have rights.",
    review: { adviserApproved: false, sourcesVerified: false, bisayaChecked: false },
    content: `Why this matters. Most students will pay on time. But if you fall behind, you should know what a lender may and may not do, and where to go if a collector crosses the line.

What the SEC rule says. SEC Memorandum Circular No. 18, series of 2019, bans unfair debt collection by financing and lending companies and by the collectors they hire. The practices it covers include:
• threats, violence or criminal means,
• insults or profane language,
• false or deceptive statements,
• publishing or sharing a borrower's personal information,
• contacting people in your phone contacts who are not your named guarantors or co-makers.

The company stays responsible even when a third party does the collecting.

What this does not cover.
• These rules stop unfair collection. They do not cancel what you owe.
• Whether a rule applies to your product depends on who is lending to you. Shopee's help page says SPayLater is offered by Monee (Credit) Philippines, Inc., which it describes as regulated by the SEC. Check the company named in the terms of any app you use.
• Do not count on a legal limit to keep costs low. Read the rate on your own bill.

If a collector crosses the line.
1. Stay calm and do not argue. Save screenshots, messages, call logs and numbers.
2. Complaints about unfair debt collection can be filed with the SEC.
3. Harassment, fraud or scams can be reported to the NBI or the PNP.
4. If your personal data was misused, such as your contacts being messaged, you can also raise it with the National Privacy Commission.
5. Tell someone you trust. You do not have to handle it alone.

Takeaway: you owe the money, but you never owe anyone your dignity or your contacts' attention.

This lesson explains public rules. It is not legal advice.

Sources
Checked on December 5, 2026. Verify every fee and rule on the official page before publishing a lesson.
• SEC Memorandum Circular No. 18, s. 2019. Copy of the circular seen in search, not opened. Confirm the text on sec.gov.ph.
• Inquirer: SEC, government agencies boost crackdown on abusive lending practices. Search excerpt only, not opened. Source of the complaint channels (SEC, NBI, PNP).

Open items before publishing
• Confirm the SEC circular and complaint channels on sec.gov.ph, and check whether any BSP rule applies to your products.
• Adviser review of every lesson.
• Native-speaker check of the Bisaya phrases.`,
  },
];
