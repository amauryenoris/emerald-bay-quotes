import React, { useMemo, useState } from 'react'
import { ArrowLeft, Download, FileSearch, Plus } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'
import { analyzeStatement } from '../../../features/financial-analysis/api/client'
import { toEngineStatements } from '../../../features/financial-analysis/api/fromExtraction'
import { analyze } from '../../../features/financial-analysis/engine'
import { analysisMonths, monthsEndingAt, shiftMonth } from '../../../features/financial-analysis/engine/months'
import {
  emptyApplicant,
  emptyApplication,
  MAX_APPLICANTS,
  type ApplicantForm,
  type ApplicationForm,
} from '../../../features/financial-analysis/formTypes'
import { downloadFile, exportFileName } from '../../../features/financial-analysis/export/download'
import { UNIT_MODELS } from '../../../features/financial-analysis/units'
import { dedupeStatements, type ExtractedFile } from '../../../features/financial-analysis/logic/intake'
import { applyDecisions, markSource, setOverride, type DecisionMap, type SourceMark } from '../../../features/financial-analysis/logic/review'
import { validateForm, type ValidationKey } from '../../../features/financial-analysis/logic/validation'
import type { Applicant, ClassifiedDeposit } from '../../../features/financial-analysis/types'
import AlertsPanel, { type IntakeNotices } from './AlertsPanel'
import ApplicantCard from './ApplicantCard'
import ApplicationSection from './ApplicationSection'
import DepositsTable from './DepositsTable'
import PeriodSelector from './PeriodSelector'
import ProcessingView, { type ProcessingJob } from './ProcessingView'
import ResultSummary from './ResultSummary'
import SourcesPanel from './SourcesPanel'

type Phase = 'form' | 'processing' | 'result'

interface Intake {
  extracted: Record<string, ExtractedFile[]>
  notices: IntakeNotices
}

const CONCURRENCY = 3

const newId = (): string => crypto.randomUUID()

const toEngineApplicant = (a: ApplicantForm): Applicant => ({
  id: a.id,
  name: a.name.trim(),
  isIncomeProducing: a.isIncomeProducing,
  incomeType: a.incomeType === '1099' ? '1099' : 'W2',
  employer: a.employer.trim(),
  otherIncome: a.hasOtherIncome ? a.otherIncome : [],
  linkedDescriptors: [],
  excludedSources: [],
})

const FinancialAnalysis: React.FC = () => {
  const { t } = useLanguage()
  const [phase, setPhase] = useState<Phase>('form')
  const [application, setApplication] = useState<ApplicationForm>(emptyApplication)
  const [applicants, setApplicants] = useState<ApplicantForm[]>(() => [emptyApplicant(newId())])
  const [errors, setErrors] = useState<ValidationKey[]>([])
  const [jobs, setJobs] = useState<ProcessingJob[]>([])
  const [intake, setIntake] = useState<Intake | null>(null)
  const [decisions, setDecisions] = useState<DecisionMap>({})
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const [lastMonth, setLastMonth] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)

  const patchApplicant = (id: string, patch: Partial<ApplicantForm>) =>
    setApplicants((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)))

  async function run() {
    const found = validateForm(application, applicants)
    setErrors(found)
    if (found.length > 0) return

    const earners = applicants.filter((a) => a.name.trim() !== '' && a.isIncomeProducing)
    const queue = earners.flatMap((a) => a.files.map((file, i) => ({ key: `${a.id}:${i}`, applicant: a, file })))
    const patchJob = (key: string, patch: Partial<ProcessingJob>) =>
      setJobs((prev) => prev.map((j) => (j.key === key ? { ...j, ...patch } : j)))

    setJobs(queue.map((q) => ({ key: q.key, applicantName: q.applicant.name, fileName: q.file.name, status: 'waiting' })))
    setDecisions({})
    setOverrides({})
    setLastMonth(null)
    setPhase('processing')

    const results = new Map<string, ExtractedFile>()
    const failures: IntakeNotices['failures'] = []
    const pending = [...queue]
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        for (let job = pending.shift(); job; job = pending.shift()) {
          patchJob(job.key, { status: 'working' })
          try {
            const { statement } = await analyzeStatement(job.file)
            results.set(job.key, { file: job.file.name, statement })
            patchJob(job.key, { status: 'done' })
          } catch (error) {
            const reason = error instanceof Error ? error.message : 'Unknown error'
            failures.push({ file: job.file.name, reason })
            patchJob(job.key, { status: 'failed', error: reason })
          }
        }
      }),
    )

    const extracted: Intake['extracted'] = {}
    const duplicates: IntakeNotices['duplicates'] = []
    for (const a of earners) {
      const items = a.files.flatMap((_, i) => results.get(`${a.id}:${i}`) ?? [])
      const deduped = dedupeStatements(items)
      extracted[a.id] = deduped.unique
      duplicates.push(...deduped.duplicates)
    }
    setIntake({ extracted, notices: { duplicates, failures } })
    setPhase('result')
  }

  const analysis = useMemo(() => {
    if (phase !== 'result' || !intake) return null
    const active = applicants.filter((a) => a.name.trim() !== '')
    const engineApplicants = applyDecisions(active.map(toEngineApplicant), decisions)
    const parts = active
      .filter((a) => a.isIncomeProducing)
      .map((a) => toEngineStatements((intake.extracted[a.id] ?? []).map((item) => item.statement), a.id))
    const input = {
      applicationDate: application.applicationDate,
      months: lastMonth ? monthsEndingAt(lastMonth) : undefined,
      rent: Number(application.rent),
      applicants: engineApplicants,
      statements: parts.flatMap((p) => p.statements),
      credits: parts.flatMap((p) => p.credits),
    }
    const withOverrides = analyze({ ...input, overrides })
    const byRules = analyze(input)
    return {
      result: withOverrides,
      statements: input.statements,
      engineApplicants,
      baseIncluded: new Map(byRules.deposits.map((d) => [d.id, d.included])),
    }
  }, [phase, intake, applicants, application, decisions, overrides, lastMonth])

  const defaultLastMonth = application.applicationDate ? analysisMonths(application.applicationDate)[0] : null
  const periodOptions = defaultLastMonth
    ? [shiftMonth(defaultLastMonth, 1), defaultLastMonth, shiftMonth(defaultLastMonth, -1), shiftMonth(defaultLastMonth, -2)]
    : []

  const toggleDeposit = (deposit: ClassifiedDeposit) => {
    if (!analysis) return
    const base = analysis.baseIncluded.get(deposit.id) ?? deposit.included
    setOverrides((prev) => setOverride(prev, deposit.id, !deposit.included, base))
  }

  async function exportExcel() {
    if (!analysis) return
    setIsExporting(true)
    setExportFailed(false)
    try {
      const [{ buildWorkbookBuffer }, template] = await Promise.all([
        import('../../../features/financial-analysis/export/fillTemplate'),
        fetch('/templates/income-verification-template.xlsx'),
      ])
      if (!template.ok) throw new Error('Template not found')
      const model = UNIT_MODELS.find((m) => m.name === application.model)
      const buffer = await buildWorkbookBuffer(await template.arrayBuffer(), {
        applicationDate: application.applicationDate,
        applicationNo: application.applicationNo,
        cScore: application.cScore,
        unit: {
          model: application.model,
          building: application.building,
          unitNumber: application.unitNumber,
          bedrooms: model?.bedrooms ?? null,
          bathrooms: model?.bathrooms ?? null,
          rent: Number(application.rent),
        },
        applicants: analysis.engineApplicants,
        result: analysis.result,
      })
      downloadFile(buffer, exportFileName(application.applicationNo, analysis.engineApplicants.map((a) => a.name)))
    } catch {
      setExportFailed(true)
    } finally {
      setIsExporting(false)
    }
  }

  const markSender = (applicantId: string, name: string, mark: SourceMark) =>
    setDecisions((prev) => markSource(prev, applicantId, name, mark))

  const incomeApplicants = analysis?.engineApplicants.filter((a) => a.isIncomeProducing).map((a) => ({ id: a.id, name: a.name })) ?? []
  const applicantNames = Object.fromEntries((analysis?.engineApplicants ?? []).map((a) => [a.id, a.name]))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">{t('fa.title')}</h2>
        <p className="text-gray-600">{t('fa.subtitle')}</p>
      </div>

      {phase === 'form' && (
        <>
          <ApplicationSection value={application} onChange={setApplication} />

          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-800">{t('fa.applicants.title')}</h3>
              <p className="text-xs text-gray-500">{t('fa.applicants.hint')}</p>
            </div>
            {applicants.length < MAX_APPLICANTS && (
              <button
                type="button"
                onClick={() => setApplicants((prev) => [...prev, emptyApplicant(newId())])}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1DAA6C] rounded-lg hover:bg-[#1a9559] transition-colors flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                {t('fa.applicants.add')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {applicants.map((applicant, index) => (
              <ApplicantCard
                key={applicant.id}
                index={index}
                applicant={applicant}
                canRemove={applicants.length > 1}
                onChange={(patch) => patchApplicant(applicant.id, patch)}
                onRemove={() => setApplicants((prev) => prev.filter((a) => a.id !== applicant.id))}
              />
            ))}
          </div>

          {errors.length > 0 && (
            <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 space-y-1">
              {errors.map((key) => (
                <p key={key}>{t(key)}</p>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={run}
            className="w-full md:w-auto px-6 py-3 bg-[#1DAA6C] text-white rounded-lg font-medium hover:bg-[#1a9559] transition-colors flex items-center justify-center gap-2"
          >
            <FileSearch className="w-5 h-5" />
            {t('fa.run')}
          </button>
        </>
      )}

      {phase === 'processing' && <ProcessingView jobs={jobs} />}

      {phase === 'result' && analysis && intake && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPhase('form')}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('fa.result.newAnalysis')}
            </button>
            <button
              type="button"
              onClick={exportExcel}
              disabled={isExporting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1DAA6C] rounded-lg hover:bg-[#1a9559] disabled:opacity-60 transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              {isExporting ? t('fa.export.working') : t('fa.export.button')}
            </button>
            {exportFailed && <span className="text-sm text-red-700">{t('fa.export.error')}</span>}
          </div>

          {defaultLastMonth && <PeriodSelector options={periodOptions} value={lastMonth ?? defaultLastMonth} onChange={setLastMonth} />}
          <AlertsPanel result={analysis.result} statements={analysis.statements} applicantNames={applicantNames} notices={intake.notices} />
          <ResultSummary
            result={analysis.result}
            rent={Number(application.rent)}
            incomeApplicants={incomeApplicants}
            nonIncomeNames={analysis.engineApplicants.filter((a) => !a.isIncomeProducing).map((a) => a.name)}
          />
          <SourcesPanel deposits={analysis.result.deposits} incomeApplicants={incomeApplicants} decisions={decisions} onMark={markSender} />
          <DepositsTable
            months={analysis.result.months}
            deposits={analysis.result.deposits}
            applicantNames={applicantNames}
            showApplicant={incomeApplicants.length > 1}
            onToggle={toggleDeposit}
          />
        </>
      )}
    </div>
  )
}

export default FinancialAnalysis
