import React from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import { accountLabel, dateLabel, fill } from '../../../features/financial-analysis/format'
import type { AnalysisResult, Statement } from '../../../features/financial-analysis/types'

export interface IntakeNotices {
  duplicates: Array<{ file: string; duplicateOf: string }>
  failures: Array<{ file: string; reason: string }>
}

type Tone = 'red' | 'yellow' | 'blue' | 'green'
interface AlertItem {
  key: string
  tone: Tone
  text: string
}

const TONE_CLASS: Record<Tone, string> = {
  red: 'bg-red-50 border-red-200 text-red-800',
  yellow: 'bg-yellow-50 border-yellow-200 text-yellow-800',
  blue: 'bg-blue-50 border-blue-100 text-blue-800',
  green: 'bg-emerald-light/20 border-emerald-light text-emerald-dark',
}

interface Props {
  result: AnalysisResult
  statements: Statement[]
  applicantNames: Record<string, string>
  notices: IntakeNotices
}

const AlertsPanel: React.FC<Props> = ({ result, statements, applicantNames, notices }) => {
  const { t } = useLanguage()
  const byId = new Map(statements.map((s) => [s.id, s]))

  const items: AlertItem[] = [
    ...result.warnings.map<AlertItem>((w, i) => {
      const account = accountLabel(w.accountId)
      const statement = w.statementId ? byId.get(w.statementId) : undefined
      const from = dateLabel(w.from ?? statement?.periodStart ?? '')
      const to = dateLabel(w.to ?? statement?.periodEnd ?? '')
      switch (w.kind) {
        case 'gap':
          return { key: `w${i}`, tone: 'red', text: fill(t('fa.alerts.gap'), { account, from, to }) }
        case 'out_of_range':
          return { key: `w${i}`, tone: 'blue', text: fill(t('fa.alerts.outOfRange'), { account, from, to }) }
        case 'totals_mismatch':
          return { key: `w${i}`, tone: 'red', text: fill(t('fa.alerts.mismatch'), { account, from, to }) }
        case 'name_mismatch':
          return {
            key: `w${i}`, tone: 'yellow',
            text: fill(t('fa.alerts.nameMismatch'), { name: applicantNames[w.applicantId] ?? '', holder: w.detail ?? '' }),
          }
        case 'no_statements':
          return { key: `w${i}`, tone: 'red', text: fill(t('fa.alerts.noStatements'), { name: applicantNames[w.applicantId] ?? '' }) }
      }
    }),
    ...notices.failures.map<AlertItem>((f, i) => ({
      key: `f${i}`, tone: 'red', text: fill(t('fa.alerts.failed'), { file: f.file, reason: f.reason }),
    })),
    ...notices.duplicates.map<AlertItem>((d, i) => ({
      key: `d${i}`, tone: 'blue', text: fill(t('fa.alerts.duplicate'), { file: d.file, of: d.duplicateOf }),
    })),
  ]
  if (result.reviewCount > 0) {
    items.push({ key: 'pending', tone: 'yellow', text: fill(t('fa.alerts.pending'), { count: result.reviewCount }) })
  }

  const missingData = result.warnings.some((w) => w.kind === 'gap' || w.kind === 'no_statements') || notices.failures.length > 0
  if (missingData) {
    items.push(
      result.status === 'Approved'
        ? { key: 'note', tone: 'green', text: t('fa.alerts.approvedNote') }
        : { key: 'note', tone: 'yellow', text: t('fa.alerts.lowIncome') },
    )
  }
  if (items.length === 0) items.push({ key: 'none', tone: 'green', text: t('fa.alerts.none') })

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="w-5 h-5 text-emerald-primary" />
        <h3 className="text-lg font-semibold text-gray-800">{t('fa.alerts.title')}</h3>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.key} className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${TONE_CLASS[item.tone]}`}>
            {item.tone === 'green' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : item.tone === 'blue' ? <Info className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default AlertsPanel
