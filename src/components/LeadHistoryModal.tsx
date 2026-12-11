'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, Clock, FileText, History, UserCheck, UserPlus, X } from 'lucide-react';
import { getLeadFullHistory } from '@/app/api/leadHistoryAction/leadHistoryAction';

interface LeadHistoryModalProps {
  leadId: string | null;
  onClose: () => void;
}

function formatDateTime(isoOrDate?: string | null) {
  if (!isoOrDate) return 'N/A';
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleString('en-PK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export default function LeadHistoryModal({ leadId, onClose }: LeadHistoryModalProps) {
  const [loading, setLoading] = useState(false);
  const [customer, setCustomer] = useState<any>(null);
  const [followups, setFollowups] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!leadId) return;

    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setCustomer(null);
    setFollowups([]);

    getLeadFullHistory(leadId)
      .then((res) => {
        if (!active) return;
        setCustomer(res.customer);
        setFollowups(res.followups || []);
      })
      .catch((err) => {
        console.error('Failed to load lead history:', err);
        if (active) setErrorMsg('Lead history load karne mein masla aaya.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [leadId]);

  if (!leadId) return null;

  return (
    <div
      style={{ zIndex: 99999 }}
      className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
    >
      <div className="bg-white text-black rounded-2xl shadow-xl border border-gray-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Lead History & Follow-up Timeline
              </h2>
              <p className="text-xs text-gray-500">
                {customer ? `${customer.fullname} • ${customer.phone}` : `Lead ID: #${leadId}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-black p-1.5 rounded-lg hover:bg-gray-100 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6 space-y-6 text-sm">
          {loading ? (
            <div className="py-12 text-center text-gray-500">Lead history load ho rahi hai...</div>
          ) : errorMsg ? (
            <div className="py-12 text-center text-red-600">{errorMsg}</div>
          ) : !customer ? (
            <div className="py-12 text-center text-red-600">Lead record nahi mila.</div>
          ) : (
            <>
              {/* 1. Creation & Latest Assignment Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 uppercase tracking-wider">
                    <UserPlus className="w-4 h-4" />
                    Created Lead Details
                  </div>
                  <p className="font-semibold text-black">{formatDateTime(customer.createdAt)}</p>
                  <p className="text-xs text-gray-700">
                    Added By: <strong className="text-black">{customer.createdByNameResolved}</strong>
                  </p>
                  <p className="text-xs text-gray-700">
                    Next Follow-up Date:{' '}
                    <strong className="text-black">{customer.nextFollowupDate || 'N/A'}</strong>
                  </p>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 uppercase tracking-wider">
                    <UserCheck className="w-4 h-4" />
                    Latest Assignment Details
                  </div>
                  <p className="font-semibold text-black">{formatDateTime(customer.assignedAt)}</p>
                  <p className="text-xs text-gray-700">
                    Assigned To:{' '}
                    <strong className="text-black">{customer.assignedToNameResolved}</strong>
                  </p>
                  <p className="text-xs text-gray-700">
                    Assigned By:{' '}
                    <strong className="text-black">{customer.assignedByNameResolved}</strong>
                  </p>
                </div>
              </div>

              {/* 2. Complete Lead Customer Table Data */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800 uppercase tracking-wider mb-3 pb-2 border-b border-gray-200">
                  <FileText className="w-4 h-4 text-blue-600" />
                  Complete Lead Record (leadcustomer)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-gray-500 block">Full Name</span>
                    <strong className="text-black">{customer.fullname || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Phone</span>
                    <strong className="text-black">{customer.phone || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Email</span>
                    <strong className="text-black">{customer.email || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Country / City</span>
                    <strong className="text-black">
                      {customer.city || 'N/A'}, {customer.country || 'N/A'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Project</span>
                    <strong className="text-black">{customer.project || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Status</span>
                    <strong className="text-black uppercase">{customer.status || 'new'}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Min Price</span>
                    <strong className="text-black">
                      {customer.priceMin != null ? Number(customer.priceMin).toLocaleString() : 'N/A'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Max Price</span>
                    <strong className="text-black">
                      {customer.priceMax != null ? Number(customer.priceMax).toLocaleString() : 'N/A'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Tags</span>
                    <strong className="text-black">{customer.tags || 'N/A'}</strong>
                  </div>
                  <div className="sm:col-span-2 md:col-span-3">
                    <span className="text-gray-500 block">Address</span>
                    <strong className="text-black">{customer.address || 'N/A'}</strong>
                  </div>

                  {/* Reference Info */}
                  <div className="sm:col-span-2 md:col-span-3 pt-2 mt-1 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <span className="text-gray-500 block">Ref Name</span>
                      <strong className="text-black">{customer.refname || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Ref Number</span>
                      <strong className="text-black">{customer.refnumber || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Ref Email</span>
                      <strong className="text-black">{customer.refemail || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Ref Address</span>
                      <strong className="text-black">{customer.refaddress || 'N/A'}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Follow-up History */}
              <div className="border border-gray-200 rounded-xl p-4 bg-white">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-200">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-purple-700 uppercase tracking-wider">
                    <Calendar className="w-4 h-4" />
                    Follow-up History ({followups.length})
                  </div>
                  <span className="text-[11px] text-gray-500">Latest follow-ups first</span>
                </div>

                {followups.length === 0 ? (
                  <p className="text-xs text-gray-500 py-4 text-center">
                    Is lead par abhi tak koi follow-up record nahi hua.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {followups.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-black">
                            Follow-up by:{' '}
                            <span className="text-blue-700 font-bold">{item.followupByName}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-medium">
                              {item.status}
                            </span>
                            <span className="inline-flex items-center gap-1 text-gray-600">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDateTime(item.createdAt)}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-black whitespace-pre-wrap">{item.remarks}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white text-xs font-medium rounded-lg transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}