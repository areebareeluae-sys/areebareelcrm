'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  reassignLeadsRoundRobin,
  unassignSelectedLeads,
} from '@/lib/lead-server-actions';

type AssignedLeadItem = {
  id: string;
  fullname: string;
  phone: string;
  email?: string | null;
  city?: string | null;
  status: string;
  assignedTo: string;
  assignedToName: string;
  assignedAt?: string | null;
  createdAt?: string | null;
};

type SalesUserItem = {
  id: string;
  name: string;
  email?: string | null;
  receiveLeads?: boolean | number | null;
};

const ITEMS_PER_PAGE = 20;

function parseDateSafe(val?: string | null): Date | null {
  if (!val) return null;
  const raw = String(val).trim();
  if (!raw) return null;

  const normalized =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw) && !raw.endsWith('Z')
      ? `${raw.replace(' ', 'T')}Z`
      : raw;

  const parsed = new Date(normalized);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  const dateOnlyMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const fallback = new Date(`${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}T00:00:00Z`);
    if (!Number.isNaN(fallback.getTime())) return fallback;
  }

  return null;
}

// PKT (+05:00) YYYY-MM-DD extractor for accurate date comparison
function toPktDateStr(val?: string | null): string | null {
  const parsed = parseDateSafe(val);
  if (!parsed) {
    if (!val) return null;
    const match = String(val).trim().match(/^\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : null;
  }
  const shifted = new Date(parsed.getTime() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

function DateTimeCell({ value }: { value?: string | null }) {
  const dateObj = parseDateSafe(value);
  if (!dateObj) {
    return <span className="text-xs text-gray-400">{value ? String(value) : '-'}</span>;
  }

  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = dateObj.toLocaleString('en-US', { month: 'short' });
  const year = dateObj.getFullYear();

  return (
    <div className="leading-tight whitespace-nowrap">
      <div className="text-[11px] font-medium text-gray-800">{`${day} ${month} ${year}`}</div>
      <div className="text-[10px] text-gray-400">
        {dateObj.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })}
      </div>
    </div>
  );
}

export default function ReassignClient({
  assignedLeads,
  salesUsers,
}: {
  assignedLeads: AssignedLeadItem[];
  salesUsers: SalesUserItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Selections
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [targetSalesIds, setTargetSalesIds] = useState<string[]>([]);

  // Filters & Pagination
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('ALL');
  const [dateField, setDateField] = useState<'assignedAt' | 'createdAt'>('assignedAt');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const salesNameMap = useMemo(() => {
    const map = new Map<string, string>();
    salesUsers.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [salesUsers]);

  // Combined Filter: User + Date Range + Search
  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return assignedLeads.filter((lead) => {
      // 1. User filter
      if (
        selectedUserFilter !== 'ALL' &&
        lead.assignedTo !== selectedUserFilter
      ) {
        return false;
      }

      // 2. Date range filter
      if (fromDate || toDate) {
        const rawDate =
          dateField === 'assignedAt'
            ? lead.assignedAt || lead.createdAt
            : lead.createdAt;
        const leadDateStr = toPktDateStr(rawDate);
        if (!leadDateStr) return false;
        if (fromDate && leadDateStr < fromDate) return false;
        if (toDate && leadDateStr > toDate) return false;
      }

      // 3. Search filter
      if (q) {
        const match =
          lead.fullname.toLowerCase().includes(q) ||
          lead.phone.toLowerCase().includes(q) ||
          (lead.city && lead.city.toLowerCase().includes(q));
        if (!match) return false;
      }

      return true;
    });
  }, [
    assignedLeads,
    selectedUserFilter,
    dateField,
    fromDate,
    toDate,
    searchQuery,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedUserFilter, dateField, fromDate, toDate, searchQuery]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedLeads = useMemo(() => {
    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredLeads.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredLeads, currentPage]);

  const allFilteredSelected =
    filteredLeads.length > 0 &&
    filteredLeads.every((l) => selectedLeadIds.includes(l.id));

  const allPageSelected =
    paginatedLeads.length > 0 &&
    paginatedLeads.every((l) => selectedLeadIds.includes(l.id));

  const toggleSelectPageLeads = () => {
    if (allPageSelected) {
      const pageSet = new Set(paginatedLeads.map((l) => l.id));
      setSelectedLeadIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedLeadIds,
        ...paginatedLeads.map((l) => l.id),
      ]);
      setSelectedLeadIds(Array.from(merged));
    }
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredLeads.map((l) => l.id));
      setSelectedLeadIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedLeadIds,
        ...filteredLeads.map((l) => l.id),
      ]);
      setSelectedLeadIds(Array.from(merged));
    }
  };

  const toggleLead = (id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleTargetSalesUser = (id: string) => {
    setTargetSalesIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const distributionPreview = useMemo(() => {
    const counts = new Map<string, number>();
    targetSalesIds.forEach((id) => counts.set(id, 0));
    if (targetSalesIds.length > 0) {
      selectedLeadIds.forEach((_, idx) => {
        const targetId = targetSalesIds[idx % targetSalesIds.length];
        counts.set(targetId, (counts.get(targetId) || 0) + 1);
      });
    }
    return counts;
  }, [selectedLeadIds, targetSalesIds]);

  const handleReassign = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await reassignLeadsRoundRobin(
        selectedLeadIds,
        targetSalesIds
      );
      if (res?.error) {
        setFeedback({ type: 'error', text: res.error });
        return;
      }

      setFeedback({
        type: 'success',
        text: `${res.reassignedCount} leads successfully reassigned across ${res.salesCount} sales staff!`,
      });
      setSelectedLeadIds([]);
      router.refresh();
    });
  };

  const handleUnassign = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await unassignSelectedLeads(selectedLeadIds);
      if (res?.error) {
        setFeedback({ type: 'error', text: res.error });
        return;
      }

      setFeedback({
        type: 'success',
        text: `${res.unassignedCount} leads successfully unassigned!`,
      });
      setSelectedLeadIds([]);
      router.refresh();
    });
  };

  const clearFilters = () => {
    setSelectedUserFilter('ALL');
    setFromDate('');
    setToDate('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const startItemNumber =
    filteredLeads.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endItemNumber = Math.min(currentPage * ITEMS_PER_PAGE, filteredLeads.length);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Assigned Leads — Reassign & Unassign
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Filter assigned leads by user or date range, transfer them to other sales staff, or unassign them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isPending || selectedLeadIds.length === 0}
            onClick={handleUnassign}
            className="bg-amber-600 text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-amber-700 disabled:bg-gray-300 disabled:cursor-not-allowed shadow"
          >
            {isPending
              ? 'Processing...'
              : `Unassign (${selectedLeadIds.length})`}
          </button>

          <button
            type="button"
            disabled={
              isPending ||
              selectedLeadIds.length === 0 ||
              targetSalesIds.length === 0
            }
            onClick={handleReassign}
            className="bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed shadow"
          >
            {isPending
              ? 'Reassigning...'
              : `Reassign (${selectedLeadIds.length} Leads → ${targetSalesIds.length} Sales)`}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Top Filter Bar */}
      <div className="bg-white p-4 rounded-lg border shadow grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Filter by Assigned User
          </label>
          <select
            value={selectedUserFilter}
            onChange={(e) => {
              setSelectedUserFilter(e.target.value);
              setSelectedLeadIds([]);
            }}
            className="w-full border rounded-md px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Sales Users ({assignedLeads.length})</option>
            {salesUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Date Type
          </label>
          <select
            value={dateField}
            onChange={(e) =>
              setDateField(e.target.value as 'assignedAt' | 'createdAt')
            }
            className="w-full border rounded-md px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="assignedAt">Assigned Date</option>
            <option value="createdAt">Created Date</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full border rounded-md px-3 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full border rounded-md px-3 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <button
            type="button"
            onClick={clearFilters}
            className="w-full border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 font-medium text-sm py-2 px-3 rounded-md transition"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: Target Sales Staff Selection */}
        <div className="lg:col-span-4 bg-white p-5 rounded-lg border shadow space-y-4 h-fit">
          <div className="flex items-center justify-between border-b pb-2">
            <h2 className="text-base font-semibold text-gray-800">
              1. Reassign To ({targetSalesIds.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                setTargetSalesIds(
                  targetSalesIds.length === salesUsers.length
                    ? []
                    : salesUsers.map((s) => s.id)
                )
              }
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              {targetSalesIds.length === salesUsers.length
                ? 'Clear All'
                : 'Select All'}
            </button>
          </div>

          {salesUsers.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">
              No active sales users found.
            </p>
          ) : (
            <div className="space-y-2">
              {salesUsers.map((person) => {
                const checked = targetSalesIds.includes(person.id);
                const previewCount = distributionPreview.get(person.id) || 0;

                return (
                  <label
                    key={person.id}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition ${
                      checked
                        ? 'border-blue-500 bg-blue-50/60'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTargetSalesUser(person.id)}
                        className="h-4 w-4 rounded text-blue-600"
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {person.name}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {person.email || 'Sales'}
                        </p>
                      </div>
                    </div>

                    {checked && selectedLeadIds.length > 0 && (
                      <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        +{previewCount}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Assigned Leads Table */}
        <div className="lg:col-span-8 bg-white p-5 rounded-lg border shadow space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-gray-800">
                2. Assigned Leads ({filteredLeads.length})
              </h2>
              {filteredLeads.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="text-xs text-blue-600 hover:underline font-medium"
                >
                  {allFilteredSelected
                    ? `Unselect All (${filteredLeads.length})`
                    : `Select All (${filteredLeads.length})`}
                </button>
              )}
            </div>

            <input
              type="text"
              placeholder="Search name, phone, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="border rounded-md px-3 py-1.5 text-sm text-black w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {filteredLeads.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-sm">
              No assigned leads match the selected filters.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-black border-collapse">
                  <thead>
                    <tr className="bg-gray-100 border-b text-xs uppercase text-gray-600">
                      <th className="p-3 w-10">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectPageLeads}
                          aria-label="Select all leads on current page"
                          className="h-4 w-4 rounded text-blue-600"
                        />
                      </th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Phone</th>
                      <th className="p-3">Assigned Date</th>
                      <th className="p-3">Current Owner</th>
                      <th className="p-3">Action Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {paginatedLeads.map((lead) => {
                      const selectedIdx = selectedLeadIds.indexOf(lead.id);
                      const isChecked = selectedIdx !== -1;
                      const newSalesId =
                        isChecked && targetSalesIds.length > 0
                          ? targetSalesIds[selectedIdx % targetSalesIds.length]
                          : null;
                      const newSalesName = newSalesId
                        ? salesNameMap.get(newSalesId)
                        : null;

                      return (
                        <tr
                          key={lead.id}
                          onClick={() => toggleLead(lead.id)}
                          className={`cursor-pointer hover:bg-gray-50 ${
                            isChecked ? 'bg-blue-50/50' : ''
                          }`}
                        >
                          <td
                            className="p-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleLead(lead.id)}
                              className="h-4 w-4 rounded text-blue-600"
                            />
                          </td>
                          <td className="p-3">
                            <DateTimeCell value={lead.createdAt} />
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-gray-900">
                              {lead.fullname}
                            </div>
                            <div className="text-xs text-gray-500">
                              {lead.city || '-'} • {lead.status}
                            </div>
                          </td>
                          <td className="p-3 text-gray-600">{lead.phone}</td>
                          <td className="p-3">
                            <DateTimeCell value={lead.assignedAt || lead.createdAt} />
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-800 font-medium">
                              {lead.assignedToName}
                            </span>
                          </td>
                          <td className="p-3 text-xs">
                            {isChecked ? (
                              newSalesName ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                  → {newSalesName}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                                  Selected (Unassign / Pick Sales)
                                </span>
                              )
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer (20 per page) */}
              <div className="flex flex-col sm:flex-row items-center justify-between pt-3 border-t gap-3 text-xs text-gray-600">
                <div>
                  Showing <span className="font-semibold text-gray-900">{startItemNumber}</span> to{' '}
                  <span className="font-semibold text-gray-900">{endItemNumber}</span> of{' '}
                  <span className="font-semibold text-gray-900">{filteredLeads.length}</span> leads
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border bg-white text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>

                  <span className="px-2 font-semibold text-gray-800">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border bg-white text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}