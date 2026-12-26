  'use client';

  import { useEffect, useMemo, useState, useTransition } from 'react';
  import { useRouter } from 'next/navigation';
  import { ChevronLeft, ChevronRight } from 'lucide-react';
  import { autoAssignLeadsRoundRobin } from '@/lib/lead-server-actions';

  type LeadItem = {
    id: string;
    fullname: string;
    phone: string;
    email?: string | null;
    city?: string | null;
    status: string;
    createdAt?: string | null;
  };

  type SalesUserItem = {
    id: string;
    name: string;
    email?: string | null;
    receiveLeads?: boolean | number | null;
  };

  const ITEMS_PER_PAGE = 20;

  export default function AutoAssignClient({
    unassignedLeads,
    salesUsers,
  }: {
    unassignedLeads: LeadItem[];
    salesUsers: SalesUserItem[];
  }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
    const [selectedSalesIds, setSelectedSalesIds] = useState<string[]>(() =>
      salesUsers
        .filter((s) => s.receiveLeads !== false && s.receiveLeads !== 0)
        .map((s) => s.id)
    );
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
      null
    );

    const filteredLeads = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return unassignedLeads;
      return unassignedLeads.filter(
        (l) =>
          l.fullname.toLowerCase().includes(q) ||
          l.phone.toLowerCase().includes(q) ||
          (l.city && l.city.toLowerCase().includes(q)) ||
          (l.email && l.email.toLowerCase().includes(q))
      );
    }, [unassignedLeads, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredLeads.length / ITEMS_PER_PAGE));

    useEffect(() => {
      setCurrentPage(1);
    }, [searchQuery]);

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
        const merged = new Set([...selectedLeadIds, ...paginatedLeads.map((l) => l.id)]);
        setSelectedLeadIds(Array.from(merged));
      }
    };

    const toggleSelectAllFiltered = () => {
      if (allFilteredSelected) {
        const filteredSet = new Set(filteredLeads.map((l) => l.id));
        setSelectedLeadIds((prev) => prev.filter((id) => !filteredSet.has(id)));
      } else {
        const merged = new Set([...selectedLeadIds, ...filteredLeads.map((l) => l.id)]);
        setSelectedLeadIds(Array.from(merged));
      }
    };

    const toggleLead = (id: string) => {
      setSelectedLeadIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    };

    const toggleSalesUser = (id: string) => {
      setSelectedSalesIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    };

    // Distribution preview: kis sales person ko kitni leads milengi
    const distributionPreview = useMemo(() => {
      const counts = new Map<string, number>();
      selectedSalesIds.forEach((id) => counts.set(id, 0));
      if (selectedSalesIds.length > 0) {
        selectedLeadIds.forEach((_, idx) => {
          const targetId = selectedSalesIds[idx % selectedSalesIds.length];
          counts.set(targetId, (counts.get(targetId) || 0) + 1);
        });
      }
      return counts;
    }, [selectedLeadIds, selectedSalesIds]);

    const handleAutoAssign = () => {
      setFeedback(null);

      startTransition(async () => {
        const res = await autoAssignLeadsRoundRobin(selectedLeadIds, selectedSalesIds);
        if (res?.error) {
          setFeedback({ type: 'error', text: res.error });
          return;
        }

        setFeedback({
          type: 'success',
          text: `${res.assignedCount} leads successfully assigned across ${res.salesCount} sales staff!`,
        });
        setSelectedLeadIds([]);
        router.refresh();
      });
    };

    const startItemNumber = filteredLeads.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const endItemNumber = Math.min(currentPage * ITEMS_PER_PAGE, filteredLeads.length);

    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              Unassigned Leads — Auto Distribution
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Select unassigned leads and sales team members to distribute leads one-by-one (round-robin).
            </p>
          </div>

          <button
            type="button"
            disabled={isPending || selectedLeadIds.length === 0 || selectedSalesIds.length === 0}
            onClick={handleAutoAssign}
            className="bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed shadow"
          >
            {isPending
              ? 'Assigning...'
              : `Auto Assign (${selectedLeadIds.length} Leads → ${selectedSalesIds.length} Sales)`}
          </button>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: Sales Staff Selection */}
          <div className="lg:col-span-4 bg-white p-5 rounded-lg border shadow space-y-4 h-fit">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-base font-semibold text-gray-800">
                1. Select Sales Staff ({selectedSalesIds.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSelectedSalesIds(
                    selectedSalesIds.length === salesUsers.length
                      ? []
                      : salesUsers.map((s) => s.id)
                  )
                }
                className="text-xs text-blue-600 hover:underline font-medium"
              >
                {selectedSalesIds.length === salesUsers.length ? 'Clear All' : 'Select All'}
              </button>
            </div>

            {salesUsers.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">
                No active sales users found.
              </p>
            ) : (
              <div className="space-y-2">
                {salesUsers.map((person) => {
                  const checked = selectedSalesIds.includes(person.id);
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
                          onChange={() => toggleSalesUser(person.id)}
                          className="h-4 w-4 rounded text-blue-600"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{person.name}</p>
                          <p className="text-[11px] text-gray-500">{person.email || 'Sales'}</p>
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

          {/* RIGHT: Unassigned Leads Table */}
          <div className="lg:col-span-8 bg-white p-5 rounded-lg border shadow space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-gray-800">
                  2. Unassigned Leads ({filteredLeads.length})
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
                No unassigned leads available.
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
                        <th className="p-3">Name</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">City</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Will Assign To</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {paginatedLeads.map((lead) => {
                        const selectedIdx = selectedLeadIds.indexOf(lead.id);
                        const isChecked = selectedIdx !== -1;
                        const assignedSalesId =
                          isChecked && selectedSalesIds.length > 0
                            ? selectedSalesIds[selectedIdx % selectedSalesIds.length]
                            : null;
                        const assignedSalesName = assignedSalesId
                          ? salesUsers.find((s) => s.id === assignedSalesId)?.name
                          : null;

                        return (
                          <tr
                            key={lead.id}
                            onClick={() => toggleLead(lead.id)}
                            className={`cursor-pointer hover:bg-gray-50 ${
                              isChecked ? 'bg-blue-50/50' : ''
                            }`}
                          >
                            <td className="p-3" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleLead(lead.id)}
                                className="h-4 w-4 rounded text-blue-600"
                              />
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              {(() => {
                                if (!lead.createdAt) {
                                  return <span className="text-xs text-gray-400">N/A</span>;
                                }

                                const raw = String(lead.createdAt).trim();
                                const normalized =
                                  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw) &&
                                  !raw.endsWith('Z')
                                    ? `${raw.replace(' ', 'T')}Z`
                                    : raw;

                                const dateObj = new Date(normalized);
                                if (Number.isNaN(dateObj.getTime())) {
                                  return <span className="text-xs">{raw}</span>;
                                }

                                const day = String(dateObj.getDate()).padStart(2, '0');
                                const month = dateObj.toLocaleString('en-US', { month: 'short' });
                                const year = dateObj.getFullYear();

                                return (
                                  <div className="leading-tight">
                                    <div className="text-[11px] font-medium text-gray-800">
                                      {`${day} ${month} ${year}`}
                                    </div>
                                    <div className="text-[10px] text-gray-400">
                                      {dateObj.toLocaleTimeString('en-US', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        hour12: true,
                                      })}
                                    </div>
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="p-3 font-medium text-gray-900">{lead.fullname}</td>
                            <td className="p-3 text-gray-600">{lead.phone}</td>
                            <td className="p-3 text-gray-600">{lead.city || '-'}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-700 font-medium">
                                {lead.status}
                              </span>
                            </td>
                            <td className="p-3 text-xs">
                              {assignedSalesName ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                  → {assignedSalesName}
                                </span>
                              ) : (
                                <span className="text-gray-400">Not selected</span>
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