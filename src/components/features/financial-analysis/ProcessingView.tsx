import React from 'react'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { useLanguage } from '../../../context/LanguageContext'

export type JobStatus = 'waiting' | 'working' | 'done' | 'failed'

export interface ProcessingJob {
  key: string
  applicantName: string
  fileName: string
  status: JobStatus
  error?: string
}

const ProcessingView: React.FC<{ jobs: ProcessingJob[] }> = ({ jobs }) => {
  const { t } = useLanguage()
  const finished = jobs.filter((j) => j.status === 'done' || j.status === 'failed').length
  const percent = jobs.length === 0 ? 100 : Math.round((finished / jobs.length) * 100)

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
      <div className="flex items-center gap-2 mb-2">
        <Loader2 className="w-5 h-5 text-emerald-primary animate-spin" />
        <h3 className="text-lg font-semibold text-gray-800">{t('fa.processing.title')}</h3>
      </div>
      <p className="text-sm text-gray-500 mb-4">{t('fa.processing.hint')}</p>
      <div className="h-2 rounded-full bg-gray-200 mb-6 overflow-hidden">
        <div className="h-full bg-[#1DAA6C] transition-all duration-300" style={{ width: `${percent}%` }} />
      </div>
      <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
        {jobs.map((job) => (
          <li key={job.key} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
            <div className="min-w-0">
              <p className="truncate text-gray-800">{job.fileName}</p>
              <p className="text-xs text-gray-500">{job.applicantName}</p>
            </div>
            <span className="flex items-center gap-1 shrink-0 text-xs font-medium">
              {job.status === 'waiting' && <span className="text-gray-500">{t('fa.processing.waiting')}</span>}
              {job.status === 'working' && (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-primary" />
                  <span className="text-gray-700">{t('fa.processing.working')}</span>
                </>
              )}
              {job.status === 'done' && (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-primary" />
                  <span className="text-emerald-dark">{t('fa.processing.done')}</span>
                </>
              )}
              {job.status === 'failed' && (
                <>
                  <XCircle className="w-4 h-4 text-red-600" />
                  <span className="text-red-700">{t('fa.processing.failed')}</span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default ProcessingView
