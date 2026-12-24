'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2, Search, RefreshCw, FileText } from 'lucide-react';

interface InvoiceRecord {
  id: string;
  propertyid: string;
  agentid?: string | null;
  companycommission: number;
  govttax: string;
  discount: string;
  totalammount: string;
  createdby: string;
  createdAt: string;
  status: string;
  property?: {
    id?: string;
    title?: string;
    country?: string;
    city?: string;
    Purchaseorderid?: string | null;
    buyercustomerid?: string;
    advance?: string | number;
    closedby?: string;
    closedprice?: string | number;
    status?: string;
  } | null;
  buyer?: {
    fullname?: string;
  } | null;
}

export default function InvoicesListPage() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchId, setSearchId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        invoiceId: searchId.trim(),
        status: statusFilter,
        page: String(page),
      });

      const res = await fetch(`/api/property/invoice/list?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      setFeedback({
        type: 'error',
        message: 'Invoices load karne mein masla aaya.',
      });
    } finally {
      setLoading(false);
    }
  }, [searchId, statusFilter, page]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleDeleteInvoice = async (invoice: InvoiceRecord) => {
    const confirmed = window.confirm(
      `Invoice #${invoice.id} delete karein?\n\nIs se Purchase Order khatam ho jayega, property ki buyer/advance/closed fields empty ho jayengi, aur property status "Active" ho jayega.`
    );
    if (!confirmed) return;

    setDeletingId(invoice.id);
    setFeedback(null);

    try {
      const res = await fetch('/api/property/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: invoice.id,
          propertyId: invoice.propertyid,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({
          type: 'error',
          message: data.message || 'Invoice delete nahi ho saki.',
        });
        return;
      }

      setInvoices((prev) => prev.filter((item) => item.id !== invoice.id));
      setFeedback({
        type: 'success',
        message: `Invoice #${invoice.id} delete ho gayi aur property #${invoice.propertyid} reset hokar Active ho gayi.`,
      });
    } catch (error) {
      console.error('Error deleting invoice:', error);
      setFeedback({
        type: 'error',
        message: 'Server error: invoice delete nahi ho saki.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <FileText className="h-6 w-6 text-blue-600" />
            Invoices List
          </h1>
          <p className="text-sm text-gray-500">
            Invoice ID se search karein ya invoice delete karke linked property/PO reset karein.
          </p>
        </div>
        <Link
          href="/invoice/gr-invoice"
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700"
        >
          + Generate Invoice
        </Link>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border bg-white p-4 shadow-xs md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by Invoice ID..."
            value={searchId}
            onChange={(e) => {
              setSearchId(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Paid">Paid</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearchId('');
            setStatusFilter('');
            setPage(1);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border bg-white shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Loading invoices...
          </div>
        ) : invoices.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Koi invoice nahi mili.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-gray-50 text-[11px] font-semibold uppercase text-gray-500">
                  <th className="p-3">Invoice ID</th>
                  <th className="p-3">Property ID</th>
                  <th className="p-3">PO ID</th>
                  <th className="p-3">Buyer</th>
                  <th className="p-3">Total Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Created At</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y text-gray-800">
                {invoices.map((inv) => {
                  const currency =
                    inv.property?.country?.toLowerCase() === 'pakistan'
                      ? 'PKR'
                      : 'AED';
                  const isDeleting = deletingId === inv.id;

                  return (
                    <tr key={inv.id} className="transition hover:bg-gray-50">
                      <td className="p-3 font-mono font-bold text-blue-600">
                        {inv.id}
                      </td>
                      <td className="p-3">
                        <span className="block font-semibold text-gray-900">
                          {inv.propertyid}
                        </span>
                        {inv.property?.title && (
                          <span className="text-[11px] text-gray-500">
                            {inv.property.title}
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-gray-600">
                        {inv.property?.Purchaseorderid || '—'}
                      </td>
                      <td className="p-3">
                        {inv.buyer?.fullname || inv.property?.buyercustomerid || '—'}
                      </td>
                      <td className="p-3 font-bold text-emerald-700">
                        {Number(inv.totalammount || 0).toLocaleString()} {currency}
                      </td>
                      <td className="p-3">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                            inv.status === 'Paid'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-blue-200 bg-blue-50 text-blue-700'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="p-3 text-gray-500">
                        {inv.createdAt
                          ? new Date(inv.createdAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDeleteInvoice(inv)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {isDeleting ? 'Deleting...' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          disabled={page === 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
        >
          Previous
        </button>
        <span className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
          Page {page}
        </span>
        <button
          type="button"
          disabled={invoices.length < 20}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}