const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function exportFileName(applicationNo: string, applicantNames: string[]): string {
  const clean = (text: string): string => text.trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  const parts = ['Income-Verification', clean(applicationNo), clean(applicantNames[0] ?? '')].filter(Boolean)
  return `${parts.join('-')}.xlsx`
}

export function downloadFile(buffer: ArrayBuffer, fileName: string): void {
  const url = URL.createObjectURL(new Blob([buffer], { type: XLSX_MIME }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
