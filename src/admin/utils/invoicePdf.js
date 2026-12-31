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

export function invoicePdfFileName(invoice) {
  const number = String(invoice?.invoiceNumber || 'invoice').replace(/[^\w.-]+/g, '-')
  return `${number}.pdf`
}

export function createInvoicePdfBlob(invoice, allocations = []) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const businessName = invoice.businessName || 'KIRANARK Photography'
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

  const businessLines = [
    invoice.businessAddress,
    invoice.businessPhone,
    invoice.businessEmail,
    invoice.businessState,
    invoice.businessGSTIN ? `GSTIN: ${invoice.businessGSTIN}` : '',
  ].filter(Boolean)

  businessLines.forEach((line) => {
    wrapText(doc, line, 95).forEach((part) => {
      y += 5
      doc.text(part, MARGIN, y)
    })
  })

  doc.setTextColor(155, 134, 101)
  doc.setFont('times', 'bold')
  doc.setFontSize(18)
  doc.text('INVOICE', PAGE_WIDTH - MARGIN, MARGIN + 8, { align: 'right' })

  doc.setTextColor(41, 45, 40)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text(invoice.invoiceNumber || '—', PAGE_WIDTH - MARGIN, MARGIN + 16, {
    align: 'right',
  })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(115, 118, 110)
  doc.text(`Issue date  ${dateLabel(invoice.invoiceDate)}`, PAGE_WIDTH - MARGIN, MARGIN + 24, {
    align: 'right',
  })
  doc.text(`Due date  ${dateLabel(invoice.dueDate)}`, PAGE_WIDTH - MARGIN, MARGIN + 29, {
    align: 'right',
  })
  doc.text(
    `Status  ${invoice.invoiceStatus || 'Draft'}`,
    PAGE_WIDTH - MARGIN,
    MARGIN + 34,
    { align: 'right' },
  )

  y = Math.max(y, MARGIN + 40) + 8
  doc.setDrawColor(199, 185, 159)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)

  y += 10
  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('PREPARED FOR', MARGIN, y)
  doc.text('PROJECT DETAILS', 112, y)

  y += 8
  doc.setTextColor(41, 45, 40)
  doc.setFont('times', 'bold')
  doc.setFontSize(14)
  doc.text(invoice.clientName || 'Client', MARGIN, y)
  doc.text(invoice.eventType || 'Photography Services', 112, y)

  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(115, 118, 110)

  const clientLines = [
    invoice.billingAddress,
    invoice.clientState,
    invoice.clientPhone,
    invoice.clientEmail,
    invoice.clientGSTIN ? `GSTIN: ${invoice.clientGSTIN}` : '',
  ].filter(Boolean)

  const eventLines = [
    invoice.eventDate ? `Event date: ${dateLabel(invoice.eventDate)}` : '',
    invoice.venue ? `Venue: ${invoice.venue}` : '',
    invoice.packageName ? `Package: ${invoice.packageName}` : '',
  ].filter(Boolean)

  const detailRows = Math.max(clientLines.length, eventLines.length, 1)
  for (let index = 0; index < detailRows; index += 1) {
    if (clientLines[index]) {
      wrapText(doc, clientLines[index], 88).forEach((part, partIndex) => {
        doc.text(part, MARGIN, y + partIndex * 5)
      })
    }
    if (eventLines[index]) {
      doc.text(eventLines[index], 112, y)
    }
    y += 5
  }

  y += 8
  doc.setDrawColor(222, 217, 206)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)

  y += 10
  doc.setTextColor(155, 134, 101)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('SERVICES & CHARGES', MARGIN, y)

  y += 8
  doc.setFillColor(255, 255, 255)
  doc.rect(MARGIN, y - 5, CONTENT_WIDTH, 8, 'F')
  doc.setTextColor(133, 135, 126)
  doc.setFontSize(8)
  doc.text('DESCRIPTION', MARGIN + 2, y)
  doc.text('QTY', 128, y, { align: 'right' })
  doc.text('RATE', 158, y, { align: 'right' })
  doc.text('AMOUNT', PAGE_WIDTH - MARGIN - 2, y, { align: 'right' })

  y += 4
  doc.setDrawColor(199, 185, 159)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)

  const lineItems = invoice.lineItems?.length
    ? invoice.lineItems
    : [{ description: 'Photography Services', quantity: 1, rate: 0 }]

  lineItems.forEach((item) => {
    const description = wrapText(doc, item.description || 'Service', 100)
    const rowHeight = Math.max(8, description.length * 5 + 3)
    y = ensureSpace(doc, y, rowHeight + 4)
    y += 6

    doc.setTextColor(41, 45, 40)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    description.forEach((part, index) => {
      doc.text(part, MARGIN + 2, y + index * 5)
    })
    doc.text(String(item.quantity || 0), 128, y, { align: 'right' })
    doc.text(money(item.rate), 158, y, { align: 'right' })
    doc.text(
      money(Number(item.quantity || 0) * Number(item.rate || 0)),
      PAGE_WIDTH - MARGIN - 2,
      y,
      { align: 'right' },
    )

    y += rowHeight - 3
    doc.setDrawColor(231, 227, 218)
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  })

  y = ensureSpace(doc, y, 55)
  y += 10

  const totals = [
    ['Subtotal', money(invoice.subtotal)],
  ]

  if (invoice.gstEnabled && invoice.gstType === 'CGST_SGST') {
    totals.push([`CGST (${Number(invoice.gstRate) / 2}%)`, money(invoice.cgstAmount)])
    totals.push([`SGST (${Number(invoice.gstRate) / 2}%)`, money(invoice.sgstAmount)])
  }

  if (invoice.gstEnabled && invoice.gstType === 'IGST') {
    totals.push([`IGST (${invoice.gstRate}%)`, money(invoice.igstAmount)])
  }

  totals.forEach(([label, value]) => {
    doc.setTextColor(115, 118, 110)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text(label, 120, y)
    doc.setTextColor(41, 45, 40)
    doc.text(value, PAGE_WIDTH - MARGIN, y, { align: 'right' })
    y += 6
  })

  y += 2
  doc.setDrawColor(199, 185, 159)
  doc.line(120, y, PAGE_WIDTH - MARGIN, y)
  y += 8
  doc.setFont('times', 'bold')
  doc.setFontSize(12)
  doc.text('Grand total', 120, y)
  doc.text(money(invoice.totalAmount), PAGE_WIDTH - MARGIN, y, { align: 'right' })

  y += 8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(82, 99, 79)
  doc.text('Amount received', 120, y)
  doc.text(money(invoice.paidAmount), PAGE_WIDTH - MARGIN, y, { align: 'right' })

  y += 6
  doc.setTextColor(41, 45, 40)
  doc.setFont('helvetica', 'bold')
  doc.text('Balance due', 120, y)
  doc.text(money(invoice.balanceAmount), PAGE_WIDTH - MARGIN, y, { align: 'right' })

  if (allocations.length > 0) {
    y = ensureSpace(doc, y, 16 + allocations.length * 8)
    y += 12
    doc.setTextColor(155, 134, 101)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text('PAYMENT RECORD', MARGIN, y)

    allocations.forEach((allocation) => {
      y += 7
      doc.setTextColor(41, 45, 40)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(
        `${allocation.method || 'Payment'}  ·  ${dateLabel(allocation.paymentDate)}`,
        MARGIN,
        y,
      )
      doc.text(money(allocation.amount), PAGE_WIDTH - MARGIN, y, { align: 'right' })
    })
  }

  if (invoice.notes) {
    y = ensureSpace(doc, y, 20)
    y += 12
    doc.setTextColor(155, 134, 101)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text('ADDITIONAL NOTES', MARGIN, y)
    y += 6
    doc.setTextColor(115, 118, 110)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    wrapText(doc, invoice.notes, CONTENT_WIDTH).forEach((part) => {
      y = ensureSpace(doc, y, 6)
      doc.text(part, MARGIN, y)
      y += 5
    })
  }

  y = ensureSpace(doc, y, 22)
  y += 16
  doc.setDrawColor(199, 185, 159)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  y += 10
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

export function createInvoicePdfFile(invoice, allocations = []) {
  const blob = createInvoicePdfBlob(invoice, allocations)
  return new File([blob], invoicePdfFileName(invoice), {
    type: 'application/pdf',
  })
}

export function downloadInvoicePdf(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
