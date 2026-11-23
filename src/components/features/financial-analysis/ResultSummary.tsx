import React from 'react'
import { Calculator } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import { DEFAULT_RULES, formatRatio } from '../../../features/financial-analysis/engine'
import { fill, formatMoney, monthLabel } from '../../../features/financial-analysis/format'
import type { AnalysisResult, AnalysisStatus } from '../../../features/financial-analysis/types'

const STATUS_CLASS: Record<AnalysisStatus, string> = {
  Approved: 'bg-emerald-light/20 text-emerald-dark border-emerald-primary',
  Denied: 'bg-red-50 text-red-700 border-red-300',
  'Needs review': 'bg-yellow-50 text-yellow-800 border-yellow-300',
}

interface Props {
  result: AnalysisResult
  rent: number
  incomeApplicants: Array<{ id: string; name: string }>
  nonIncomeNames: string[]
}

const ResultSummary: React.FC<Props> = ({ result, rent, incomeApplicants, nonIncomeNames }) => {
  const { t, language } = useLanguage()
  const threshold = DEFAULT_RULES.approvalThreshold.toFixed(1)
  const ratio = formatRatio(result.combinedItrr)
  const hasMismatch = result.warnings.some((w) => w.kind === 'totals_mismatch')

  const statusLabel = { Approved: t('fa.result.approved'), Denied: t('fa.result.denied'), 'Needs review': t('fa.result.needsReview') }[result.status]
  const reason =
    result.status === 'Approved'
      ? fill(t('fa.reason.approved'), { ratio, threshold })
      : result.status === 'Denied'
        ? fill(t('fa.reason.denied'), { ratio, threshold })
        : hasMismatch
          ? t('fa.reason.mismatch')
          : fill(t('fa.reason.needsReviewLow'), { ratio, threshold })

  const resultFor = (id: string) => result.applicants.find((a) => a.applicantId === id)

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
      <div className="flex items-center gap-2 mb-6">
        <Calculator className="w-6 h-6 text-emerald-primary" />
        <h2 className="text-xl font-bold text-gray-800">{t('fa.result.title')}</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className={`rounded-lg border-2 p-4 ${STATUS_CLASS[result.status]}`}>
          <p className="text-xs font-medium uppercase tracking-wider opacity-80">{t('fa.result.title')}</p>
          <p className="text-2xl font-bold mt-1">{statusLabel}</p>
          <p className="text-sm mt-2">{reason}</p>
        </div>
        <div className="rounded-lg border border-gray-200 p-4">
          <p className="text-sm font-medium text-gray-600">{t('fa.result.combinedItrr')}</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">{ratio}</p>
          <p className="text-xs text-gray-500 mt-2">{t('fa.result.required')}</p>
        </div>
        <div className="rounded-lg border border-gray-200 p-4">
          <p className="text-sm font-medium text-gray-600">{t('fa.result.combinedTotal')}</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">{formatMoney(result.combinedTotal)}</p>
          <p className="text-xs text-gray-500 mt-2">
            {t('fa.result.rent')}: {formatMoney(rent)}
          </p>
        </div>
      </div>

      <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-3">{t('fa.result.summary')}</h3>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('fa.result.month')}</th>
              {incomeApplicants.map((a) => (
                <th key={a.id} className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {a.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {result.months.map((month) => (
              <tr key={month} className="hover:bg-gray-50">
                <td className="px-4 py-2 text-sm font-medium text-gray-800">{monthLabel(month, language)}</td>
                {incomeApplicants.map((a) => {
                  const r = resultFor(a.id)
                  const total = r?.monthTotals[month] ?? 0
                  return (
                    <td key={a.id} className="px-4 py-2 text-sm text-right text-gray-700">
                      {formatMoney(total)}
                      <span className={`ml-2 text-xs ${(r?.monthItrr[month] ?? 0) >= DEFAULT_RULES.approvalThreshold ? 'text-emerald-primary' : 'text-gray-400'}`}>
                        {formatRatio(r?.monthItrr[month] ?? 0)}x
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50">
            <tr>
              <td className="px-4 py-3 text-sm font-semibold text-gray-800">{t('fa.result.sixMonths')}</td>
              {incomeApplicants.map((a) => {
                const r = resultFor(a.id)
                return (
                  <td key={a.id} className="px-4 py-3 text-sm text-right font-semibold text-gray-800">
                    {formatMoney(r?.sixMonthTotal ?? 0)}
                    <span className="ml-2 text-xs text-gray-500">
                      {t('fa.result.itrr')} {formatRatio(r?.sixMonthItrr ?? 0)}
                    </span>
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      {nonIncomeNames.length > 0 && (
        <p className="mt-3 text-xs text-gray-500">
          ** {t('fa.result.nonIncome')}: {nonIncomeNames.join(', ')}
        </p>
      )}
    </div>
  )
}

export default ResultSummary
