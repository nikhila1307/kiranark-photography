import { jsPDF } from 'jspdf'

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 16
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

function money(value) {
  const amount = Number(value) || 0
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function dateLabel(value) {
  if (!value) return '—'

  if (typeof value === 'string') {
    const date = new Date(`${value.slice(0, 10)}T12:00:00`)
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
  }

  const date = value?.toDate ? value.toDate() : new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function wrapText(doc, text, maxWidth) {
  return doc.splitTextToSize(String(text || ''), maxWidth)
}

function paintPage(doc) {
  doc.setFillColor(248, 247, 242)
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, 'F')
}

function ensureSpace(doc, y, needed) {
  if (y + needed <= PAGE_HEIGHT - MARGIN) return y

  doc.addPage()
  paintPage(doc)
  return MARGIN
}

function addLabelValue(doc, label, value, x, y) {
  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(label, x, y)

  doc.setTextColor(41, 45, 40)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const lines = wrapText(doc, value || '—', 80)
  doc.text(lines, x, y + 5)
  return lines.length
}

export function contractPdfFileName(contract) {
  const number = String(contract?.contractNumber || 'contract').replace(/[^\w.-]+/g, '-')
  return `${number}.pdf`
}

export function createContractPdfBlob(contract, studio = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const businessName = studio.studioName || 'KIRANARK Photography'
  let y = MARGIN

  paintPage(doc)

  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('PHOTOGRAPHY  ·  FILMS  ·  STORIES', MARGIN, y)

  doc.setTextColor(36, 40, 35)
  doc.setFont('times', 'bold')
  doc.setFontSize(22)
  y += 10
  doc.text(businessName, MARGIN, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(115, 118, 110)
  y += 6
  const studioLines = [
    studio.address,
    [studio.phone, studio.email].filter(Boolean).join('  ·  '),
    studio.gstin ? `GSTIN ${studio.gstin}` : '',
  ].filter(Boolean)

  studioLines.forEach((line) => {
    wrapText(doc, line, CONTENT_WIDTH).forEach((part) => {
      doc.text(part, MARGIN, y)
      y += 4.5
    })
  })

  y += 6
  doc.setDrawColor(199, 185, 159)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)

  y += 10
  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('SERVICE AGREEMENT', MARGIN, y)

  y += 8
  doc.setTextColor(36, 40, 35)
  doc.setFont('times', 'bold')
  doc.setFontSize(16)
  wrapText(doc, contract.contractTitle || 'Photography Service Agreement', CONTENT_WIDTH).forEach((part) => {
    y = ensureSpace(doc, y, 8)
    doc.text(part, MARGIN, y)
    y += 7
  })

  y += 2
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(115, 118, 110)
  doc.text(
    `${contract.contractNumber || 'No reference'}  ·  ${dateLabel(contract.contractDate)}  ·  ${contract.contractStatus || 'Draft'}`,
    MARGIN,
    y,
  )

  y += 12
  const leftLines = addLabelValue(doc, 'CLIENT', contract.clientName, MARGIN, y)
  const rightLines = addLabelValue(
    doc,
    'CONTACT',
    [contract.phone, contract.email].filter(Boolean).join('\n') || '—',
    MARGIN + 95,
    y,
  )
  y += 8 + Math.max(leftLines, rightLines) * 5

  y = ensureSpace(doc, y, 28)
  const eventLines = addLabelValue(
    doc,
    'EVENT',
    [contract.eventType, dateLabel(contract.eventDate), contract.venue]
      .filter((item) => item && item !== '—')
      .join('  ·  ') || '—',
    MARGIN,
    y,
  )
  const packageLines = addLabelValue(
    doc,
    'PACKAGE',
    contract.packageName || '—',
    MARGIN + 95,
    y,
  )
  y += 8 + Math.max(eventLines, packageLines) * 5

  y = ensureSpace(doc, y, 28)
  addLabelValue(doc, 'CONTRACT AMOUNT', money(contract.totalAmount), MARGIN, y)
  addLabelValue(doc, 'ADVANCE RECEIVED', money(contract.advancePaid), MARGIN + 95, y)
  y += 18

  const balance = Math.max(
    0,
    Number(contract.totalAmount || 0) - Number(contract.advancePaid || 0),
  )
  addLabelValue(doc, 'BALANCE', money(balance), MARGIN, y)
  if (contract.signingDate) {
    addLabelValue(doc, 'SIGNING DATE', dateLabel(contract.signingDate), MARGIN + 95, y)
  }
  y += 16

  y = ensureSpace(doc, y, 20)
  doc.setDrawColor(199, 185, 159)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  y += 10
  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('AGREED TERMS', MARGIN, y)
  y += 7

  doc.setTextColor(55, 54, 50)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const terms = String(contract.terms || '').trim() || 'No terms added yet.'
  wrapText(doc, terms, CONTENT_WIDTH).forEach((part) => {
    y = ensureSpace(doc, y, 6)
    doc.text(part, MARGIN, y)
    y += 5.2
  })

  y = ensureSpace(doc, y, 36)
  y += 14
  doc.setDrawColor(199, 185, 159)
  doc.line(MARGIN, y, MARGIN + 70, y)
  doc.line(PAGE_WIDTH - MARGIN - 70, y, PAGE_WIDTH - MARGIN, y)
  y += 6
  doc.setTextColor(115, 118, 110)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('Studio signature', MARGIN, y)
  doc.text('Client signature', PAGE_WIDTH - MARGIN - 70, y)

  y += 16
  doc.setTextColor(41, 45, 40)
  doc.setFont('times', 'bold')
  doc.setFontSize(13)
  doc.text('Thank you.', PAGE_WIDTH / 2, y, { align: 'center' })
  y += 6
  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(businessName.toUpperCase(), PAGE_WIDTH / 2, y, { align: 'center' })

  return doc.output('blob')
}

export function createContractPdfFile(contract, studio = {}) {
  const blob = createContractPdfBlob(contract, studio)
  return new File([blob], contractPdfFileName(contract), {
    type: 'application/pdf',
  })
}

export function downloadContractPdf(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
