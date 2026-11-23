import React from 'react'
import { ListChecks } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import type { TranslationKey } from '../../../translations'
import { accountLabel, dateLabel, fill, formatMoney, monthLabel } from '../../../features/financial-analysis/format'
import type { ClassifiedDeposit } from '../../../features/financial-analysis/types'

interface Props {
  months: string[]
  deposits: ClassifiedDeposit[]
  applicantNames: Record<string, string>
  showApplicant: boolean
  onToggle: (deposit: ClassifiedDeposit) => void
}

const TH = 'px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'

const DepositsTable: React.FC<Props> = ({ months, deposits, applicantNames, showApplicant, onToggle }) => {
  const { t, language } = useLanguage()
  const ruleText = (d: ClassifiedDeposit): string =>
    fill(t(`fa.rule.${d.ruleCode}` as TranslationKey), { name: d.ruleParam ?? '' })

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
      <div className="flex items-center gap-2 mb-4">
        <ListChecks className="w-5 h-5 text-emerald-primary" />
        <h3 className="text-lg font-semibold text-gray-800">{t('fa.deposits.title')}</h3>
      </div>

      <div className="space-y-8">
        {months.map((month) => {
          const rows = deposits.filter((d) => d.month === month).sort((a, b) => a.date.localeCompare(b.date))
          const counted = rows.filter((d) => d.included).reduce((sum, d) => sum + Math.round(d.amount * 100), 0) / 100
          return (
            <section key={month}>
              <div className="flex items-baseline justify-between border-b pb-2 mb-2">
                <h4 className="text-base font-semibold text-gray-700">{monthLabel(month, language)}</h4>
                <p className="text-sm text-gray-600">
                  {t('fa.deposits.total')}: <span className="font-semibold text-gray-800">{formatMoney(counted)}</span>
                </p>
              </div>
              {rows.length === 0 ? (
                <p className="text-sm text-gray-500 py-2">{t('fa.deposits.none')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className={TH}>{t('fa.deposits.include')}</th>
                        <th className={TH}>{t('fa.deposits.date')}</th>
                        {showApplicant && <th className={TH}>{t('fa.applicant.label')}</th>}
                        <th className={TH}>{t('fa.deposits.account')}</th>
                        <th className={TH}>{t('fa.deposits.description')}</th>
                        <th className={`${TH} text-right`}>{t('fa.deposits.amount')}</th>
                        <th className={TH}>{t('fa.deposits.category')}</th>
                        <th className={TH}>{t('fa.deposits.rule')}</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {rows.map((d) => (
                        <tr key={d.id} className={d.included ? 'hover:bg-gray-50' : 'bg-gray-50/60 text-gray-500 hover:bg-gray-100'}>
                          <td className="px-4 py-2">
                            <input
                              type="checkbox"
                              checked={d.included}
                              onChange={() => onToggle(d)}
                              className="h-4 w-4 rounded border-gray-300 text-emerald-primary focus:ring-emerald-primary"
                            />
                          </td>
                          <td className="px-4 py-2 text-sm whitespace-nowrap">{dateLabel(d.date)}</td>
                          {showApplicant && <td className="px-4 py-2 text-sm whitespace-nowrap">{applicantNames[d.applicantId]}</td>}
                          <td className="px-4 py-2 text-sm whitespace-nowrap">{accountLabel(d.accountId)}</td>
                          <td className="px-4 py-2 text-sm max-w-xs truncate" title={d.description}>
                            {d.description}
                          </td>
                          <td className="px-4 py-2 text-sm text-right whitespace-nowrap">{formatMoney(d.amount)}</td>
                          <td className="px-4 py-2 text-sm whitespace-nowrap">{t(`fa.cat.${d.category}` as TranslationKey)}</td>
                          <td className="px-4 py-2 text-xs">
                            {ruleText(d)}
                            {d.needsReview && (
                              <span className="ml-2 inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-yellow-100 text-yellow-800">
                                {t('fa.deposits.review')}
                              </span>
                            )}
                            {d.isOverridden && (
                              <span className="ml-2 inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                                {t('fa.deposits.manual')}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

export default DepositsTable
