import React, { useState } from 'react'
import { Plus, Trash2, Upload, User, X } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import type { TranslationKey } from '../../../translations'
import { MAX_FILES_PER_APPLICANT, validateStatementFile, type FileProblem } from '../../../features/financial-analysis/logic/intake'
import type { ApplicantForm } from '../../../features/financial-analysis/formTypes'

const INPUT =
  'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-primary focus:border-emerald-primary transition-colors'
const LABEL = 'block text-sm font-medium text-gray-600 mb-2'

const PROBLEM_KEY: Record<FileProblem, TranslationKey> = {
  not_pdf: 'fa.upload.notPdf',
  too_large: 'fa.upload.tooLarge',
  empty: 'fa.upload.empty',
}

const choiceClass = (selected: boolean): string =>
  `p-3 rounded-lg border-2 text-left text-sm font-medium transition-all duration-200 ${
    selected
      ? 'border-emerald-primary bg-emerald-light/20 text-emerald-dark shadow-md'
      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
  }`

interface Props {
  index: number
  applicant: ApplicantForm
  canRemove: boolean
  onChange: (patch: Partial<ApplicantForm>) => void
  onRemove: () => void
}

const ApplicantCard: React.FC<Props> = ({ index, applicant, canRemove, onChange, onRemove }) => {
  const { t } = useLanguage()
  const [payerDraft, setPayerDraft] = useState('')
  const [notes, setNotes] = useState<string[]>([])

  const addPayer = () => {
    const name = payerDraft.trim()
    if (!name) return
    onChange({ otherIncome: [...applicant.otherIncome, name] })
    setPayerDraft('')
  }

  const addFiles = (incoming: File[]) => {
    const messages: string[] = []
    const accepted: File[] = []
    for (const file of incoming) {
      const problem = validateStatementFile(file)
      if (problem) messages.push(`${file.name} ${t(PROBLEM_KEY[problem])}`)
      else accepted.push(file)
    }
    const room = MAX_FILES_PER_APPLICANT - applicant.files.length
    if (accepted.length > room) messages.push(t('fa.upload.tooMany'))
    setNotes(messages)
    if (accepted.length > 0) onChange({ files: [...applicant.files, ...accepted.slice(0, Math.max(room, 0))] })
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-emerald-primary" />
          <h3 className="text-lg font-semibold text-gray-800">
            {t('fa.applicant.label')} {index + 1}
          </h3>
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="px-2 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50 text-xs flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            {t('fa.applicant.remove')}
          </button>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <label className={LABEL}>{t('fa.applicant.name')}</label>
          <input type="text" value={applicant.name} onChange={(e) => onChange({ name: e.target.value })} className={INPUT} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button type="button" onClick={() => onChange({ isIncomeProducing: true })} className={choiceClass(applicant.isIncomeProducing)}>
            {t('fa.applicant.incomeProducing')}
          </button>
          <button type="button" onClick={() => onChange({ isIncomeProducing: false })} className={choiceClass(!applicant.isIncomeProducing)}>
            {t('fa.applicant.nonIncome')}
          </button>
        </div>

        {applicant.isIncomeProducing && (
          <>
            <div>
              <label className={LABEL}>{t('fa.applicant.type')}</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button type="button" onClick={() => onChange({ incomeType: 'W2' })} className={choiceClass(applicant.incomeType === 'W2')}>
                  {t('fa.applicant.w2')}
                </button>
                <button type="button" onClick={() => onChange({ incomeType: '1099' })} className={choiceClass(applicant.incomeType === '1099')}>
                  {t('fa.applicant.1099')}
                </button>
              </div>
              {applicant.incomeType === '1099' && <p className="mt-2 text-xs text-gray-500">{t('fa.applicant.hint1099')}</p>}
            </div>

            <div>
              <label className={LABEL}>{t('fa.applicant.employer')}</label>
              <input type="text" value={applicant.employer} onChange={(e) => onChange({ employer: e.target.value })} className={INPUT} />
            </div>

            <div>
              <label className={LABEL}>{t('fa.applicant.otherIncomeQuestion')}</label>
              <div className="grid grid-cols-2 gap-3 max-w-xs">
                <button type="button" onClick={() => onChange({ hasOtherIncome: true })} className={choiceClass(applicant.hasOtherIncome)}>
                  {t('common.yes')}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ hasOtherIncome: false, otherIncome: [] })}
                  className={choiceClass(!applicant.hasOtherIncome)}
                >
                  {t('common.no')}
                </button>
              </div>
              {applicant.hasOtherIncome && (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-gray-500">{t('fa.applicant.otherIncomeHint')}</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={payerDraft}
                      onChange={(e) => setPayerDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addPayer()
                        }
                      }}
                      placeholder={t('fa.applicant.otherIncomeName')}
                      className={INPUT}
                    />
                    <button
                      type="button"
                      onClick={addPayer}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#1DAA6C] rounded-lg hover:bg-[#1a9559] transition-colors flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      {t('fa.applicant.otherIncomeAdd')}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {applicant.otherIncome.map((payer, i) => (
                      <span key={`${payer}-${i}`} className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                        {payer}
                        <button
                          type="button"
                          aria-label={t('fa.applicant.remove')}
                          onClick={() => onChange({ otherIncome: applicant.otherIncome.filter((_, j) => j !== i) })}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className={LABEL}>{t('fa.upload.title')}</label>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  addFiles(Array.from(e.dataTransfer.files))
                }}
                className="flex flex-col items-center justify-center gap-1 p-6 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-emerald-primary hover:bg-emerald-light/10 transition-colors text-center"
              >
                <Upload className="w-6 h-6 text-emerald-primary" />
                <span className="text-sm font-medium text-gray-700">{t('fa.upload.drop')}</span>
                <span className="text-xs text-gray-500">{t('fa.upload.hint')}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    addFiles(Array.from(e.target.files ?? []))
                    e.target.value = ''
                  }}
                />
              </label>
              {notes.length > 0 && (
                <div className="mt-2 rounded-md bg-yellow-50 border border-yellow-200 px-3 py-2 text-xs text-yellow-800 space-y-1">
                  {notes.map((note) => (
                    <p key={note}>{note}</p>
                  ))}
                </div>
              )}
              {applicant.files.length > 0 && (
                <ul className="mt-3 divide-y divide-gray-100 border border-gray-200 rounded-lg">
                  {applicant.files.map((file, i) => (
                    <li key={`${file.name}-${i}`} className="flex items-center justify-between px-3 py-2 text-sm text-gray-700">
                      <span className="truncate">{file.name}</span>
                      <button
                        type="button"
                        aria-label={t('fa.upload.remove')}
                        onClick={() => onChange({ files: applicant.files.filter((_, j) => j !== i) })}
                        className="ml-3 text-gray-400 hover:text-red-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default ApplicantCard
