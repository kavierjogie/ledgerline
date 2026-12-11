import { z } from 'zod'
import { isValidISODate } from '@/lib/dates'
import { FREQUENCIES } from '@/lib/recurring'

/** Single source of truth: these schemas define the record types AND validate backups. */

const id = z.string().min(1).max(100)
const isoDate = z.string().refine(isValidISODate, 'Expected a YYYY-MM-DD date')
const timestamp = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Expected an ISO timestamp')
const cents = z.number().int().nonnegative().max(1e15)
const signedCents = z.number().int().min(-1e15).max(1e15)
const text = (max: number) => z.string().max(max)
const stamps = { createdAt: timestamp, updatedAt: timestamp }

export const PAYMENT_METHODS = ['Debit card', 'Credit card', 'Cash', 'EFT', 'Debit order', 'Mobile payment', 'Other'] as const
export const TX_KINDS = ['income', 'expense', 'transfer'] as const

/**
 * Transactions now hold only three things: confirmations of a scheduled recurring payment
 * (recurringId + occurrence), occasional additional income (income without recurringId), and
 * income/costs linked to an income opportunity. Older day-to-day records are kept as legacy data.
 */
export const transactionSchema = z.object({
  id,
  kind: z.enum(TX_KINDS),
  name: text(120).min(1),
  amountCents: cents.positive(),
  categoryId: text(100), // '' for transfers
  date: isoDate,
  description: text(1000).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  essential: z.boolean().optional(),
  recurringId: id.optional(),
  /** The scheduled date this transaction confirms (with recurringId). One confirmation per occurrence. */
  occurrence: isoDate.optional(),
  opportunityId: id.optional(),
  /** Who paid (opportunity income). Distinct names give the customer count; never required. */
  customer: text(120).optional(),
  /** Opportunity cost that was a once-off set-up cost rather than a running cost. */
  startup: z.boolean().optional(),
  transferFrom: text(80).optional(),
  transferTo: text(80).optional(),
  ...stamps,
})

export const recurringSchema = z.object({
  id,
  kind: z.enum(['income', 'expense']),
  name: text(120).min(1),
  amountCents: cents.positive(),
  categoryId: text(100), // '' for income sources
  frequency: z.enum(FREQUENCIES),
  /** Schedule anchor: every occurrence is computed from this date, so nothing needs confirming to keep projecting. */
  startDate: isoDate,
  active: z.boolean(),
  description: text(1000).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  essential: z.boolean().optional(),
  /** Set automatically when the amount is edited, so changes can be shown without a history table. */
  previousAmountCents: cents.positive().optional(),
  amountChangedOn: isoDate.optional(),
  ...stamps,
})

export const categorySchema = z.object({
  id,
  kind: z.enum(['income', 'expense']),
  name: text(60).min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isDefault: z.boolean(),
  essentialDefault: z.boolean().optional(),
  archived: z.boolean(),
  ...stamps,
})

// ── Legacy tables: no longer shown, kept so existing records survive and stay in backups ──
export const OVERALL_BUDGET = '__overall__'
export const budgetSchema = z.object({ id, categoryId: text(100), amountCents: cents, ...stamps })

export const goalSchema = z.object({
  id,
  name: text(80).min(1),
  targetCents: cents.positive(),
  targetDate: isoDate.optional(),
  notes: text(1000).optional(),
  archived: z.boolean(),
  ...stamps,
})

export const goalContributionSchema = z.object({
  id, goalId: id, amountCents: signedCents.refine((v) => v !== 0, 'Amount cannot be zero'), date: isoDate, note: text(300).optional(), ...stamps,
})

export const INVESTMENT_TYPES = ['Shares', 'ETFs', 'Unit trusts', 'Cryptocurrency', 'Fixed deposits', 'Savings accounts', 'Retirement annuity', 'Tax-free savings', 'Other'] as const
export const investmentSchema = z.object({
  id, name: text(80).min(1), type: z.enum(INVESTMENT_TYPES), notes: text(1000).optional(), archived: z.boolean(), ...stamps,
})

export const investmentFlowSchema = z.object({
  id,
  investmentId: id,
  kind: z.enum(['contribution', 'withdrawal']),
  amountCents: cents.positive(),
  /** For withdrawals: the part the user records as realised profit (or loss if negative). */
  realisedGainCents: signedCents.optional(),
  date: isoDate,
  note: text(300).optional(),
  ...stamps,
})

export const valuationSchema = z.object({ id, investmentId: id, valueCents: cents, date: isoDate, ...stamps })

export const ASSET_TYPES = ['Cash & bank', 'Property', 'Vehicle', 'Retirement fund', 'Other asset'] as const
export const LIABILITY_TYPES = ['Credit card', 'Personal loan', 'Vehicle finance', 'Home loan', 'Student loan', 'Store account', 'Other debt'] as const
export const balanceItemSchema = z.object({
  id, kind: z.enum(['asset', 'liability']), name: text(80).min(1), type: z.enum([...ASSET_TYPES, ...LIABILITY_TYPES]),
  notes: text(1000).optional(), archived: z.boolean(), ...stamps,
})
export const balanceValuationSchema = z.object({ id, itemId: id, valueCents: cents, date: isoDate, ...stamps })

/** v3 statuses. v2's 'planning' became 'preparing' (see migrateV2toV3). */
export const OPPORTUNITY_STATUSES = ['not-started', 'researching', 'preparing', 'finding-customers', 'in-progress', 'earning', 'paused', 'completed', 'abandoned'] as const

export const opportunityTaskSchema = z.object({
  id,
  text: text(300).min(1),
  /** Index of the guide stage this task came from; undefined for the user's own tasks. */
  stage: z.number().int().min(0).max(20).optional(),
  done: z.boolean(),
  dueDate: isoDate.optional(),
  detail: text(1000).optional(),
})

/** v4: money a customer has agreed to pay but hasn't yet. Never counted as income until received. */
export const outstandingSchema = z.object({
  id,
  customer: text(120).min(1),
  amountCents: cents.positive(),
  dueDate: isoDate.optional(),
  note: text(300).optional(),
})

/** v4: the user's own leads. Ledgerline never invents these. */
export const PROSPECT_STAGES = ['identified', 'researched', 'contacted', 'interested', 'proposal', 'won', 'lost'] as const
export const prospectSchema = z.object({
  id,
  name: text(120).min(1),
  stage: z.enum(PROSPECT_STAGES),
  notes: text(2000).optional(),
  updatedOn: isoDate,
  // Validation tracker fields. Optional, so earlier leads stay valid.
  /** Where you found them or how to reach them: their published contact, a directory, a referral. */
  source: text(200).optional(),
  contactedOn: isoDate.optional(),
  /** What they said, in your words. */
  response: text(500).optional(),
})

/** Inputs to the revenue/expense/profit calculator. All per month except startup. */
export const projectionAssumptionsSchema = z.object({
  pricePerCustomerCents: cents,
  customersPerMonth: z.number().min(0).max(1000),
  costPerCustomerCents: cents,
  fixedMonthlyCents: cents,
  hoursPerCustomer: z.number().min(0).max(1000),
  startupCostCents: cents,
})

export const opportunitySchema = z.object({
  id,
  catalogKey: text(60).optional(),
  name: text(100).min(1),
  description: text(2000),
  skills: z.array(text(80)).max(30),
  startupCost: text(200),
  timeCommitment: text(200),
  earningModel: text(300),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  firstSteps: z.array(text(300)).max(20),
  status: z.enum(OPPORTUNITY_STATUSES),
  notes: text(5000).optional(),
  estimatedMonthlyCents: cents.optional(),
  // v3 execution tracker. All optional so v2 records stay valid as they are.
  tasks: z.array(opportunityTaskSchema).max(200).optional(),
  deadline: isoDate.optional(),
  estimatedCostCents: cents.optional(),
  hoursInvested: z.number().min(0).max(100_000).optional(),
  assumptions: projectionAssumptionsSchema.optional(),
  // v4 execution and first-customer tracking. Optional, so v3 records stay valid.
  category: text(60).optional(),
  startedOn: isoDate.optional(),
  targetIncomeCents: cents.optional(),
  outstanding: z.array(outstandingSchema).max(200).optional(),
  prospects: z.array(prospectSchema).max(300).optional(),
  ...stamps,
})

// Opportunity settings (validated on read, like the profile).
export const SAVED_OPPORTUNITIES_KEY = 'savedOpportunities'
export const savedOpportunitiesSchema = z.array(text(60)).max(100)
export const MILESTONE_REVIEWS_KEY = 'milestoneReviews'
export const milestoneReviewsSchema = z.record(z.string().regex(/^\d+$/), z.object({ note: text(3000), reviewedOn: isoDate }))

// ── Income profile (stored in settings under PROFILE_KEY; settings values are validated on read) ──
export const PROFILE_KEY = 'incomeProfile'
export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export const WORK_MODES = ['remote', 'freelance', 'local', 'online'] as const
/** Activities an opportunity involves. The profile can mark some as ones to avoid. */
export const ACTIVITIES = ['Cold outreach', 'Client meetings', 'Teaching', 'Ongoing support', 'Marketing and content', 'Long projects'] as const
/** Kinds of service, so the profile can say which ones you're comfortable selling. */
export const SERVICE_TYPES = ['Websites', 'Web applications', 'Automation', 'AI integrations', 'Data and reporting', 'Tutoring and mentoring', 'Digital products', 'Contract development', 'Testing and documentation', 'Technical support', 'Admin support', 'Design and content'] as const

export const profileSchema = z.object({
  skills: z.array(z.object({
    name: text(60).min(1),
    level: z.enum(SKILL_LEVELS),
    enjoy: z.boolean(),
    improve: z.boolean(),
  })).max(100),
  experience: z.array(text(300).min(1)).max(50),
  certifications: z.array(text(200).min(1)).max(50),
  projects: z.array(z.object({ name: text(80).min(1), description: text(300) })).max(50),
  services: z.array(z.enum(SERVICE_TYPES)),
  avoid: z.array(z.enum(ACTIVITIES)),
  hoursPerWeek: z.number().min(0).max(80),
  workModes: z.array(z.enum(WORK_MODES)),
  startupBudgetCents: cents,
  /** ISO 3166 alpha-2. Optional so older profiles stay valid; treated as ZA when missing. */
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
  /** General area (city or province). Kept on this device; never sent for research. */
  region: text(80).optional(),
})

export const settingSchema = z.object({ key: text(60), value: z.unknown() })
export const backupLogSchema = z.object({ id, createdAt: timestamp, kind: z.enum(['json', 'csv']), recordCount: z.number().int().nonnegative() })

export type Transaction = z.infer<typeof transactionSchema>
export type TxKind = Transaction['kind']
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export type RecurringRule = z.infer<typeof recurringSchema>
export type Category = z.infer<typeof categorySchema>
export type Budget = z.infer<typeof budgetSchema>
export type Goal = z.infer<typeof goalSchema>
export type GoalContribution = z.infer<typeof goalContributionSchema>
export type Investment = z.infer<typeof investmentSchema>
export type InvestmentType = Investment['type']
export type InvestmentFlow = z.infer<typeof investmentFlowSchema>
export type InvestmentValuation = z.infer<typeof valuationSchema>
export type BalanceItem = z.infer<typeof balanceItemSchema>
export type BalanceValuation = z.infer<typeof balanceValuationSchema>
export type Opportunity = z.infer<typeof opportunitySchema>
export type OpportunityStatus = Opportunity['status']
export type OpportunityTask = z.infer<typeof opportunityTaskSchema>
export type OutstandingPayment = z.infer<typeof outstandingSchema>
export type Prospect = z.infer<typeof prospectSchema>
export type ProspectStage = Prospect['stage']
export type MilestoneReviews = z.infer<typeof milestoneReviewsSchema>
export type ProjectionAssumptions = z.infer<typeof projectionAssumptionsSchema>
export type IncomeProfile = z.infer<typeof profileSchema>
export type SkillLevel = (typeof SKILL_LEVELS)[number]
export type WorkMode = (typeof WORK_MODES)[number]
export type Activity = (typeof ACTIVITIES)[number]
export type ServiceType = (typeof SERVICE_TYPES)[number]
export type Setting = z.infer<typeof settingSchema>
export type BackupLogEntry = z.infer<typeof backupLogSchema>

/** Table name → record schema. Drives the Dexie schema check, backups and restore. */
export const TABLE_SCHEMAS = {
  transactions: transactionSchema,
  recurring: recurringSchema,
  categories: categorySchema,
  budgets: budgetSchema,
  goals: goalSchema,
  goalContributions: goalContributionSchema,
  investments: investmentSchema,
  investmentFlows: investmentFlowSchema,
  investmentValuations: valuationSchema,
  balanceItems: balanceItemSchema,
  balanceValuations: balanceValuationSchema,
  opportunities: opportunitySchema,
  settings: settingSchema,
  backupLog: backupLogSchema,
} as const
export type TableName = keyof typeof TABLE_SCHEMAS
export const TABLE_NAMES = Object.keys(TABLE_SCHEMAS) as TableName[]
