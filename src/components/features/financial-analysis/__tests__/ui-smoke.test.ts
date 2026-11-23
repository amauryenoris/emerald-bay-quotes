// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from '../../../../context/LanguageContext'
import { analyze } from '../../../../features/financial-analysis/engine'
import type { AnalysisInput } from '../../../../features/financial-analysis/types'
import fixture from '../../../../features/financial-analysis/engine/__tests__/fixtures/chabely.json'
import FinancialAnalysis from '../FinancialAnalysis'
import AlertsPanel from '../AlertsPanel'
import ResultSummary from '../ResultSummary'
import SourcesPanel from '../SourcesPanel'
import DepositsTable from '../DepositsTable'

// Renders the screens on the server with the real engine and the synthetic Chabely case,
// to catch runtime errors and missing translations that the type checker cannot see.
let language = 'es'
beforeEach(() => {
  ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: () => language, setItem: () => undefined }
})

const render = (node: ReactElement): string => renderToStaticMarkup(createElement(LanguageProvider, null, node))

const input = fixture as unknown as AnalysisInput
const result = analyze(input)
const names = Object.fromEntries(input.applicants.map((a) => [a.id, a.name]))
const incomeApplicants = input.applicants.filter((a) => a.isIncomeProducing).map((a) => ({ id: a.id, name: a.name }))
const noop = () => undefined

describe('financial analysis screens', () => {
  it('renders the form in Spanish with the W2/1099 and other income questions', () => {
    language = 'es'
    const html = render(createElement(FinancialAnalysis))
    expect(html).toContain('Análisis Financiero')
    expect(html).toContain('¿El aplicante es W2 o 1099?')
    expect(html).toContain('¿El aplicante tiene otra entrada de ingreso?')
    expect(html).toContain('Analizar estados de cuenta')
  })

  it('renders the form in English', () => {
    language = 'en'
    const html = render(createElement(FinancialAnalysis))
    expect(html).toContain('Is the applicant W2 or 1099?')
    expect(html).toContain('Does the applicant have another source of income?')
  })

  it('shows the missing-statement alerts after the analysis, in Spanish', () => {
    language = 'es'
    const html = render(createElement(AlertsPanel, {
      result, statements: input.statements, applicantNames: names, notices: { duplicates: [{ file: 'b.pdf', duplicateOf: 'a.pdf' }], failures: [] },
    }))
    expect(html).toContain('ningún estado cubre del 08/01/2026 al 08/31/2026')
    expect(html).toContain('fuera del período analizado')
    expect(html).toContain('b.pdf repite a a.pdf')
    expect(html).toContain('podría cambiar el resultado')
  })

  it('shows the status, ratio and monthly totals', () => {
    language = 'es'
    const html = render(createElement(ResultSummary, { result, rent: 2000, incomeApplicants, nonIncomeNames: ['Carlos J. Gil Perez'] }))
    expect(html).toContain('Requiere revisión')
    expect(html).toContain('ITRR combinado')
    expect(html).toContain('2.73')
    expect(html).toContain('$5,760.13')
    expect(html).toContain('Carlos J. Gil Perez')
  })

  it('lists senders with their totals and the income actions', () => {
    language = 'es'
    const html = render(createElement(SourcesPanel, { deposits: result.deposits, incomeApplicants, decisions: {}, onMark: noop }))
    expect(html).toContain('Milagros Ravelo Perez')
    expect(html).toContain('Es ingreso')
    expect(html).toContain('No es ingreso')
    expect(html).toContain('Motivo:')
    expect(html).toContain('Otro ingreso: Milagros Ravelo Perez')
  })

  it('lists the deposits by month with a checkbox and a translated rule', () => {
    language = 'en'
    const html = render(createElement(DepositsTable, { months: result.months, deposits: result.deposits, applicantNames: names, showApplicant: false, onToggle: noop }))
    expect(html).toContain('September 2026')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('Other income: Milagros Ravelo Perez')
    expect(html).toContain('Cashback does not count')
  })
})
