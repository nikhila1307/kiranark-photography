import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  FileText,
  Eye,
  Pencil,
  Trash2,
  X,
  Printer,
  Receipt,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  PlusCircle,
  MinusCircle,
  Send,
  Mail,
  MessageCircle,
} from "lucide-react";

import { createPortal } from "react-dom";

import { subscribeToBookings } from "../services/bookingService";
import { getStudioProfile } from "../services/studioSettingsService";
import usePagination from "../hooks/usePagination";
import Pagination from "../components/Pagination";
import ConfirmDialog from "../components/ConfirmDialog";
import {
  createInvoicePdfFile,
  downloadInvoicePdf,
} from "../utils/invoicePdf";
import { subscribeToPayments } from "../services/paymentService";
import { subscribeToPackages } from "../services/packageService";

import {
  subscribeToInvoices,
  subscribeToInvoicePayments,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  allocatePaymentToInvoice,
  removeInvoicePayment,
  calculateInvoiceTotals,
  markInvoiceSent,
  getInvoicePayments,
} from "../services/invoiceService";

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const dateLabel = (value) => {
  if (!value) return "—";

  if (typeof value === "string") {
    const date = new Date(`${value.slice(0, 10)}T12:00:00`);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
  }

  const date = value?.toDate ? value.toDate() : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function whatsappNumber(phone) {
  let digits = digitsOnly(phone);

  if (digits.startsWith("0")) {
    digits = digits.replace(/^0+/, "");
  }

  if (digits.length === 10) {
    return `91${digits}`;
  }

  return digits;
}

function isWhatsAppNumber(phone) {
  return whatsappNumber(phone).length >= 11;
}

function invoiceShareMessage(invoice) {
  const businessName = invoice.businessName || "KIRANARK Photography";
  const lines = [
    `Hello ${invoice.clientName || "there"},`,
    "",
    `Please find attached your invoice PDF from ${businessName}.`,
    "",
    `Invoice: ${invoice.invoiceNumber || "—"}`,
    `Date: ${dateLabel(invoice.invoiceDate)}`,
    `Due date: ${dateLabel(invoice.dueDate)}`,
    `Amount: ${currency(invoice.totalAmount)}`,
    `Paid: ${currency(invoice.paidAmount)}`,
    `Balance: ${currency(invoice.balanceAmount)}`,
  ];

  if (invoice.eventType) {
    lines.push(`Event: ${invoice.eventType}`);
  }

  if (invoice.eventDate) {
    lines.push(`Event date: ${dateLabel(invoice.eventDate)}`);
  }

  lines.push("", "Thank you.");

  return lines.join("\n");
}

function invoiceEmailHref(invoice) {
  const email = String(invoice.clientEmail || "").trim();
  if (!email) return "";

  const subject = `Invoice ${invoice.invoiceNumber || ""} from ${invoice.businessName || "KIRANARK Photography"}`.trim();
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(invoiceShareMessage(invoice))}`;
}

function invoiceWhatsAppHref(invoice) {
  const phone = whatsappNumber(invoice.clientPhone);
  if (!phone) return "";

  return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(invoiceShareMessage(invoice))}`;
}

function businessFromProfile(profile) {
  if (!profile) return {};

  return {
    businessName: profile.studioName || "KIRANARK Photography",
    businessAddress: profile.address || "",
    businessPhone: profile.phone || "",
    businessEmail: profile.email || "",
    businessGSTIN: profile.gstin || "",
    businessState: profile.state || "",
  };
}

const emptyForm = () => ({
  bookingId: "",
  clientId: "",
  clientName: "",
  clientPhone: "",
  clientEmail: "",
  billingAddress: "",
  clientState: "",
  clientGSTIN: "",
  invoiceDate: today(),
  dueDate: "",
  eventType: "",
  eventDate: "",
  venue: "",
  packageId: "",
  packageName: "",
  packageSnapshot: null,
  businessName: "KIRANARK Photography",
  businessAddress: "",
  businessPhone: "",
  businessEmail: "",
  businessGSTIN: "",
  businessState: "",
  lineItems: [
    {
      description: "Photography Services",
      quantity: 1,
      rate: 0,
    },
  ],
  gstEnabled: false,
  gstRate: 18,
  gstType: "CGST_SGST",
  invoiceStatus: "Draft",
  notes: "",
});

const statusStyles = {
  Draft: "bg-slate-100 text-slate-600",
  Sent: "bg-blue-50 text-blue-700",
  "Partially Paid": "bg-amber-50 text-amber-700",
  Paid: "bg-emerald-50 text-emerald-700",
  Overdue: "bg-rose-50 text-rose-700",
};

function Modal({ children, onClose, wide = false, printable = false }) {
  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm ${
        printable ? "invoice-preview-modal" : ""
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[92vh] w-full ${
          wide ? "max-w-5xl" : "max-w-2xl"
        } overflow-y-auto rounded-2xl bg-white shadow-2xl ${
          printable ? "invoice-preview-shell" : ""
        }`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100";

function InvoicePreview({ invoice, allocations, onClose, onSend }) {
  const printInvoice = () => window.print();

  const lineItems = invoice.lineItems || [];

  return (
    <Modal onClose={onClose} wide printable>
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 print:hidden">
        <div>
          <h2 className="font-semibold text-slate-900">Invoice preview</h2>
          <p className="mt-1 text-xs text-slate-500">{invoice.invoiceNumber}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onSend}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Send size={16} />
            Send
          </button>

          <button
            onClick={printInvoice}
            className="inline-flex items-center gap-2 rounded-xl bg-[#242823] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#3a4038]"
          >
            <Printer size={16} />
            Print / Save PDF
          </button>

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100"
          >
            <X size={19} />
          </button>
        </div>
      </div>

      <div className="invoice-print-area bg-[#f8f7f2] px-5 py-7 text-[#292d28] sm:px-12 sm:py-12">
        {/* Brand header */}
        <div className="flex flex-col justify-between gap-8 border-b border-[#c7b99f] pb-8 sm:flex-row sm:items-start">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.35em] text-[#9b8665]">
              Photography · Films · Stories
            </p>

            <h1 className="mt-3 font-serif text-4xl font-medium tracking-wide text-[#242823]">
              {invoice.businessName || "KIRANARK Photography"}
            </h1>

            <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-[#73766e]">
              {invoice.businessAddress && (
                <p className="max-w-xs whitespace-pre-line">
                  {invoice.businessAddress}
                </p>
              )}
              {invoice.businessPhone && <p>{invoice.businessPhone}</p>}
              {invoice.businessEmail && <p>{invoice.businessEmail}</p>}
              {invoice.businessState && <p>{invoice.businessState}</p>}
              {invoice.businessGSTIN && (
                <p className="pt-1 font-medium tracking-wide text-[#55594f]">
                  GSTIN: {invoice.businessGSTIN}
                </p>
              )}
            </div>
          </div>

          <div className="sm:min-w-[210px] sm:text-right">
            <p className="font-serif text-3xl tracking-[0.12em] text-[#9b8665]">
              INVOICE
            </p>

            <p className="mt-3 text-sm font-semibold tracking-wide text-[#292d28]">
              {invoice.invoiceNumber}
            </p>

            <div className="mt-5 space-y-2 text-xs text-[#73766e] sm:text-right">
              <div className="flex justify-between gap-6 sm:justify-end">
                <span>Issue date</span>
                <span className="font-medium text-[#292d28]">
                  {dateLabel(invoice.invoiceDate)}
                </span>
              </div>

              <div className="flex justify-between gap-6 sm:justify-end">
                <span>Due date</span>
                <span className="font-medium text-[#292d28]">
                  {dateLabel(invoice.dueDate)}
                </span>
              </div>

              <div className="flex justify-between gap-6 sm:justify-end">
                <span>Status</span>
                <span className="font-semibold uppercase tracking-wider text-[#9b8665]">
                  {invoice.invoiceStatus || "Draft"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Client and event information */}
        <div className="grid gap-8 border-b border-[#ded9ce] py-8 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#9b8665]">
              Prepared for
            </p>

            <h3 className="mt-3 font-serif text-2xl text-[#292d28]">
              {invoice.clientName || "Client"}
            </h3>

            <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#73766e]">
              {invoice.billingAddress && (
                <p className="whitespace-pre-line">{invoice.billingAddress}</p>
              )}
              {invoice.clientState && <p>{invoice.clientState}</p>}
              {invoice.clientPhone && <p>{invoice.clientPhone}</p>}
              {invoice.clientEmail && <p>{invoice.clientEmail}</p>}
              {invoice.clientGSTIN && (
                <p className="pt-1 font-medium text-[#55594f]">
                  GSTIN: {invoice.clientGSTIN}
                </p>
              )}
            </div>
          </div>

          <div className="sm:border-l sm:border-[#ded9ce] sm:pl-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#9b8665]">
              Project details
            </p>

            <h3 className="mt-3 font-serif text-2xl text-[#292d28]">
              {invoice.eventType || "Photography Services"}
            </h3>

            <div className="mt-3 space-y-2 text-xs text-[#73766e]">
              {invoice.eventDate && (
                <p>
                  <span className="text-[#9b9b91]">Event date</span>
                  <span className="ml-3 font-medium text-[#292d28]">
                    {dateLabel(invoice.eventDate)}
                  </span>
                </p>
              )}

              {invoice.venue && (
                <p>
                  <span className="text-[#9b9b91]">Venue</span>
                  <span className="ml-3 font-medium text-[#292d28]">
                    {invoice.venue}
                  </span>
                </p>
              )}

              {invoice.packageName && (
                <p>
                  <span className="text-[#9b9b91]">Package</span>
                  <span className="ml-3 font-medium text-[#292d28]">
                    {invoice.packageName}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Itemised services */}
        <div className="pt-8">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#9b8665]">
                Billing statement
              </p>
              <h3 className="mt-1 font-serif text-2xl text-[#292d28]">
                Services & charges
              </h3>
            </div>

            <p className="text-[10px] uppercase tracking-[0.15em] text-[#9b9b91]">
              Amounts in INR
            </p>
          </div>

          <div className="overflow-hidden border-y border-[#c7b99f]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#ded9ce] text-[10px] uppercase tracking-[0.16em] text-[#85877e]">
                  <th className="py-4 pr-3 text-left font-semibold">
                    Description
                  </th>
                  <th className="px-2 py-4 text-right font-semibold">Qty</th>
                  <th className="px-2 py-4 text-right font-semibold">Rate</th>
                  <th className="py-4 pl-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>

              <tbody>
                {lineItems.map((item, index) => (
                  <tr
                    key={index}
                    className="border-b border-[#e7e3da] last:border-0"
                  >
                    <td className="py-5 pr-3 align-top">
                      <p className="font-medium text-[#292d28]">
                        {item.description}
                      </p>
                    </td>

                    <td className="px-2 py-5 text-right align-top text-[#73766e]">
                      {item.quantity}
                    </td>

                    <td className="px-2 py-5 text-right align-top text-[#73766e]">
                      {currency(item.rate)}
                    </td>

                    <td className="py-5 pl-2 text-right align-top font-medium text-[#292d28]">
                      {currency(
                        Number(item.quantity || 0) * Number(item.rate || 0),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals */}
        <div className="mt-8 flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
          <div className="max-w-xs">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9b8665]">
              A note from us
            </p>
            <p className="mt-3 font-serif text-lg leading-relaxed text-[#55594f]">
              Every moment deserves to be remembered beautifully.
            </p>
          </div>

          <div className="w-full max-w-sm">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-[#73766e]">
                <span>Subtotal</span>
                <span className="font-medium text-[#292d28]">
                  {currency(invoice.subtotal)}
                </span>
              </div>

              {invoice.gstEnabled && invoice.gstType === "CGST_SGST" && (
                <>
                  <div className="flex justify-between text-[#73766e]">
                    <span>CGST ({Number(invoice.gstRate) / 2}%)</span>
                    <span className="font-medium text-[#292d28]">
                      {currency(invoice.cgstAmount)}
                    </span>
                  </div>

                  <div className="flex justify-between text-[#73766e]">
                    <span>SGST ({Number(invoice.gstRate) / 2}%)</span>
                    <span className="font-medium text-[#292d28]">
                      {currency(invoice.sgstAmount)}
                    </span>
                  </div>
                </>
              )}
                          

              {invoice.gstEnabled && invoice.gstType === "IGST" && (
                <div className="flex justify-between text-[#73766e]">
                  <span>IGST ({invoice.gstRate}%)</span>
                  <span className="font-medium text-[#292d28]">
                    {currency(invoice.igstAmount)}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-5 border-y border-[#c7b99f] py-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-serif text-xl text-[#292d28]">
                  Grand total
                </span>
                <span className="text-xl font-semibold tracking-tight text-[#292d28]">
                  {currency(invoice.totalAmount)}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between text-[#73766e]">
                <span>Amount received</span>
                <span className="font-medium text-[#52634f]">
                  {currency(invoice.paidAmount)}
                </span>
              </div>

              <div className="flex justify-between text-sm font-semibold text-[#292d28]">
                <span>Balance due</span>
                <span>{currency(invoice.balanceAmount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment history */}
        {allocations.length > 0 && (
          <div className="mt-10 border-t border-[#ded9ce] pt-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9b8665]">
              Payment record
            </p>

            <div className="mt-4">
              {allocations.map((allocation) => (
                <div
                  key={allocation.id}
                  className="flex justify-between gap-4 border-b border-[#e7e3da] py-3 text-xs last:border-0"
                >
                  <div>
                    <p className="font-medium text-[#292d28]">
                      {allocation.method || "Payment"}
                    </p>
                    <p className="mt-1 text-[#85877e]">
                      {dateLabel(allocation.paymentDate)}
                    </p>
                  </div>

                  <p className="font-medium text-[#52634f]">
                    {currency(allocation.amount)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {invoice.notes && (
          <div className="mt-8 border-t border-[#ded9ce] pt-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9b8665]">
              Additional notes
            </p>
            <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[#73766e]">
              {invoice.notes}
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-14 border-t border-[#c7b99f] pt-6 text-center">
          <p className="font-serif text-xl tracking-wide text-[#292d28]">
            Thank you.
          </p>

          <p className="mt-2 text-[9px] uppercase tracking-[0.3em] text-[#9b8665]">
            {invoice.businessName || "KIRANARK Photography"}
          </p>

          <p className="mt-3 text-[10px] text-[#9b9b91]">
            We appreciate your trust in our work.
          </p>
        </div>
      </div>


<style>{`
  @media print {
    @page {
      size: A4;
      margin: 12mm;
    }

    html,
    body {
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      background: white !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body > *:not(.invoice-preview-modal) {
      display: none !important;
    }

    .invoice-preview-modal {
      position: static !important;
      inset: auto !important;
      display: block !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      background: transparent !important;
      overflow: visible !important;
      visibility: visible !important;
    }

    .invoice-preview-shell {
      position: static !important;
      display: block !important;
      width: 100% !important;
      max-width: none !important;
      height: auto !important;
      max-height: none !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
      border: 0 !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      transform: none !important;
      background: white !important;
      visibility: visible !important;
    }

    .invoice-preview-modal * {
      visibility: visible !important;
    }

    .invoice-preview-modal button,
    .invoice-preview-modal .print\\:hidden {
      display: none !important;
    }

    .invoice-print-area {
      position: static !important;
      display: block !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
      background: #f8f7f2 !important;
      color: #292d28 !important;
      break-before: avoid !important;
      page-break-before: avoid !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .invoice-print-area table {
      width: 100% !important;
      border-collapse: collapse !important;
      page-break-inside: auto !important;
    }

    .invoice-print-area thead {
      display: table-header-group !important;
    }

    .invoice-print-area tfoot {
      display: table-footer-group !important;
    }

    .invoice-print-area tr,
    .invoice-print-area img,
    .invoice-print-area h1,
    .invoice-print-area h2,
    .invoice-print-area h3 {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }

    .invoice-print-area p {
      orphans: 3;
      widows: 3;
    }

    .invoice-print-area section {
      break-inside: avoid;
    }

    .invoice-print-area .overflow-hidden {
      overflow: visible !important;
    }
  }
`}</style>

    </Modal>
  );
}

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [formOpen, setFormOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [studioProfile, setStudioProfile] = useState(null);

  const [viewInvoice, setViewInvoice] = useState(null);
  const [allocatingInvoice, setAllocatingInvoice] = useState(null);
  const [allocationState, setAllocationState] = useState({
    invoiceId: null,
    items: [],
  });
  const [previewAllocationState, setPreviewAllocationState] = useState({
    invoiceId: null,
    items: [],
  });
  const [allocationPaymentId, setAllocationPaymentId] = useState("");
  const [allocationAmount, setAllocationAmount] = useState("");
  const [allocationLoading, setAllocationLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [allocationToRemove, setAllocationToRemove] = useState(null);
  const [removingAllocation, setRemovingAllocation] = useState(false);
  const [sendTarget, setSendTarget] = useState(null);
  const [sendAllocations, setSendAllocations] = useState([]);
  const [sendReady, setSendReady] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendingChannel, setSendingChannel] = useState("");
  const [sendNotice, setSendNotice] = useState("");

  const allocations =
    allocatingInvoice?.id === allocationState.invoiceId
      ? allocationState.items
      : [];
  const previewAllocations =
    viewInvoice?.id === previewAllocationState.invoiceId
      ? previewAllocationState.items
      : [];

  useEffect(() => {
    let active = true;

    getStudioProfile()
      .then((profile) => {
        if (active) setStudioProfile(profile);
      })
      .catch((err) => {
        console.error("Studio profile load failed:", err);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubInvoices = subscribeToInvoices(
      (items) => {
        setInvoices(items);
        setLoading(false);
      },
      (err) => {
        setError(err.message || "Unable to load invoices.");
        setLoading(false);
      },
    );

    const unsubBookings = subscribeToBookings(setBookings, (err) =>
      setError(err.message || "Unable to load bookings."),
    );

    const unsubPayments = subscribeToPayments(setPayments, (err) =>
      setError(err.message || "Unable to load payments."),
    );

    const unsubPackages = subscribeToPackages(setPackages, (err) =>
      setError(err.message || "Unable to load photography packages."),
    );

    return () => {
      unsubInvoices();
      unsubBookings();
      unsubPayments();
      unsubPackages();
    };
  }, []);

  useEffect(() => {
    const invoiceId = allocatingInvoice?.id;
    if (!invoiceId) return;

    return subscribeToInvoicePayments(
      invoiceId,
      (items) => setAllocationState({ invoiceId, items }),
      (err) => setError(err.message || "Unable to load allocations."),
    );
  }, [allocatingInvoice?.id]);

  useEffect(() => {
    const invoiceId = viewInvoice?.id;
    if (!invoiceId) return;

    return subscribeToInvoicePayments(
      invoiceId,
      (items) => setPreviewAllocationState({ invoiceId, items }),
      (err) =>
        setError(err.message || "Unable to load invoice payment history."),
    );
  }, [viewInvoice?.id]);

  const activeBookings = useMemo(
    () => bookings.filter((booking) => booking.bookingStatus !== "Cancelled"),
    [bookings],
  );

  const filteredInvoices = useMemo(() => {
    const term = search.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const matchesSearch =
        !term ||
        [
          invoice.invoiceNumber,
          invoice.clientName,
          invoice.eventType,
          invoice.packageName,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(term),
        );

      const matchesStatus =
        statusFilter === "All" || invoice.invoiceStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [invoices, search, statusFilter]);

  const pagination = usePagination(
    filteredInvoices,
    `${search}|${statusFilter}`,
  );

  const stats = useMemo(() => {
    const total = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.totalAmount || 0),
      0,
    );

    const collected = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.paidAmount || 0),
      0,
    );

    const outstanding = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.balanceAmount || 0),
      0,
    );

    return {
      count: invoices.length,
      total,
      collected,
      outstanding,
    };
  }, [invoices]);

  const totals = useMemo(() => {
    try {
      return calculateInvoiceTotals(form);
    } catch {
      return {
        subtotal: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        paidAmount: 0,
        balanceAmount: 0,
      };
    }
  }, [form]);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateLineItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      lineItems: current.lineItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addLineItem = () => {
    setForm((current) => ({
      ...current,
      lineItems: [
        ...current.lineItems,
        { description: "", quantity: 1, rate: 0 },
      ],
    }));
  };

  const removeLineItem = (index) => {
    setForm((current) => ({
      ...current,
      lineItems: current.lineItems.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  };

  const createPackageSnapshot = (item) => {
    if (!item) return null;

    return {
      id: item.id || "",
      name: item.name || "",
      category: item.category || "",
      description: item.description || "",
            price: Number(item.price || 0),
      duration: item.duration || "",
      deliverables: Array.isArray(item.deliverables)
        ? [...item.deliverables]
        : [],
      addOns: Array.isArray(item.addOns)
        ? item.addOns.map((addOn) => ({ ...addOn }))
        : [],
    };
  };

  const selectInvoicePackage = (packageId) => {
    const selectedPackage = packages.find(
      (item) => item.id === packageId && item.status === "Active",
    );

    if (!selectedPackage) {
      updateField("packageId", "");
      updateField("packageSnapshot", null);
      return;
    }

    const snapshot = createPackageSnapshot(selectedPackage);

    setForm((current) => ({
      ...current,
      packageId: selectedPackage.id,
      packageName: selectedPackage.name,
      packageSnapshot: snapshot,
      lineItems: current.lineItems.length
        ? current.lineItems.map((item, index) =>
            index === 0
              ? {
                  ...item,
                  description: selectedPackage.name,
                  rate: Number(selectedPackage.price || 0),
                }
              : item,
          )
        : [
            {
              description: selectedPackage.name,
              quantity: 1,
              rate: Number(selectedPackage.price || 0),
            },
          ],
    }));
  };

  const selectBooking = (bookingId) => {
    const booking = activeBookings.find((item) => item.id === bookingId);

    if (!booking) {
      updateField("bookingId", "");
      return;
    }

    setForm((current) => ({
      ...current,
      bookingId,
      clientId: booking.clientId || "",
      clientName: booking.clientName || "",
      clientPhone: booking.clientPhone || booking.phone || "",
      clientEmail: booking.clientEmail || booking.email || "",
      eventType: booking.eventType || "",
      eventDate: booking.eventDate || "",
      venue: booking.venue || "",
      packageId: booking.packageId || "",
      packageName: booking.packageName || "",
      packageSnapshot:
        booking.packageSnapshot ||
        createPackageSnapshot(
          packages.find((item) => item.id === booking.packageId),
        ),
      lineItems: [
        {
          description:
            booking.packageName || booking.eventType || "Photography Services",
          quantity: 1,
          rate: Number(booking.totalAmount || 0),
        },
      ],
    }));
  };

  const openCreate = () => {
    setEditingInvoice(null);
    setForm({
      ...emptyForm(),
      ...businessFromProfile(studioProfile),
    });
    setError("");
    setFormOpen(true);
  };

  const openEdit = (invoice) => {
    setEditingInvoice(invoice);
    const profileDetails = businessFromProfile(studioProfile);

    setForm({
      ...emptyForm(),
      ...profileDetails,
      ...invoice,
      businessName: invoice.businessName || profileDetails.businessName,
      businessAddress: invoice.businessAddress || profileDetails.businessAddress,
      businessPhone: invoice.businessPhone || profileDetails.businessPhone,
      businessEmail: invoice.businessEmail || profileDetails.businessEmail,
      businessGSTIN: invoice.businessGSTIN || profileDetails.businessGSTIN,
      businessState: invoice.businessState || profileDetails.businessState,
      lineItems: invoice.lineItems?.length
        ? invoice.lineItems
        : [{ description: "Photography Services", quantity: 1, rate: 0 }],
      paidAmount: Number(invoice.paidAmount || 0),
    });

    setError("");
    setFormOpen(true);
  };

  const saveInvoice = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.clientName.trim()) {
      setError("Please enter the client name.");
      return;
    }

    if (!form.lineItems.length) {
      setError("Add at least one invoice item.");
      return;
    }

    if (form.lineItems.some((item) => !item.description?.trim())) {
      setError("Every line item needs a description.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        ...form,
        clientName: form.clientName.trim(),
        lineItems: form.lineItems.map((item) => ({
          description: item.description.trim(),
          quantity: Number(item.quantity),
          rate: Number(item.rate),
        })),
        gstEnabled: Boolean(form.gstEnabled),
        gstRate: Number(form.gstRate || 0),
      };

      if (editingInvoice) {
        await updateInvoice(editingInvoice.id, payload);
      } else {
        await createInvoice(payload);
      }

      setFormOpen(false);
      setEditingInvoice(null);
      setForm(emptyForm());
    } catch (err) {
      setError(err.message || "Unable to save invoice.");
    } finally {
      setSaving(false);
    }
  };

  const openAllocation = (invoice) => {
    setAllocationState({ invoiceId: invoice.id, items: [] });
    setAllocatingInvoice(invoice);
    setAllocationPaymentId("");
    setAllocationAmount("");
    setError("");
  };

  const availablePayments = useMemo(() => {
    if (!allocatingInvoice?.bookingId) return [];

    return payments.filter((payment) => {
      if (payment.bookingId !== allocatingInvoice.bookingId) return false;

      const available =
        Number(payment.amount || 0) - Number(payment.allocatedAmount || 0);

      return available > 0;
    });
  }, [payments, allocatingInvoice]);

  const selectedPayment = availablePayments.find(
    (payment) => payment.id === allocationPaymentId,
  );

  const allocatePayment = async (event) => {
    event.preventDefault();
    setError("");

    try {
      setAllocationLoading(true);

      await allocatePaymentToInvoice({
        invoiceId: allocatingInvoice.id,
        paymentId: allocationPaymentId,
        amount: Number(allocationAmount),
      });

      setAllocationPaymentId("");
      setAllocationAmount("");
    } catch (err) {
      setError(err.message || "Unable to allocate payment.");
    } finally {
      setAllocationLoading(false);
    }
  };

  const removeAllocation = (allocationId) => {
    setAllocationToRemove(allocationId);
  };

  const confirmRemoveAllocation = async () => {
    if (!allocationToRemove || removingAllocation) return;

    setRemovingAllocation(true);

    try {
      setError("");
      await removeInvoicePayment(allocationToRemove);
      setAllocationToRemove(null);
    } catch (err) {
      setError(err.message || "Unable to remove allocation.");
      setAllocationToRemove(null);
    } finally {
      setRemovingAllocation(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      setError("");
      await deleteInvoice(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message || "Unable to delete invoice.");
      setDeleteTarget(null);
    }
  };

  const openPreview = (invoice) => {
    setPreviewAllocationState({ invoiceId: invoice.id, items: [] });
    setViewInvoice(invoice);
  };

  const openSend = (invoice) => {
    setSendError("");
    setSendNotice("");
    setSendTarget(invoice);
    setSendReady(false);

    const knownAllocations =
      viewInvoice?.id === invoice.id ? previewAllocations : null;

    if (knownAllocations) {
      setSendAllocations(knownAllocations);
      setSendReady(true);
      return;
    }

    getInvoicePayments(invoice.id)
      .then((items) => {
        setSendAllocations(items);
        setSendReady(true);
      })
      .catch(() => {
        setSendAllocations([]);
        setSendReady(true);
      });
  };

  const markSharedInvoice = async (invoice) => {
    const nextStatus = await markInvoiceSent(invoice.id);

    setSendTarget((current) =>
      current ? { ...current, invoiceStatus: nextStatus || current.invoiceStatus } : current,
    );
    setViewInvoice((current) =>
      current?.id === invoice.id
        ? { ...current, invoiceStatus: nextStatus || current.invoiceStatus }
        : current,
    );
  };

  const shareInvoice = async (channel) => {
    if (!sendTarget || sendingChannel) return;

    const href =
      channel === "email"
        ? invoiceEmailHref(sendTarget)
        : invoiceWhatsAppHref(sendTarget);

    if (!href) {
      setSendError(
        channel === "email"
          ? "This invoice has no client email. Add an email address, then send again."
          : "This invoice has no client phone number. Add a phone number, then send again.",
      );
      return;
    }

    if (channel === "whatsapp" && !isWhatsAppNumber(sendTarget.clientPhone)) {
      setSendError(
        "Add a full client phone number with country code, for example 9876543210, so WhatsApp can open that chat automatically.",
      );
      return;
    }

    setSendingChannel(channel);
    setSendError("");
    setSendNotice("");

    try {
      const pdfFile = createInvoicePdfFile(sendTarget, sendAllocations);
      const shareData = {
        files: [pdfFile],
        title: `Invoice ${sendTarget.invoiceNumber || ""}`.trim(),
        text: invoiceShareMessage(sendTarget),
      };

      if (navigator.canShare?.(shareData)) {
        try {
          await navigator.share(shareData);
          await markSharedInvoice(sendTarget);
          setSendNotice(
            channel === "whatsapp"
              ? "Invoice PDF is attached. Choose WhatsApp, then send it to this client."
              : "Invoice PDF is attached. Choose email, then send it to this client.",
          );
          return;
        } catch (err) {
          if (err?.name === "AbortError") return;
        }
      }

      downloadInvoicePdf(pdfFile);

      const link = document.createElement("a");
      link.href = href;
      if (channel === "whatsapp") {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      document.body.appendChild(link);
      link.click();
      link.remove();

      await markSharedInvoice(sendTarget);
      setSendNotice(
        channel === "email"
          ? "Invoice PDF downloaded. Attach that file in the email before sending."
          : `WhatsApp opened for ${sendTarget.clientName || "the client"} (${sendTarget.clientPhone}). Attach the downloaded PDF in that chat.`,
      );
    } catch (err) {
      setSendError(err.message || "Unable to prepare the invoice PDF.");
    } finally {
      setSendingChannel("");
    }
  };
  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            Finance
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, manage and track client invoices.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-slate-700"
        >
          <Plus size={17} />
          Create invoice
        </button>
      </div>

      {error && !formOpen && !allocatingInvoice && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle size={17} />
          {error}
          <button onClick={() => setError("")} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total invoices"
          value={stats.count}
          icon={<FileText size={19} />}
          isCurrency={false}
        />
        <StatCard
          label="Invoice value"
          value={stats.total}
          icon={<Receipt size={19} />}
        />
        <StatCard
          label="Collected"
          value={stats.collected}
          icon={<CheckCircle2 size={19} />}
        />
        <StatCard
          label="Outstanding"
          value={stats.outstanding}
          icon={<AlertCircle size={19} />}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoices or clients..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={`${inputClass} sm:w-48`}
          >
            <option value="All">All statuses</option>
            <option value="Draft">Draft</option>
            <option value="Sent">Sent</option>
            <option value="Partially Paid">Partially paid</option>
            <option value="Paid">Paid</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
            <LoaderCircle size={18} className="animate-spin" />
            Loading invoices...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <FileText size={25} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-800">
              No invoices found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create an invoice to start tracking billing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-medium">Invoice</th>
                  <th className="px-5 py-4 font-medium">Client</th>
                  <th className="px-5 py-4 font-medium">Date</th>
                  <th className="px-5 py-4 text-right font-medium">Total</th>
                  <th className="px-5 py-4 text-right font-medium">Balance</th>
                  <th className="px-5 py-4 font-medium">Status</th>
                  <th className="px-5 py-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagination.pageItems.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800">
                        {invoice.invoiceNumber}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {invoice.eventType || "Invoice"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-800">
                        {invoice.clientName}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {invoice.clientPhone || invoice.clientEmail || "—"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-500">
                      {dateLabel(invoice.invoiceDate)}
                    </td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-slate-800">
                      {currency(invoice.totalAmount)}
                    </td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-slate-800">
                      {currency(invoice.balanceAmount)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[invoice.invoiceStatus] || statusStyles.Draft}`}
                      >
                        {invoice.invoiceStatus || "Draft"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <ActionButton
                          title="Preview invoice"
                          onClick={() => openPreview(invoice)}
                        >
                          <Eye size={16} />
                        </ActionButton>
                        <ActionButton
                          title="Send invoice"
                          onClick={() => openSend(invoice)}
                        >
                          <Send size={16} />
                        </ActionButton>
                        <ActionButton
                          title="Allocate payment"
                          onClick={() => openAllocation(invoice)}
                        >
                          <CreditCard size={16} />
                        </ActionButton>
                        <ActionButton
                          title="Edit invoice"
                          onClick={() => openEdit(invoice)}
                        >
                          <Pencil size={16} />
                        </ActionButton>
                        <ActionButton
                          title="Delete invoice"
                          onClick={() => setDeleteTarget(invoice)}
                          danger
                        >
                          <Trash2 size={16} />
                        </ActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredInvoices.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="invoices"
          />
        )}
      </div>
            {formOpen && (
        <Modal onClose={() => setFormOpen(false)} wide>
          <form onSubmit={saveInvoice}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">
                  {editingInvoice ? "Edit invoice" : "Create invoice"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingInvoice
                    ? editingInvoice.invoiceNumber
                    : "A new invoice number will be generated automatically."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-7 p-6">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <section>
                <SectionHeading>Invoice details</SectionHeading>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Linked booking">
                    <select
                      value={form.bookingId}
                      onChange={(event) => selectBooking(event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Standalone invoice</option>
                      {activeBookings.map((booking) => (
                        <option key={booking.id} value={booking.id}>
                          {booking.clientName || "Client"} ·{" "}
                          {booking.eventType || "Event"} ·{" "}
                          {dateLabel(booking.eventDate)}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Invoice date">
                    <input
                      type="date"
                      value={form.invoiceDate}
                      onChange={(event) =>
                        updateField("invoiceDate", event.target.value)
                      }
                      className={inputClass}
                      required
                    />
                  </Field>

                  <Field label="Due date">
                    <input
                      type="date"
                      value={form.dueDate}
                      onChange={(event) =>
                        updateField("dueDate", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                </div>
              </section>

              <section>
                <SectionHeading>Client billing details</SectionHeading>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Client name">
                    <input
                      value={form.clientName}
                      onChange={(event) =>
                        updateField("clientName", event.target.value)
                      }
                      className={inputClass}
                      required
                    />
                  </Field>
                  <Field label="Phone">
                    <input
                      value={form.clientPhone}
                      onChange={(event) =>
                        updateField("clientPhone", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Email">
                    <input
                      type="email"
                      value={form.clientEmail}
                      onChange={(event) =>
                        updateField("clientEmail", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Client GSTIN">
                    <input
                      value={form.clientGSTIN}
                      onChange={(event) =>
                        updateField("clientGSTIN", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Billing state">
                    <input
                      value={form.clientState}
                      onChange={(event) =>
                        updateField("clientState", event.target.value)
                      }
                      placeholder="e.g. Karnataka"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Billing address" className="sm:col-span-2">
                    <textarea
                      value={form.billingAddress}
                      onChange={(event) =>
                        updateField("billingAddress", event.target.value)
                      }
                      rows={2}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </section>

              <section>
                <SectionHeading>Event details</SectionHeading>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Event type">
                    <input
                      value={form.eventType}
                      onChange={(event) =>
                        updateField("eventType", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Event date">
                    <input
                      type="date"
                      value={form.eventDate}
                      onChange={(event) =>
                        updateField("eventDate", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Venue">
                    <input
                      value={form.venue}
                      onChange={(event) =>
                        updateField("venue", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label={form.bookingId ? "Booking package" : "Photography package"}>
                    {form.bookingId ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                        {form.packageName || "No package recorded on this booking"}
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                          Package details and invoice amount are inherited from the booking.
                        </p>
                      </div>
                    ) : (
                      <select
                        value={form.packageId || "custom"}
                        onChange={(event) =>
                          selectInvoicePackage(
                            event.target.value === "custom" ? "" : event.target.value,
                          )
                        }
                        className={inputClass}
                      >
                        <option value="custom">Custom / no saved package</option>
                        {packages
                          .filter((item) => item.status === "Active")
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} · {currency(item.price)}
                            </option>
                          ))}
                        {form.packageId &&
                          !packages.some(
                            (item) =>
                              item.id === form.packageId && item.status === "Active",
                          ) && (
                            <option value={form.packageId}>
                              {form.packageName || "Previously selected package"}
                            </option>
                          )}
                      </select>
                    )}
                  </Field>
                  <Field label="Package name / invoice display">
                    <input
                      value={form.packageName}
                      onChange={(event) =>
                        updateField("packageName", event.target.value)
                      }
                      placeholder="Enter a package name"
                      className={inputClass}
                    />
                  </Field>
                  {!form.bookingId && form.packageSnapshot && (
                    <div className="rounded-xl border border-[#e7e1d5] bg-[#faf9f6] p-3 text-xs leading-relaxed text-slate-600 sm:col-span-2">
                      <p className="font-semibold text-slate-800">
                        {form.packageSnapshot.category || "Photography"} package
                        {form.packageSnapshot.duration
                          ? ` · ${form.packageSnapshot.duration}`
                          : ""}
                      </p>
                      {form.packageSnapshot.description && (
                        <p className="mt-1">{form.packageSnapshot.description}</p>
                      )}
                      {form.packageSnapshot.deliverables?.length > 0 && (
                        <p className="mt-1">
                          Includes: {form.packageSnapshot.deliverables.join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between">
                  <SectionHeading>Invoice items</SectionHeading>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-black"
                  >
                    <PlusCircle size={16} />
                    Add item
                  </button>
                </div>

                <div className="space-y-3">
                  {form.lineItems.map((item, index) => (
                    <div
                      key={index}
                      className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_90px_140px_40px]"
                    >
                      <Field label="Description">
                        <input
                          value={item.description}
                          onChange={(event) =>
                            updateLineItem(
                              index,
                              "description",
                              event.target.value,
                            )
                          }
                          className={inputClass}
                          required
                        />
                      </Field>
                      <Field label="Quantity">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(event) =>
                            updateLineItem(
                              index,
                              "quantity",
                              event.target.value,
                            )
                          }
                          className={inputClass}
                          required
                        />
                      </Field>
                      <Field label="Rate (₹)">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.rate}
                          onChange={(event) =>
                            updateLineItem(index, "rate", event.target.value)
                          }
                          className={inputClass}
                          required
                        />
                      </Field>
                      <div className="flex items-end justify-center pb-1">
                        <button
                          type="button"
                          onClick={() => removeLineItem(index)}
                          disabled={form.lineItems.length === 1}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        >
                          <MinusCircle size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <SectionHeading>GST settings</SectionHeading>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Include GST in this invoice
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Enable GST calculations for this invoice only.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(form.gstEnabled)}
                    onChange={(event) =>
                      updateField("gstEnabled", event.target.checked)
                    }
                    className="h-5 w-5 accent-slate-900"
                  />
                </label>

                {form.gstEnabled && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="GST percentage">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={form.gstRate}
                        onChange={(event) =>
                          updateField("gstRate", event.target.value)
                        }
                        className={inputClass}
                      />
                    </Field>

                    <Field label="GST type">
                      <select
                        value={form.gstType}
                        onChange={(event) =>
                          updateField("gstType", event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="CGST_SGST">
                          CGST + SGST (Intra-state)
                        </option>
                        <option value="IGST">IGST (Inter-state)</option>
                      </select>
                    </Field>
                  </div>
                )}
              </section>

              <section>
                <SectionHeading>Business details on invoice</SectionHeading>
                <p className="mb-4 text-xs text-slate-500">
                  Filled from Settings. Saved invoices keep their own copy.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Business name">
                    <input
                      value={form.businessName}
                      onChange={(event) =>
                        updateField("businessName", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Business GSTIN">
                    <input
                      value={form.businessGSTIN}
                      onChange={(event) =>
                        updateField("businessGSTIN", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Business phone">
                    <input
                      value={form.businessPhone}
                      onChange={(event) =>
                        updateField("businessPhone", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Business email">
                    <input
                      value={form.businessEmail}
                      onChange={(event) =>
                        updateField("businessEmail", event.target.value)
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Business state">
                    <input
                      value={form.businessState}
                      onChange={(event) =>
                        updateField("businessState", event.target.value)
                      }
                      placeholder="e.g. Karnataka"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Business address" className="sm:col-span-2">
                    <textarea
                      value={form.businessAddress}
                      onChange={(event) =>
                        updateField("businessAddress", event.target.value)
                      }
                      rows={2}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </section>

              <section>
                <SectionHeading>Invoice notes and status</SectionHeading>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Invoice status">
                    <select
                      value={form.invoiceStatus}
                      onChange={(event) =>
                        updateField("invoiceStatus", event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="Draft">Draft</option>
                      <option value="Sent">Sent</option>
                    </select>
                  </Field>
                  <Field label="Notes">
                    <textarea
                      value={form.notes}
                      onChange={(event) =>
                        updateField("notes", event.target.value)
                      }
                      rows={2}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </section>

              <section className="rounded-2xl bg-slate-50 p-5">
                <h3 className="mb-4 text-sm font-semibold text-slate-800">
                  Invoice calculation
                </h3>
                <div className="ml-auto max-w-sm space-y-3 text-sm">
                  <SummaryLine
                    label="Subtotal"
                    value={currency(totals.subtotal)}
                  />
                  {form.gstEnabled && form.gstType === "CGST_SGST" && (
                    <>
                      <SummaryLine
                        label="CGST"
                        value={currency(totals.cgstAmount)}
                      />
                      <SummaryLine
                        label="SGST"
                        value={currency(totals.sgstAmount)}
                      />
                    </>
                  )}
                  {form.gstEnabled && form.gstType === "IGST" && (
                    <SummaryLine
                      label="IGST"
                      value={currency(totals.igstAmount)}
                    />
                  )}
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900">
                    <span>Grand total</span>
                    <span>{currency(totals.totalAmount)}</span>
                  </div>
                </div>
              </section>
            </div>

            <div className="sticky bottom-0 flex justify-end gap-3 border-t border-slate-100 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
              >
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {editingInvoice ? "Save changes" : "Create invoice"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {viewInvoice && (
        <InvoicePreview
          invoice={viewInvoice}
          allocations={previewAllocations}
          onClose={() => setViewInvoice(null)}
          onSend={() => openSend(viewInvoice)}
        />
      )}

      {allocatingInvoice && (
        <Modal onClose={() => setAllocatingInvoice(null)}>
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">Allocate payment</h2>
              <p className="mt-1 text-xs text-slate-500">
                {allocatingInvoice.invoiceNumber}
              </p>
            </div>
            <button
              onClick={() => setAllocatingInvoice(null)}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
            >
              <X size={19} />
            </button>
          </div>

          <div className="space-y-5 p-6">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Invoice total</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {currency(allocatingInvoice.totalAmount)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Outstanding</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {currency(allocatingInvoice.balanceAmount)}
                </p>
              </div>
            </div>

            {!allocatingInvoice.bookingId ? (
              <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                This invoice is not linked to a booking. Payment allocation is
                available for booking-linked invoices.
              </p>
            ) : (
              <form onSubmit={allocatePayment} className="space-y-4">
                <Field label="Select existing booking payment">
                  <select
                    value={allocationPaymentId}
                    onChange={(event) => {
                      setAllocationPaymentId(event.target.value);
                      const payment = availablePayments.find(
                        (item) => item.id === event.target.value,
                      );

                      setAllocationAmount(
                        payment
                          ? String(
                              Math.min(
                                Number(payment.amount || 0) -
                                  Number(payment.allocatedAmount || 0),
                                Number(allocatingInvoice.balanceAmount || 0),
                              ),
                            )
                          : "",
                      );
                    }}
                    className={inputClass}
                    required
                  >
                    <option value="">Choose payment</option>
                    {availablePayments.map((payment) => (
                      <option key={payment.id} value={payment.id}>
                        {dateLabel(payment.paymentDate)} · {payment.method} ·
                        Available{" "}
                        {currency(
                          Number(payment.amount || 0) -
                            Number(payment.allocatedAmount || 0),
                        )}
                      </option>
                    ))}
                  </select>
                </Field>

                {selectedPayment && (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                    Original payment: {currency(selectedPayment.amount)}
                    <br />
                    Already allocated:{" "}
                    {currency(selectedPayment.allocatedAmount || 0)}
                  </div>
                )}

                <Field label="Amount to allocate (₹)">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={Math.min(
                      Number(selectedPayment?.amount || 0) -
                        Number(selectedPayment?.allocatedAmount || 0),
                      Number(allocatingInvoice.balanceAmount || 0),
                    )}
                    value={allocationAmount}
                    onChange={(event) =>
                      setAllocationAmount(event.target.value)
                    }
                    className={inputClass}
                    required
                  />
                </Field>

                <button
                  type="submit"
                  disabled={allocationLoading || !allocationPaymentId}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {allocationLoading && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}
                  Allocate payment
                </button>
              </form>
            )}

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">
                Allocated payments
              </h3>

              {allocations.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No payments allocated to this invoice yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {allocations.map((allocation) => (
                    <div
                      key={allocation.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {currency(allocation.amount)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {dateLabel(allocation.paymentDate)} ·{" "}
                          {allocation.method}
                        </p>
                      </div>
                      <button
                        onClick={() => removeAllocation(allocation.id)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove allocation"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      {sendTarget && (
        <Modal onClose={() => !sendingChannel && setSendTarget(null)}>
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Send invoice
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {sendTarget.invoiceNumber} · {sendTarget.clientName || "Client"}
                </p>
              </div>
              <button
                onClick={() => setSendTarget(null)}
                disabled={Boolean(sendingChannel)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-500">
              WhatsApp chat links can send the message, but they cannot carry a
              file. When your device can share files, the invoice PDF is
              attached. Otherwise the PDF downloads and the client chat opens.
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => shareInvoice("email")}
                disabled={Boolean(sendingChannel) || !sendReady}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <Mail size={18} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-slate-800">
                      Send by email
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {sendTarget.clientEmail || "No email on this invoice"}
                    </span>
                  </span>
                </span>
                {sendingChannel === "email" && (
                  <LoaderCircle size={16} className="animate-spin text-slate-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => shareInvoice("whatsapp")}
                disabled={Boolean(sendingChannel) || !sendReady}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <MessageCircle size={18} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-slate-800">
                      Send by WhatsApp
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {sendTarget.clientPhone || "No phone number on this invoice"}
                    </span>
                  </span>
                </span>
                {sendingChannel === "whatsapp" && (
                  <LoaderCircle size={16} className="animate-spin text-slate-500" />
                )}
              </button>
            </div>

            {sendError && (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {sendError}
              </p>
            )}

            {sendNotice && (
              <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {sendNotice}
              </p>
            )}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(allocationToRemove)}
        title="Remove this allocation?"
        message="Remove this payment allocation from the invoice? The original payment record will stay in Payments."
        confirmLabel="Remove allocation"
        loading={removingAllocation}
        onCancel={() => {
          if (!removingAllocation) setAllocationToRemove(null);
        }}
        onConfirm={confirmRemoveAllocation}
      />

      {deleteTarget && (
        <Modal onClose={() => setDeleteTarget(null)}>
          <div className="p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Trash2 size={22} />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              Delete invoice?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Are you sure you want to delete {deleteTarget.invoiceNumber}?
              Allocated payments must be removed first. Original booking
              payments will not be deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-700"
              >
                Delete invoice
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, isCurrency = true }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
        {isCurrency ? currency(value) : value}
      </p>
    </div>
  );
}

function ActionButton({ children, title, onClick, danger = false }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg p-2 transition ${
        danger
          ? "text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          : "text-slate-400 hover:bg-slate-100 hover:text-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

function SectionHeading({ children }) {
  return (
    <h3 className="mb-4 text-sm font-semibold text-slate-800">{children}</h3>
  );
}

function SummaryLine({ label, value }) {
  return (
    <div className="flex justify-between text-slate-500">
      <span>{label}</span>
      <span className="font-medium text-slate-700">{value}</span>
    </div>
  );
}