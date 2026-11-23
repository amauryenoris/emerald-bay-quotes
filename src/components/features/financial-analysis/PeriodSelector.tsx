import React from 'react'
import { CalendarRange } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import { shiftMonth } from '../../../features/financial-analysis/engine/months'
import { monthLabel } from '../../../features/financial-analysis/format'

const MONTHS_IN_PERIOD = 6

interface Props {
  options: string[]
  value: string
  onChange: (lastMonth: string) => void
}

const PeriodSelector: React.FC<Props> = ({ options, value, onChange }) => {
  const { t, language } = useLanguage()
  const rangeLabel = (last: string): string =>
    `${monthLabel(shiftMonth(last, -(MONTHS_IN_PERIOD - 1)), language)} - ${monthLabel(last, language)}`

  return (
    <div className="bg-white rounded-lg shadow-lg p-4 border border-gray-200 flex flex-wrap items-center gap-3">
      <CalendarRange className="w-5 h-5 text-emerald-primary" />
      <label htmlFor="fa-period" className="text-sm font-medium text-gray-700">
        {t('fa.period.label')}
      </label>
      <select
        id="fa-period"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-primary focus:border-emerald-primary transition-colors"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {rangeLabel(option)}
          </option>
        ))}
      </select>
      <p className="text-xs text-gray-500">{t('fa.period.hint')}</p>
    </div>
  )
}

export default PeriodSelector
