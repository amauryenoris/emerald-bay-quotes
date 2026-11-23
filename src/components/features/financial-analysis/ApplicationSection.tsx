import React from 'react'
import { Building2, FileText } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import { UNIT_MODELS } from '../../../features/financial-analysis/units'
import { formatApplicationNo } from '../../../features/financial-analysis/logic/intake'
import type { ApplicationForm } from '../../../features/financial-analysis/formTypes'

const INPUT =
  'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-primary focus:border-emerald-primary transition-colors'
const LABEL = 'block text-sm font-medium text-gray-600 mb-2'

interface Props {
  value: ApplicationForm
  onChange: (next: ApplicationForm) => void
}

const ApplicationSection: React.FC<Props> = ({ value, onChange }) => {
  const { t } = useLanguage()
  const set = (patch: Partial<ApplicationForm>) => onChange({ ...value, ...patch })

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-emerald-primary" />
          <h3 className="text-lg font-semibold text-gray-800">{t('fa.application.title')}</h3>
        </div>
        <div className="space-y-4">
          <div>
            <label className={LABEL}>{t('fa.application.date')}</label>
            <input
              type="date"
              value={value.applicationDate}
              onChange={(e) => set({ applicationDate: e.target.value, applicationNo: formatApplicationNo(e.target.value) })}
              className={INPUT}
            />
          </div>
          <div>
            <label className={LABEL}>{t('fa.application.number')}</label>
            <input
              type="text"
              value={value.applicationNo}
              onChange={(e) => set({ applicationNo: e.target.value })}
              className={INPUT}
              placeholder="MMDDYYYY"
            />
          </div>
          <div>
            <label className={LABEL}>{t('fa.application.cscore')}</label>
            <input
              type="text"
              inputMode="numeric"
              value={value.cScore}
              onChange={(e) => set({ cScore: e.target.value })}
              className={INPUT}
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="w-5 h-5 text-emerald-primary" />
          <h3 className="text-lg font-semibold text-gray-800">{t('fa.unit.title')}</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={LABEL}>{t('fa.unit.model')}</label>
            <select value={value.model} onChange={(e) => set({ model: e.target.value })} className={INPUT}>
              <option value="">{t('fa.unit.selectModel')}</option>
              {UNIT_MODELS.map((model) => (
                <option key={model.name} value={model.name}>
                  {model.name} ({model.bedrooms}/{model.bathrooms})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL}>{t('fa.unit.building')}</label>
            <input type="text" value={value.building} onChange={(e) => set({ building: e.target.value })} className={INPUT} />
          </div>
          <div>
            <label className={LABEL}>{t('fa.unit.number')}</label>
            <input type="text" value={value.unitNumber} onChange={(e) => set({ unitNumber: e.target.value })} className={INPUT} />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL}>{t('fa.unit.rent')}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.rent}
              onChange={(e) => set({ rent: e.target.value })}
              className={INPUT}
              placeholder="0.00"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default ApplicationSection
