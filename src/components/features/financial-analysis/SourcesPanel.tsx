import React from 'react'
import { Users } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import type { TranslationKey } from '../../../translations'
import { fill, formatMoney } from '../../../features/financial-analysis/format'
import { normalizeName } from '../../../features/financial-analysis/engine'
import { groupSources, type DecisionMap, type SourceMark } from '../../../features/financial-analysis/logic/review'
import type { ClassifiedDeposit } from '../../../features/financial-analysis/types'

interface Props {
  deposits: ClassifiedDeposit[]
  incomeApplicants: Array<{ id: string; name: string }>
  decisions: DecisionMap
  onMark: (applicantId: string, name: string, mark: SourceMark) => void
}

const buttonClass = (active: boolean, tone: 'green' | 'red'): string => {
  const activeClass = tone === 'green' ? 'bg-[#1DAA6C] text-white border-[#1DAA6C]' : 'bg-red-600 text-white border-red-600'
  const idleClass = tone === 'green' ? 'border-emerald-primary text-emerald-dark hover:bg-emerald-light/20' : 'border-red-200 text-red-600 hover:bg-red-50'
  return `px-2 py-1 rounded border text-xs font-medium transition-colors ${active ? activeClass : idleClass}`
}

const SourcesPanel: React.FC<Props> = ({ deposits, incomeApplicants, decisions, onMark }) => {
  const { t } = useLanguage()
  const has = (names: string[] | undefined, name: string) => (names ?? []).some((n) => normalizeName(n) === normalizeName(name))

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
      <div className="flex items-center gap-2 mb-1">
        <Users className="w-5 h-5 text-emerald-primary" />
        <h3 className="text-lg font-semibold text-gray-800">{t('fa.sources.title')}</h3>
      </div>
      <p className="text-sm text-gray-500 mb-4">{t('fa.sources.subtitle')}</p>

      <div className="space-y-6">
        {incomeApplicants.map((applicant) => (
          <div key={applicant.id}>
            {incomeApplicants.length > 1 && <h4 className="text-sm font-semibold text-gray-700 mb-2">{applicant.name}</h4>}
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <tbody className="bg-white divide-y divide-gray-100">
                  {groupSources(deposits, applicant.id).map((group) => {
                    const decision = decisions[applicant.id]
                    const label = group.label ?? t(`fa.cat.${group.category}` as TranslationKey)
                    return (
                      <tr key={group.key} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-sm text-gray-800">
                          <span className={group.label ? 'font-medium' : 'text-gray-500'}>{label}</span>
                          {!group.label && <span className="ml-2 text-xs text-gray-400">({t('fa.sources.noSender')})</span>}
                          <p className="text-xs text-gray-500 mt-0.5">
                            {t('fa.sources.why')}:{' '}
                            {group.reasons
                              .map((reason) => {
                                const text = fill(t(`fa.rule.${reason.code}` as TranslationKey), { name: reason.param ?? '' })
                                return group.reasons.length > 1 ? `${text} (${reason.count})` : text
                              })
                              .join(' · ')}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-sm text-right text-gray-700 whitespace-nowrap">{formatMoney(group.total)}</td>
                        <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">
                          {group.count} {t('fa.sources.deposits')} · {group.includedCount} {t('fa.sources.counted')}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {group.label && (
                            <span className="inline-flex gap-2">
                              <button type="button" onClick={() => onMark(applicant.id, group.label!, 'income')} className={buttonClass(has(decision?.income, group.label), 'green')}>
                                {t('fa.sources.income')}
                              </button>
                              <button type="button" onClick={() => onMark(applicant.id, group.label!, 'notIncome')} className={buttonClass(has(decision?.notIncome, group.label), 'red')}>
                                {t('fa.sources.notIncome')}
                              </button>
                              {(has(decision?.income, group.label) || has(decision?.notIncome, group.label)) && (
                                <button type="button" onClick={() => onMark(applicant.id, group.label!, 'clear')} className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800 underline">
                                  {t('fa.sources.clear')}
                                </button>
                              )}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SourcesPanel
