import { Download, Plus } from 'lucide-react'
import { PageHeader } from '@/components/common'
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui'
import { RecurringManager, TransactionTable, useTransactionDialog } from '@/components/transactions'
import { useCategories, useOpportunities, useRecurring, useTransactions } from '@/hooks/data'
import { transactionsCSV } from '@/lib/csv'
import { downloadText } from '@/lib/utils'
import { hashParam } from '@/lib/store'
import { today } from '@/lib/dates'

export default function Transactions() {
  const txs = useTransactions()
  const rules = useRecurring()
  const cats = useCategories()
  const opps = useOpportunities()
  const d = useTransactionDialog('expense')
  const exportCSV = () => downloadText(`ledgerline-transactions-${today()}.csv`, transactionsCSV(txs, cats.name, (id) => opps.find((o) => o.id === id)?.name ?? ''), 'text/csv')
  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every income, expense and transfer. Transfers between your own accounts are kept separate and never count as income or spending."
        actions={<>
          <Button variant="outline" onClick={exportCSV} disabled={!txs.length}><Download />Export CSV</Button>
          <Button onClick={() => d.add()}><Plus />Add transaction</Button>
        </>}
      />
      {d.dialog}
      <Tabs defaultValue={hashParam('tab') === 'recurring' ? 'recurring' : 'all'}>
        <TabsList>
          <TabsTrigger value="all">All transactions</TabsTrigger>
          <TabsTrigger value="recurring">Recurring ({rules.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all"><TransactionTable transactions={txs} onEdit={d.edit} emptyAction={<Button onClick={() => d.add()}><Plus />Add your first transaction</Button>} /></TabsContent>
        <TabsContent value="recurring"><RecurringManager rules={rules} /></TabsContent>
      </Tabs>
    </>
  )
}
