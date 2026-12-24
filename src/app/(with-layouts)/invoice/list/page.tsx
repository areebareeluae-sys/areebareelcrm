'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export default function InvoicesListPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [invoiceIdFilter, setInvoiceIdFilter] = useState('');
  const [propertyIdFilter, setPropertyIdFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modal States
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  useEffect(() => {
    fetchInvoices();
  }, [page, invoiceIdFilter, propertyIdFilter, statusFilter]);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        invoiceId: invoiceIdFilter,
        propertyId: propertyIdFilter,
        status: statusFilter,
        page: page.toString(),
      });

      const res = await fetch(`/api/property/invoice/list?${query}`);
      const data = await res.json();
      setInvoices(data.invoices || []);
    } catch (err) {
      console.error('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsPaid = async (id: string) => {
    if (!confirm('Are you sure you want to mark this invoice as Paid?')) return;

    try {
      const res = await fetch('/api/property/invoice/list', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert('Invoice marked as Paid successfully!');
        fetchInvoices();
      } else {
        alert(data.message || 'Failed to update invoice status');
      }
    } catch (err) {
      console.error('Error updating invoice:', err);
    }
  };

  // Professional Print Trigger Function
  const handlePrint = (invoice: any) => {
    const currency =
      invoice.property?.country?.toLowerCase() === 'pakistan' ? 'PKR' : 'AED';
    const currencyPrefix = currency === 'PKR' ? 'Rs ' : 'AED ';

    const salePrice = Number(invoice.property?.closedprice) || 0;
    const companyCommission = Number(invoice.companycommission) || 0;
    const tax = Number(invoice.govttax) || 0;
    const discount = Number(invoice.discount) || 0;

    const salesPersonId = invoice.salesPerson?.id || invoice.agentid || 'N/A';
    const salesPersonName =
      invoice.salesPerson?.name ||
      invoice.salesPersonName ||
      invoice.salesPerson?.fullname ||
      invoice.salesperson ||
      invoice.agentName ||
      invoice.property?.closedby ||
      'N/A';

    const salesCommissionRate = Number(
      invoice.salesCommissionRate ??
        invoice.commissionRate ??
        invoice.salesCommissionPercent ??
        0
    );

    const salesCommissionAmount =
      Number(
        invoice.agentcommission ??
          invoice.agentCommissionAmount ??
          invoice.salesCommissionAmount ??
          invoice.salesCommission ??
          invoice.agentCommission ??
          (salesCommissionRate > 0
            ? ((companyCommission || salePrice) * salesCommissionRate) / 100
            : 0)
      ) || 0;

    const baseTotal = Number(invoice.totalammount) || 0;
    const advanceAmount =
      Number(
        invoice.advanceAmount ??
          invoice.advance ??
          invoice.property?.advance
      ) || 0;

    const grandTotal =
      baseTotal > 0
        ? baseTotal + advanceAmount
        : Math.max(0, salePrice + companyCommission + tax - discount);

    const isPaid = invoice.status === 'Paid';
    const isPartial = !isPaid && advanceAmount > 0;
    const statusLabel = isPaid
      ? 'PAID IN FULL'
      : isPartial
      ? 'PARTIALLY PAID'
      : invoice.status || 'ACTIVE';

    const remainingBalance = isPaid
      ? 0
      : Math.max(0, grandTotal - advanceAmount);

    const subTotal = salePrice + companyCommission + tax;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <style>
            @page { size: A4; margin: 10mm; }
            * { box-sizing: border-box; }
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              color: #0f172a;
              margin: 0;
              padding: 0;
              background: #fff;
              font-size: 10.5px;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .invoice-box {
              width: 100%;
              max-width: 190mm;
              margin: 0 auto;
              background: #fff;
              position: relative;
            }
            .top-header {
              display: flex;
              justify-content: space-between;
              align-items: stretch;
              margin-bottom: 18px;
            }
            .title-col {
              width: 56%;
              padding-right: 16px;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
            }
            .invoice-title {
              font-family: Georgia, 'Times New Roman', serif;
              font-size: 42px;
              font-weight: 500;
              letter-spacing: 3px;
              color: #0b1f44;
              margin: 0 0 14px;
              line-height: 1;
            }
            .meta-grid {
              display: flex;
              gap: 28px;
              margin-bottom: 10px;
            }
            .meta-label {
              font-size: 9px;
              color: #64748b;
              margin-bottom: 2px;
            }
            .meta-value {
              font-size: 11px;
              font-weight: 700;
              color: #0f172a;
            }
            .header-rule {
              border-bottom: 1.5px solid #0b1f44;
              margin-top: 6px;
            }
            .brand-panel {
              width: 44%;
              background: #0b1f44 !important;
              color: #fff !important;
              padding: 18px 20px;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              position: relative;
            }
            .brand-panel img {
              max-height: 62px;
              width: auto;
              display: block;
            }
            .gold-bar {
              position: absolute;
              left: 0;
              right: 0;
              bottom: -10px;
              height: 6px;
              background: #c89d3c !important;
            }
            .parties-row {
              display: flex;
              justify-content: space-between;
              gap: 16px;
              margin-top: 22px;
              margin-bottom: 16px;
            }
            .party-col { flex: 1; }
            .party-label { font-size: 9px; color: #64748b; margin-bottom: 3px; }
            .party-name {
              font-family: Georgia, 'Times New Roman', serif;
              font-size: 13px;
              font-weight: 700;
              color: #0b1f44;
              margin-bottom: 3px;
            }
            .party-line { font-size: 9.5px; color: #334155; line-height: 1.45; }
            .status-badge {
              display: inline-block;
              background: ${isPaid ? '#dcfce7' : '#fef3c7'} !important;
              color: ${isPaid ? '#166534' : '#92400e'} !important;
              font-size: 9px;
              font-weight: 700;
              padding: 4px 10px;
              border-radius: 3px;
              letter-spacing: 0.6px;
            }
            .sales-strip {
              display: flex;
              justify-content: space-between;
              background: #f8fafc !important;
              border: 1px solid #e2e8f0;
              border-left: 4px solid #c89d3c;
              padding: 9px 12px;
              margin-bottom: 16px;
              font-size: 10px;
            }
            .sales-strip div { display: flex; flex-direction: column; gap: 2px; }
            .sales-strip span { color: #64748b; font-size: 8.5px; text-transform: uppercase; }
            .sales-strip strong { color: #0b1f44; font-size: 10.5px; }
            .property-label { font-size: 9px; color: #64748b; margin-bottom: 2px; }
            .property-title {
              font-family: Georgia, 'Times New Roman', serif;
              font-size: 17px;
              font-weight: 700;
              color: #0b1f44;
              text-transform: uppercase;
              margin: 0 0 14px;
            }
            table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
            thead th {
              font-size: 9.5px;
              font-weight: 700;
              color: #0b1f44;
              border-bottom: 1.5px solid #0b1f44;
              padding: 8px 10px;
              text-align: left;
            }
            thead th.right, tbody td.right { text-align: right; }
            tbody td {
              padding: 10px;
              font-size: 10px;
              color: #1e293b;
              border-bottom: 1px solid #e2e8f0;
            }
            tbody tr:nth-child(odd) td { background: #f8fafc !important; }
            .summary-wrap {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              gap: 24px;
              margin-top: 8px;
            }
            .notes-col { width: 52%; font-size: 9.5px; color: #475569; line-height: 1.5; }
            .notes-title { font-weight: 700; color: #0b1f44; margin-top: 10px; margin-bottom: 2px; }
            .totals-col { width: 46%; }
            .sum-row {
              display: flex;
              justify-content: space-between;
              padding: 5px 0;
              font-size: 10px;
              border-bottom: 1px solid #e2e8f0;
            }
            .sum-total {
              display: flex;
              justify-content: space-between;
              padding: 7px 0;
              font-family: Georgia, 'Times New Roman', serif;
              font-size: 13px;
              font-weight: 700;
              color: #0b1f44;
              border-bottom: 1.5px solid #0b1f44;
            }
            .balance-box {
              margin-top: 8px;
              background: #0b1f44 !important;
              color: #fff !important;
              padding: 12px 14px;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .balance-box .label { font-size: 10.5px; color: #cbd5e1; }
            .balance-box .amount {
              font-family: Georgia, 'Times New Roman', serif;
              font-size: 20px;
              font-weight: 700;
            }
            .sig-row {
              display: flex;
              justify-content: space-between;
              gap: 40px;
              margin-top: 42px;
              margin-bottom: 24px;
            }
            .sig-col { flex: 1; border-top: 1px solid #0b1f44; padding-top: 6px; }
            .sig-name { font-size: 10.5px; font-weight: 700; color: #0b1f44; }
            .sig-role { font-size: 9px; color: #64748b; }
            .footer {
              border-top: 1.5px solid #0b1f44;
              padding-top: 12px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              font-size: 9px;
              color: #334155;
            }
            .footer-left { display: flex; align-items: center; gap: 10px; }
            .footer-meta { display: flex; gap: 14px; flex-wrap: wrap; }
          </style>
        </head>
        <body>
          <div class="invoice-box">
            <div class="top-header">
              <div class="title-col">
                <h1 class="invoice-title">INVOICE</h1>
                <div class="meta-grid">
                  <div>
                    <div class="meta-label">Invoice No</div>
                    <div class="meta-value">${invoice.id}</div>
                  </div>
                  <div>
                    <div class="meta-label">Issue Date</div>
                    <div class="meta-value">${new Date(
                      invoice.createdAt
                    ).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}</div>
                  </div>
                </div>
                <div class="header-rule"></div>
              </div>
              <div class="brand-panel">
                <img
                  src="/images/logos/Chiron Properties Logo without background.png"
                  alt="Chiron Properties"
                />
                <div class="gold-bar"></div>
              </div>
            </div>

            <div class="parties-row">
              <div class="party-col">
                <div class="party-label">Seller</div>
                <div class="party-name">${invoice.seller?.fullname || 'N/A'}</div>
                <div class="party-line">
                  ${invoice.seller?.phone || ''}<br/>
                  ${invoice.seller?.email || ''}<br/>
                  ${[invoice.seller?.city, invoice.seller?.country]
                    .filter(Boolean)
                    .join(', ')}
                </div>
              </div>
              <div class="party-col">
                <div class="party-label">Buyer</div>
                <div class="party-name">${invoice.buyer?.fullname || 'N/A'}</div>
                <div class="party-line">
                  ${invoice.buyer?.phone || ''}<br/>
                  ${[invoice.buyer?.city, invoice.buyer?.country]
                    .filter(Boolean)
                    .join(', ')}
                </div>
              </div>
              <div style="text-align: right;">
                <div class="party-label">Payment Status</div>
                <span class="status-badge">${statusLabel}</span>
              </div>
            </div>

            <div class="sales-strip">
              <div>
                <span>Sales Person</span>
                <strong>${salesPersonName} (ID: ${salesPersonId})</strong>
              </div>
              <div>
                <span>Sales Commission</span>
                <strong>${currencyPrefix}${salesCommissionAmount.toLocaleString()}${
                  salesCommissionRate > 0 ? ` (${salesCommissionRate}%)` : ''
                }</strong>
              </div>
              <div>
                <span>Company Commission</span>
                <strong>${currencyPrefix}${companyCommission.toLocaleString()}</strong>
              </div>
            </div>

            <div class="property-label">Property</div>
            <div class="property-title">${
              invoice.property?.title || 'Property Transaction'
            }</div>

            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th class="right">Amount (${currency})</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Property Base Price</td>
                  <td class="right">${salePrice.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Company Commission Fee</td>
                  <td class="right">${companyCommission.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Sales Person Commission (${salesPersonName} • ID: ${salesPersonId})</td>
                  <td class="right">${salesCommissionAmount.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Govt Tax / Charges</td>
                  <td class="right">${tax.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>

            <div class="summary-wrap">
              <div class="notes-col">
                <div class="notes-title">Terms</div>
                <div>
                  All sales are final upon signing.<br/>
                  Authorized property transaction via Areebareel CRM.
                </div>
              </div>
              <div class="totals-col">
                <div class="sum-row">
                  <span>Subtotal</span>
                  <span>${currencyPrefix}${subTotal.toLocaleString()}</span>
                </div>
                <div class="sum-row">
                  <span>Discount</span>
                  <span>-${currencyPrefix}${discount.toLocaleString()}</span>
                </div>
                <div class="sum-total">
                  <span>Total Amount</span>
                  <span>${currencyPrefix}${grandTotal.toLocaleString()}</span>
                </div>
                <div class="sum-row">
                  <span>Advance Paid</span>
                  <span>${currencyPrefix}${(
                    isPaid ? grandTotal : advanceAmount
                  ).toLocaleString()}</span>
                </div>
                <div class="balance-box">
                  <span class="label">Balance Due</span>
                  <span class="amount">${currencyPrefix}${remainingBalance.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div class="sig-row">
              <div class="sig-col">
                <div class="sig-name">${invoice.buyer?.fullname || 'Buyer'}</div>
                <div class="sig-role">Buyer Signature</div>
              </div>
              <div class="sig-col">
                <div class="sig-name">${invoice.createdby || 'Operations Manager'}</div>
                <div class="sig-role">Authorized Signatory</div>
              </div>
            </div>

            <div class="footer">
              <div class="footer-left">
                <img
                  src="${window.location.origin}/images/logo.png"
                  alt="Areeb Areel Corp"
                  style="height: 40px; width: auto; display: block; object-fit: contain;"
                />
                <div>
                  <strong>Areeb Areel Corp.</strong>
                  <span>•</span>
                  <strong>Chiron Properties</strong>
                </div>
              </div>
              <div class="footer-meta">
                <span>+92 309 1000070</span>
                <span>info@chironproperties.com</span>
                <span>Lahore, Pakistan</span>
              </div>
            </div>
          </div>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CRM Invoices Management</h1>
          <p className="text-sm text-gray-500">View, filter, and manage transaction invoices & payments.</p>
        </div>
        <Link
          href="/invoice/gr-invoice"
          className="bg-blue-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-blue-700 transition"
        >
          + Generate New Invoice
        </Link>
      </div>

      {/* FILTERS BAR */}
      <div className="bg-white p-4 rounded-2xl border shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          type="text"
          placeholder="Filter by Invoice ID..."
          value={invoiceIdFilter}
          onChange={(e) => { setInvoiceIdFilter(e.target.value); setPage(1); }}
          className="border rounded-xl px-3 py-2 text-black text-xs outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Filter by Property ID..."
          value={propertyIdFilter}
          onChange={(e) => { setPropertyIdFilter(e.target.value); setPage(1); }}
          className="border rounded-xl px-3 py-2 text-black text-xs outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="border rounded-xl px-3 py-2 text-xs text-black outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Paid">Paid</option>
        </select>
        <button
          onClick={() => { setInvoiceIdFilter(''); setPropertyIdFilter(''); setStatusFilter(''); setPage(1); }}
          className="bg-gray-100 text-gray-700 font-semibold rounded-xl text-xs py-2 hover:bg-gray-200"
        >
          Reset Filters
        </button>
      </div>

      {/* INVOICES TABLE */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        {loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">No invoices found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b text-gray-500 uppercase font-semibold">
                  <th className="p-3">Invoice ID</th>
                  <th className="p-3">Property Title / ID</th>
                  <th className="p-3">Buyer Name</th>
                  <th className="p-3">Salesperson</th>
                  <th className="p-3">Agent Commission</th>
                  <th className="p-3">Remaining Amount</th>
                  <th className="p-3">Advance Paid</th>
                  <th className="p-3">Total Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y text-gray-800">
                {invoices.map((inv) => {
                  const currency = inv.property?.country?.toLowerCase() === 'pakistan' ? 'PKR' : 'AED';
                  const adv = Number(inv.advanceAmount || inv.advance || inv.property?.advance || 0);
                  const agentComm = Number(inv.agentcommission ?? inv.agentCommissionAmount ?? 0) || 0;
                  const salesName = inv.salesPerson?.name || inv.salesPersonName || 'N/A';
                  const salesId = inv.salesPerson?.id || inv.agentid || 'N/A';

                  return (
                    <tr key={inv.id} className="hover:bg-gray-50 transition">
                      <td className="p-3 font-mono font-bold text-blue-600">{inv.id}</td>
                      <td className="p-3">
                        <strong className="block">{inv.property?.title || 'N/A'}</strong>
                        <span className="text-[10px] text-gray-400">ID: {inv.propertyid}</span>
                      </td>
                      <td className="p-3 font-medium">{inv.buyer?.fullname || 'N/A'}</td>
                      <td className="p-3">
                        <strong className="block">{salesName}</strong>
                        <span className="text-[10px] text-gray-400">ID: {salesId}</span>
                      </td>
                      <td className="p-3 font-semibold text-amber-700">
                        {agentComm.toLocaleString()} {currency}
                      </td>
                      <td className="p-3 font-bold text-green-700">
                        {Number(inv.totalammount).toLocaleString()} {currency}
                      </td>
                      <td className="p-3 font-semibold text-emerald-600">
                        {adv > 0 ? `${adv.toLocaleString()} ${currency}` : `0 ${currency}`}
                      </td>
                      <td className="p-3 font-bold text-green-700">
                        {((Number(inv.totalammount) || 0) + (Number(adv) || 0)).toLocaleString()} {currency}
                      </td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          inv.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1.5">
                        <button
                          onClick={() => { setSelectedInvoice(inv); setIsModalOpen(true); }}
                          className="bg-blue-50 text-blue-700 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg font-semibold"
                        >
                          View
                        </button>
                        <button
                          onClick={() => handlePrint(inv)}
                          className="bg-gray-100 text-gray-700 hover:bg-gray-200 px-2.5 py-1.5 rounded-lg font-semibold"
                        >
                          Print
                        </button>
                        {inv.status !== 'Paid' && (
                          <button
                            onClick={() => handleMarkAsPaid(inv.id)}
                            className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg font-semibold"
                          >
                            Mark Paid
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PAGINATION BUTTONS */}
      <div className="flex justify-center items-center gap-2 pt-2">
        <button
          onClick={() => setPage((p) => Math.max(p - 1, 1))}
          disabled={page === 1}
          className="px-3 py-1.5 border rounded-lg text-xs bg-white disabled:opacity-40 font-semibold"
        >
          Previous
        </button>
        <span className="text-xs font-bold px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg border border-blue-200">
          Page {page}
        </span>
        <button
          onClick={() => setPage((p) => p + 1)}
          disabled={invoices.length < 20}
          className="px-3 py-1.5 border rounded-lg text-xs bg-white disabled:opacity-40 font-semibold"
        >
          Next
        </button>
      </div>

      {/* COMPREHENSIVE VIEW DETAILS MODAL */}
      {isModalOpen && selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden p-6 space-y-6 max-h-[92vh] overflow-y-auto">

            {/* Modal Header */}
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <h3 className="font-bold text-gray-900 text-lg">Invoice Transaction Details</h3>
                <p className="text-xs text-gray-400">
                  Invoice ID: #{selectedInvoice.id} • Date: {new Date(selectedInvoice.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-700 font-bold text-2xl">×</button>
            </div>

            {/* Property Images (Click to Zoom) */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Property Cloudinary Images (Click to Zoom)</h4>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {(() => {
                  let imgs = [];
                  try { imgs = JSON.parse(selectedInvoice.property?.images || '[]'); } catch { imgs = []; }
                  return imgs.length > 0 ? imgs.map((img: string, i: number) => (
                    <img
                      key={i}
                      src={img}
                      alt="Property"
                      onClick={() => setPreviewImage(img)}
                      className="w-28 h-20 object-cover rounded-xl border shadow-sm shrink-0 cursor-pointer hover:scale-105 transition"
                    />
                  )) : <p className="text-xs text-gray-400">No images available</p>;
                })()}
              </div>
            </div>

            {/* Detailed Grid Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">

              {/* Complete Property Information */}
              <div className="bg-gray-50 p-4 rounded-2xl border space-y-2 md:col-span-2">
                <h4 className="text-xs font-bold text-indigo-700 uppercase tracking-wider border-b pb-1.5">Property Full Specifications</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs pt-1">
                  <div><span className="text-gray-400 block">Title</span><strong className="text-gray-900">{selectedInvoice.property?.title}</strong></div>
                  <div><span className="text-gray-400 block">Category / Type</span><strong className="text-gray-900">{selectedInvoice.property?.category} - {selectedInvoice.property?.type}</strong></div>
                  <div><span className="text-gray-400 block">Bedrooms</span><strong className="text-gray-900">{selectedInvoice.property?.bedrooms ?? 0} Beds</strong></div>
                  <div><span className="text-gray-400 block">Bathrooms</span><strong className="text-gray-900">{selectedInvoice.property?.bathrooms ?? 0} Baths</strong></div>
                  <div><span className="text-gray-400 block">Area Size</span><strong className="text-gray-900">{selectedInvoice.property?.area || 'N/A'}</strong></div>
                  <div><span className="text-gray-400 block">Location</span><strong className="text-gray-900">{selectedInvoice.property?.city}, {selectedInvoice.property?.country}</strong></div>
                  <div><span className="text-gray-400 block">Sale Price</span><strong className="text-green-700">{Number(selectedInvoice.property?.closedprice || 0).toLocaleString()}</strong></div>
                </div>
              </div>

              {/* Invoice Breakdown */}
              {(() => {
                const baseTotal = Number(selectedInvoice.totalammount) || 0;
                const advancePaid =
                  Number(
                    selectedInvoice.advanceAmount ??
                    selectedInvoice.advance ??
                    selectedInvoice.property?.advance
                  ) || 0;
                const grandTotal = baseTotal + advancePaid;
                const remainingBalance = Math.max(0, grandTotal - advancePaid);
                const agentComm =
                  Number(selectedInvoice.agentcommission ?? selectedInvoice.agentCommissionAmount ?? 0) || 0;

                return (
                  <div className="bg-gray-50 p-4 rounded-2xl border text-black space-y-1.5">
                    <h4 className="text-xs font-bold text-green-700 uppercase tracking-wider border-b pb-1.5">
                      Payment & Financial Breakdown
                    </h4>
                    <p className="flex justify-between">
                      <span>Company Commission:</span>
                      <strong>{(Number(selectedInvoice.companycommission) || 0).toLocaleString()}</strong>
                    </p>
                    <p className="flex justify-between">
                      <span>Salesperson Commission:</span>
                      <strong className="text-amber-700">{agentComm.toLocaleString()}</strong>
                    </p>
                    <p className="flex justify-between">
                      <span>Govt Tax / Charges:</span>
                      <strong>{(Number(selectedInvoice.govttax) || 0).toLocaleString()}</strong>
                    </p>
                    <p className="flex justify-between">
                      <span>Discount Applied:</span>
                      <strong className="text-red-600">
                        -{(Number(selectedInvoice.discount) || 0).toLocaleString()}
                      </strong>
                    </p>
                    <p className="flex justify-between border-t pt-1 font-bold text-black">
                      <span>Total Amount:</span>
                      <span className="text-green-700">{grandTotal.toLocaleString()}</span>
                    </p>
                    <p className="flex justify-between pt-1 font-bold text-emerald-700">
                      <span>Advance Paid:</span>
                      <span>{advancePaid.toLocaleString()}</span>
                    </p>
                    <p className="flex justify-between pt-1 font-bold text-blue-700">
                      <span>Remaining Balance:</span>
                      <span>{remainingBalance.toLocaleString()}</span>
                    </p>
                  </div>
                );
              })()}

              {/* Status & Creator Info */}
              <div className="bg-gray-50 p-4 rounded-2xl border text-black space-y-2">
                <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider border-b pb-1.5">Transaction Meta</h4>
                <p><strong>Status:</strong> <span className="text-emerald-600 font-bold">{selectedInvoice.status}</span></p>
                <p><strong>Invoice Created By:</strong> {selectedInvoice.createdby}</p>
                <p><strong>Invoice Closed By:</strong> {selectedInvoice.property?.closedby || 'N/A'}</p>
                <p><strong>Invoice Closed Date:</strong> {selectedInvoice.property?.closeddate || 'N/A'}</p>
                <p><strong>Salesperson Name:</strong> {selectedInvoice.salesPerson?.name || selectedInvoice.salesPersonName || 'N/A'}</p>
                <p><strong>Salesperson / Agent ID:</strong> {selectedInvoice.salesPerson?.id || selectedInvoice.agentid || 'N/A'}</p>
              </div>

              {/* Buyer Details */}
              <div className="bg-gray-50 p-4 rounded-2xl border text-black space-y-1">
                <h4 className="text-xs font-bold text-blue-600 uppercase tracking-wider border-b pb-1.5">Buyer Information</h4>
                <p><strong>Name:</strong> {selectedInvoice.buyer?.fullname || 'N/A'}</p>
                <p><strong>Phone:</strong> {selectedInvoice.buyer?.phone || 'N/A'}</p>
                <p><strong>Email:</strong> {selectedInvoice.buyer?.email || 'N/A'}</p>
                <p><strong>City:</strong> {selectedInvoice.buyer?.city}, {selectedInvoice.buyer?.country}</p>
              </div>

              {/* Seller Details */}
              <div className="bg-gray-50 text-black p-4 rounded-2xl border space-y-1">
                <h4 className="text-xs font-bold text-purple-600 uppercase tracking-wider border-b pb-1.5">Seller Information</h4>
                <p><strong>Name:</strong> {selectedInvoice.seller?.fullname || 'N/A'}</p>
                <p><strong>Phone:</strong> {selectedInvoice.seller?.phone || 'N/A'}</p>
                <p><strong>Email:</strong> {selectedInvoice.seller?.email || 'N/A'}</p>
                <p><strong>City:</strong> {selectedInvoice.seller?.city}, {selectedInvoice.seller?.country}</p>
              </div>

            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                onClick={() => handlePrint(selectedInvoice)}
                className="bg-blue-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-blue-700 transition"
              >
                Print Invoice
              </button>
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-100 text-gray-700 px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-gray-200 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- IMAGE ZOOM LIGHTBOX MODAL --- */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 right-0 text-white font-bold text-3xl hover:text-gray-300"
            >
              ×
            </button>
            <img
              src={previewImage}
              alt="Zoomed View"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}