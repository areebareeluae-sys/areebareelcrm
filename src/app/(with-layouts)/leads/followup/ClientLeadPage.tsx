'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { History } from 'lucide-react';
import AssignSalesDropdown from './AssignSalesDropdown';
import LeadHistoryModal from '@/components/LeadHistoryModal';
import ConvertLeadButton from '@/components/ConvertLeadButton';

const LEAD_STATUS_OPTIONS = [
  'Contacted',
  'Qualified',
  'Visit Booked',
  'Won',
  'Lost',
];

type SalesUser = {
  id: string;
  name: string;
  email?: string | null;
};

function extractDateStr(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.toLowerCase() === 'closed / won') return null;
    const match = trimmed.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const shifted = new Date(parsed.getTime() + 5 * 60 * 60 * 1000);
      return shifted.toISOString().split('T')[0];
    }
    return null;
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const shifted = new Date(val.getTime() + 5 * 60 * 60 * 1000);
    return shifted.toISOString().split('T')[0];
  }
  return null;
}

const formatWithCommas = (val: string | number | null | undefined) => {
  if (val === null || val === undefined || val === '') return '';
  const digits = String(val).replace(/[^\d]/g, '');
  if (!digits) return '';
  const capped = Math.min(Number(digits), 1000000000);
  return capped.toLocaleString('en-US');
};

export default function ClientLeadPage({
  allCustomers,
  dueLeads,
  selectedCustomerId,
  selectedCustomer,
  history,
  saveLeadAction,
  isAdmin = false,
  salesUsers = [],
  currentUserId,
}: {
  allCustomers: any[];
  dueLeads: any[];
  selectedCustomerId: string;
  selectedCustomer: any;
  history: any[];
  searchQuery?: string;
  saveLeadAction: (formData: FormData) => Promise<void>;
  isAdmin?: boolean;
  salesUsers?: SalesUser[];
  currentUserId?: string;
}) {
  const router = useRouter();
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [viewingRemark, setViewingRemark] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [activeCustomerId, setActiveCustomerId] = useState<string>(
    selectedCustomerId || ''
  );
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [nextFollowupDate, setNextFollowupDate] = useState<string>('');
  const isClosedStatus = selectedStatus === 'Won' || selectedStatus === 'Lost';

  useEffect(() => {
    setActiveCustomerId(selectedCustomerId || '');
  }, [selectedCustomerId]);

  useEffect(() => {
    setSelectedStatus('');
    setNextFollowupDate('');
  }, [activeCustomerId]);

  // Search & Filter States
  const [liveSearchTxt, setLiveSearchTxt] = useState('');
  const [userFilter, setUserFilter] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  // Pagination States
  const [customerPage, setCustomerPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [duePage, setDuePage] = useState(1);
  const itemsPerPage = 10;

  const todayDateStr = useMemo(() => {
    const shifted = new Date(Date.now() + 5 * 60 * 60 * 1000);
    return shifted.toISOString().split('T')[0];
  }, []);

  const customerByIdMap = useMemo(() => {
    const map = new Map<string, any>();
    allCustomers.forEach((c) => map.set(c.id, c));
    return map;
  }, [allCustomers]);

  const activeCustomer = useMemo(() => {
    if (selectedCustomer?.id === activeCustomerId) return selectedCustomer;
    return customerByIdMap.get(activeCustomerId) ?? null;
  }, [activeCustomerId, selectedCustomer, customerByIdMap]);

  const handleSelectCustomer = (customerId: string) => {
    setActiveCustomerId(customerId);
    setIsCustomerModalOpen(false);
    startTransition(() => {
      router.replace(`/leads/followup?customerId=${customerId}`, {
        scroll: false,
      });
    });
  };

  const matchesUserFilter = (assignedTo?: string | null) => {
    if (!isAdmin || userFilter === 'ALL') return true;
    if (userFilter === 'UNASSIGNED') return !assignedTo;
    return assignedTo === userFilter;
  };

  const matchesDateRange = (dateStr: string | null) => {
    if (!fromDate && !toDate) return true;
    if (!dateStr) return false;
    if (fromDate && dateStr < fromDate) return false;
    if (toDate && dateStr > toDate) return false;
    return true;
  };

  const filteredCustomers = useMemo(() => {
    const q = liveSearchTxt.trim().toLowerCase();
    return allCustomers.filter((c) => {
      const matchesSearch =
        !q ||
        c.fullname?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.id?.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (!matchesUserFilter(c.assignedTo)) return false;

      const leadDate = extractDateStr(c.createdAt || c.assignedAt);
      if (!matchesDateRange(leadDate)) return false;

      return true;
    });
  }, [allCustomers, liveSearchTxt, isAdmin, userFilter, fromDate, toDate]);

  const filteredDueLeads = useMemo(() => {
    return dueLeads.filter((item) => {
      const parentCust = customerByIdMap.get(item.customerId);
      const assignedTo = item.assignedTo ?? parentCust?.assignedTo;
      if (!matchesUserFilter(assignedTo)) return false;

      const itemDate =
        extractDateStr(item.nextFollowupDate) ||
        extractDateStr(parentCust?.createdAt);
      if (!matchesDateRange(itemDate)) return false;

      return true;
    });
  }, [dueLeads, customerByIdMap, isAdmin, userFilter, fromDate, toDate]);

  const paginatedCustomers = useMemo(
    () =>
      filteredCustomers.slice(
        (customerPage - 1) * itemsPerPage,
        customerPage * itemsPerPage
      ),
    [filteredCustomers, customerPage, itemsPerPage]
  );
  const totalCustomerPages = Math.ceil(filteredCustomers.length / itemsPerPage);

  const paginatedHistory = useMemo(
    () =>
      history.slice(
        (historyPage - 1) * itemsPerPage,
        historyPage * itemsPerPage
      ),
    [history, historyPage, itemsPerPage]
  );
  const totalHistoryPages = Math.ceil(history.length / itemsPerPage);

  const paginatedDueLeads = useMemo(
    () =>
      filteredDueLeads.slice(
        (duePage - 1) * itemsPerPage,
        duePage * itemsPerPage
      ),
    [filteredDueLeads, duePage, itemsPerPage]
  );
  const totalDuePages = Math.ceil(filteredDueLeads.length / itemsPerPage);

  const handleResetFilter = () => {
    setLiveSearchTxt('');
    setUserFilter('ALL');
    setFromDate('');
    setToDate('');
    setCustomerPage(1);
    setDuePage(1);
  };

  const [propertyValueDisplay, setPropertyValueDisplay] = useState<string>(
    formatWithCommas(activeCustomer?.priceMin ?? activeCustomer?.priceMax)
  );

  useEffect(() => {
    setPropertyValueDisplay(
      formatWithCommas(activeCustomer?.priceMin ?? activeCustomer?.priceMax)
    );
  }, [activeCustomer]);

  const handleSubmitForm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const submittedStatus = String(formData.get('status') || '');

    if (submittedStatus === 'Won' || submittedStatus === 'Lost') {
      formData.set('nextFollowupDate', 'Closed / Won');
    }

    startTransition(async () => {
      await saveLeadAction(formData);
      form.reset();
      setSelectedStatus('');
      setNextFollowupDate('');
      setPropertyValueDisplay('');
      router.refresh();
    });
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Won':
        return 'bg-green-100 text-green-800';
      case 'Lost':
        return 'bg-red-100 text-red-800';
      case 'Visit Booked':
        return 'bg-purple-100 text-purple-800';
      case 'Qualified':
        return 'bg-blue-100 text-blue-800';
      case 'Contacted':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const [historyLeadId, setHistoryLeadId] = useState<string | null>(null);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-800">
          Lead Management & Follow-ups
        </h1>
      </div>

      {/* USER & DATE RANGE FILTER BAR */}
      <div className="bg-white p-4 rounded-lg border shadow grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        {isAdmin && (
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Assigned User
            </label>
            <select
              value={userFilter}
              onChange={(e) => {
                setUserFilter(e.target.value);
                setCustomerPage(1);
                setDuePage(1);
              }}
              className="w-full border rounded p-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Users</option>
              <option value="UNASSIGNED">Unassigned</option>
              {salesUsers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setCustomerPage(1);
              setDuePage(1);
            }}
            className="w-full border rounded p-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setCustomerPage(1);
              setDuePage(1);
            }}
            className="w-full border rounded p-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className={isAdmin ? '' : 'lg:col-span-2 flex justify-end'}>
          <button
            type="button"
            onClick={handleResetFilter}
            className="w-full lg:w-auto bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 px-4 py-2 rounded text-sm font-medium transition"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {!isAdmin && allCustomers.length === 0 ? (
        <div className="bg-white p-10 rounded-lg border shadow text-center space-y-2">
          <p className="text-base font-semibold text-gray-700">
            No leads assigned yet
          </p>
          <p className="text-xs text-gray-500">
            Once an admin assigns leads to your account, they will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT SECTION */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white p-6 shadow rounded-lg border space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-700">
                  Customer Details
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setLiveSearchTxt('');
                    setCustomerPage(1);
                    setIsCustomerModalOpen(true);
                  }}
                  className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-blue-700 shadow"
                >
                  🔍 Select / Search Customer ({filteredCustomers.length})
                </button>
              </div>

              {activeCustomer ? (
                <div className="p-4 bg-gray-50 rounded border text-sm space-y-3">
                  <div className="flex justify-between items-start gap-3">
                    <div className="space-y-1 text-black">
                      <p>
                        <strong>Name:</strong>{' '}
                        <span className="font-semibold">
                          {activeCustomer.fullname}
                        </span>
                      </p>
                      <p>
                        <strong>Phone:</strong>{' '}
                        <a
                          href={`tel:${activeCustomer.phone}`}
                          className="text-blue-600 underline"
                        >
                          {activeCustomer.phone}
                        </a>
                      </p>
                      <p>
                        <strong>Email:</strong> {activeCustomer.email || 'N/A'}
                      </p>
                      <p>
                        <strong>City/Country:</strong> {activeCustomer.city},{' '}
                        {activeCustomer.country}
                      </p>
                      <p>
                        <strong>Current Status:</strong>{' '}
                        <span
                          className={`px-2 py-0.5 text-xs font-semibold rounded ${getStatusBadgeClass(
                            activeCustomer.status
                          )}`}
                        >
                          {activeCustomer.status}
                        </span>
                      </p>
                      <p>
                        <strong>Project:</strong>{' '}
                        {activeCustomer.project || 'N/A'}
                      </p>
                      <p>
                        <strong>Property Value:</strong>{' '}
                        {activeCustomer.priceMin != null ||
                        activeCustomer.priceMax != null ? (
                          <span className="text-red-600 font-semibold">
                            RS{' '}
                            {activeCustomer.priceMin != null
                              ? Number(activeCustomer.priceMin).toLocaleString()
                              : 'N/A'}
                          </span>
                        ) : (
                          'N/A'
                        )}
                      </p>
                      {isAdmin && (
                        <p>
                          <strong>Assigned To:</strong>{' '}
                          <span className="font-medium text-indigo-700">
                            {activeCustomer.assignedToName || 'Unassigned'}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryLeadId(String(activeCustomer.id));
                        }}
                        className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition"
                      >
                        <History className="w-3 h-3" /> History
                      </button>

                     <ConvertLeadButton
  key={`${activeCustomer.id}-${activeCustomer.convertedCustomerId || "new"}`}
  leadId={String(activeCustomer.id)}
  currentStatus={activeCustomer.status}
  existingCustomerId={activeCustomer.convertedCustomerId || null}
  createdBy={currentUserId}
  onConverted={() => router.refresh()}
/>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="pt-3 border-t border-gray-200">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Assign to Sales Person
                      </label>
                      <AssignSalesDropdown
                        key={`${activeCustomer.id}-${activeCustomer.assignedTo || 'none'}`}
                        leadId={activeCustomer.id}
                        currentAssignedTo={activeCustomer.assignedTo}
                        assignedBy={activeCustomer.assignedBy}
                        assignedAt={activeCustomer.assignedAt}
                        salesUsers={salesUsers}
                        onAssigned={() => router.refresh()}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 bg-gray-50 border border-dashed rounded text-center text-gray-500 text-sm">
                  {allCustomers.length === 0
                    ? 'No leads assigned yet'
                    : 'No customer selected. Click "Select / Search Customer" to choose a customer and view their details.'}
                </div>
              )}
            </div>

            {/* Lead Entry Form */}
            <div className="bg-white p-6 shadow rounded-lg border">
              <h2 className="text-lg font-semibold mb-3 text-gray-700">
                Add New Lead / Follow-up
              </h2>
              <form
                key={activeCustomerId}
                onSubmit={handleSubmitForm}
                className="space-y-4"
              >
                <input
                  type="hidden"
                  name="customerId"
                  value={activeCustomerId}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Lead Status
                    </label>
                    <select
                      name="status"
                      required
                      value={selectedStatus}
                      onChange={(e) => {
                        const nextStatus = e.target.value;
                        setSelectedStatus(nextStatus);
                        if (nextStatus === 'Won' || nextStatus === 'Lost') {
                          setNextFollowupDate('Closed / Won');
                        } else if (nextFollowupDate === 'Closed / Won') {
                          setNextFollowupDate('');
                        }
                      }}
                      className="w-full border rounded p-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="" disabled>
                        Select Status...
                      </option>
                      {LEAD_STATUS_OPTIONS.map((statusOption) => (
                        <option key={statusOption} value={statusOption}>
                          {statusOption}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Next Follow-up Date
                    </label>
                    <input
                      type={isClosedStatus ? 'text' : 'date'}
                      name="nextFollowupDate"
                      min={isClosedStatus ? undefined : todayDateStr}
                      max={isClosedStatus ? undefined : '9999-12-31'}
                      required={!isClosedStatus}
                      readOnly={isClosedStatus}
                      value={nextFollowupDate}
                      onChange={(e) => {
                        if (isClosedStatus) return;

                        const val = e.target.value;
                        if (!val) {
                          setNextFollowupDate('');
                          return;
                        }

                        const parts = val.split('-');
                        if (parts[0] && parts[0].length > 4) {
                          return;
                        }

                        if (/^\d{4}-\d{2}-\d{2}$/.test(val) && val < todayDateStr) {
                          setNextFollowupDate(todayDateStr);
                          return;
                        }

                        setNextFollowupDate(val);
                      }}
                      className={`w-full border rounded p-2 text-sm text-black ${
                        isClosedStatus
                          ? 'bg-gray-100 text-gray-600 cursor-not-allowed font-semibold'
                          : ''
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Project
                    </label>
                    <select
                      name="project"
                      defaultValue={activeCustomer?.project || ''}
                      className="w-full border rounded p-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Keep Existing / Select...</option>
                      <option value="Sentosa business hub">
                        Sentosa business hub
                      </option>
                      <option value="Naseeb homes">Naseeb homes</option>
                      <option value="Other (DHA)">Other (DHA)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Property Value (Max: 1,000,000,000)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={propertyValueDisplay}
                      onChange={(e) =>
                        setPropertyValueDisplay(formatWithCommas(e.target.value))
                      }
                      placeholder="e.g. 15,000,000"
                      className="w-full border rounded p-2 text-sm text-black"
                    />
                    <input
                      type="hidden"
                      name="priceMin"
                      value={propertyValueDisplay.replace(/,/g, '')}
                    />
                    <input
                      type="hidden"
                      name="priceMax"
                      value={propertyValueDisplay.replace(/,/g, '')}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium text-gray-600">
                      Remarks / Call Notes
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const SpeechRecognitionCtor =
                          (window as any).SpeechRecognition ||
                          (window as any).webkitSpeechRecognition;
                        if (!SpeechRecognitionCtor) {
                          alert('Browser speech recognition support nahi karta.');
                          return;
                        }

                        const textarea = document.getElementById(
                          'remarks-textarea'
                        ) as HTMLTextAreaElement | null;
                        const btn = document.getElementById('remarks-mic-btn');
                        if (!textarea) return;

                        if ((window as any).__remarksRecognition) {
                          (window as any).__remarksRecognition.stop();
                          (window as any).__remarksRecognition = null;
                          if (btn)
                            btn.classList.remove(
                              'bg-red-100',
                              'text-red-600',
                              'animate-pulse'
                            );
                          return;
                        }

                        const recognition = new SpeechRecognitionCtor();
                        recognition.lang = 'en-US';
                        recognition.interimResults = false;
                        recognition.continuous = false;

                        (window as any).__remarksRecognition = recognition;
                        if (btn)
                          btn.classList.add(
                            'bg-red-100',
                            'text-red-600',
                            'animate-pulse'
                          );

                        recognition.onresult = (event: any) => {
                          const spokenText =
                            event.results?.[0]?.[0]?.transcript?.trim();
                          if (!spokenText) return;

                          const current = textarea.value || '';
                          const nextValue = current.trim()
                            ? `${current.trim()} ${spokenText}`
                            : spokenText;

                          const nativeSetter = Object.getOwnPropertyDescriptor(
                            window.HTMLTextAreaElement.prototype,
                            'value'
                          )?.set;
                          nativeSetter?.call(textarea, nextValue);
                          textarea.dispatchEvent(
                            new Event('input', { bubbles: true })
                          );
                          textarea.dispatchEvent(
                            new Event('change', { bubbles: true })
                          );
                        };

                        recognition.onerror = () => {
                          if (btn)
                            btn.classList.remove(
                              'bg-red-100',
                              'text-red-600',
                              'animate-pulse'
                            );
                          (window as any).__remarksRecognition = null;
                        };

                        recognition.onend = () => {
                          if (btn)
                            btn.classList.remove(
                              'bg-red-100',
                              'text-red-600',
                              'animate-pulse'
                            );
                          (window as any).__remarksRecognition = null;
                        };

                        recognition.start();
                      }}
                      id="remarks-mic-btn"
                      title="Click to speak remarks"
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded border bg-gray-50 hover:bg-gray-100 text-gray-700 transition"
                    >
                      🎤 Speak
                    </button>
                  </div>

                  <div className="relative">
                    <textarea
                      id="remarks-textarea"
                      name="remarks"
                      rows={3}
                      required
                      placeholder="Enter remarks or call notes..."
                      className="w-full border rounded p-2 pr-10 text-sm text-black"
                    ></textarea>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!activeCustomerId || isPending}
                  className={`w-full py-2 rounded text-white font-medium flex items-center justify-center gap-2 ${
                    activeCustomerId && !isPending
                      ? 'bg-green-600 hover:bg-green-700'
                      : 'bg-gray-300 cursor-not-allowed'
                  }`}
                >
                  {isPending && (
                    <svg
                      className="animate-spin h-5 w-5 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                  )}
                  {isPending ? 'Saving...' : 'Save Lead Update'}
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT SECTION: Today's Follow-up Calls */}
          <div className="lg:col-span-5">
            <div className="bg-white p-4 shadow rounded-lg border sticky top-4">
              <h2 className="text-lg font-semibold mb-3 text-blue-600">
                📅 Today's Follow-up Calls ({filteredDueLeads.length})
              </h2>
              {filteredDueLeads.length === 0 ? (
                <p className="text-gray-500 text-sm py-4 text-center">
                  {allCustomers.length === 0 && !isAdmin
                    ? 'No leads assigned yet'
                    : 'No pending follow-up calls match the filter.'}
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-black border-collapse">
                      <thead>
                        <tr className="bg-gray-100 border-b text-xs">
                          <th className="p-2">Follow-up Date</th>
                          <th className="p-2">Customer</th>
                          <th className="p-2">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedDueLeads.map((item) => (
                          <tr
                            key={item.leadId}
                            className="border-b text-xs hover:bg-gray-50"
                          >
                            <td className="p-2">
                              <div className="font-semibold text-black">
                                {item.nextFollowupDate}
                              </div>
                            </td>
                            <td className="p-2">
                              <div className="font-semibold text-black">
                                {item.customerName}
                              </div>
                              <div className="text-gray-500">{item.phone}</div>
                            </td>
                            <td className="p-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSelectCustomer(item.customerId)
                                }
                                className="bg-blue-600 text-white px-2 py-1 rounded text-[11px] hover:bg-blue-700 whitespace-nowrap"
                              >
                                Call / Select
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {totalDuePages > 1 && (
                    <div className="flex justify-between items-center mt-3 pt-2 border-t text-xs">
                      <span>
                        Page {duePage} of {totalDuePages}
                      </span>
                      <div className="space-x-1">
                        <button
                          type="button"
                          onClick={() => setDuePage((p) => Math.max(p - 1, 1))}
                          disabled={duePage === 1}
                          className="px-2 py-1 text-black rounded disabled:opacity-50"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDuePage((p) => Math.min(p + 1, totalDuePages))
                          }
                          disabled={duePage === totalDuePages}
                          className="px-2 py-1 text-black rounded disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VIEW REMARK */}
      {viewingRemark && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6 space-y-4 border border-gray-200">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-gray-800">
                💬 Remarks Detail
              </h3>
              <button
                type="button"
                onClick={() => setViewingRemark(null)}
                className="text-gray-500 hover:text-red-600 font-bold text-xl"
              >
                ×
              </button>
            </div>
            <div className="bg-gray-50 p-4 rounded border text-sm text-gray-800 whitespace-pre-wrap max-h-[250px] overflow-y-auto">
              {viewingRemark}
            </div>
            <div className="flex justify-end pt-2 border-t">
              <button
                type="button"
                onClick={() => setViewingRemark(null)}
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SELECT CUSTOMER */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-xl w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-gray-800">
                Select Customer ({filteredCustomers.length})
              </h3>
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="text-gray-500 hover:text-red-600 font-bold text-lg"
              >
                ×
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Live search by Name, Phone, or ID..."
                value={liveSearchTxt}
                onChange={(e) => {
                  setLiveSearchTxt(e.target.value);
                  setCustomerPage(1);
                }}
                className="w-full border rounded p-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <button
                type="button"
                onClick={handleResetFilter}
                className="bg-gray-200 text-gray-700 px-4 py-2 rounded text-sm hover:bg-gray-300 font-medium whitespace-nowrap"
              >
                Reset All
              </button>
            </div>

            <div className="min-h-[250px] max-h-[250px] overflow-y-auto border rounded divide-y">
              {filteredCustomers.length === 0 ? (
                <p className="p-4 text-sm text-center text-gray-500">
                  {!isAdmin && allCustomers.length === 0
                    ? 'No leads assigned yet'
                    : 'Koi customer nahi mila.'}
                </p>
              ) : (
                paginatedCustomers.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => handleSelectCustomer(c.id)}
                    className={`p-3 text-sm cursor-pointer flex justify-between items-center hover:bg-blue-50 ${
                      activeCustomerId === c.id ? 'bg-blue-100 font-medium' : ''
                    }`}
                  >
                    <div>
                      <span className="text-black font-semibold">
                        {c.fullname}
                      </span>
                      <span className="text-gray-500 text-xs ml-2">
                        ({c.phone})
                      </span>
                      {isAdmin && (
                        <span className="text-indigo-600 text-[11px] ml-2">
                          - {c.assignedToName || 'Unassigned'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] rounded font-medium ${getStatusBadgeClass(
                          c.status
                        )}`}
                      >
                        {c.status}
                      </span>
                      <span className="text-xs text-gray-400">
                        ID: {c.id.slice(0, 6)}...
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {totalCustomerPages > 1 && (
              <div className="flex justify-between items-center text-xs pt-1">
                <span>
                  Page {customerPage} of {totalCustomerPages}
                </span>
                <div className="space-x-1">
                  <button
                    type="button"
                    onClick={() => setCustomerPage((p) => Math.max(p - 1, 1))}
                    disabled={customerPage === 1}
                    className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomerPage((p) => Math.min(p + 1, totalCustomerPages))
                    }
                    disabled={customerPage === totalCustomerPages}
                    className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t">
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="bg-gray-600 text-white px-4 py-2 rounded text-sm hover:bg-gray-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CUSTOMER HISTORY */}
      {isHistoryOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-gray-800">
                📜 History: {activeCustomer?.fullname}
              </h3>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(false)}
                className="text-gray-500 hover:text-red-600 font-bold text-lg"
              >
                ×
              </button>
            </div>

            <div className="min-h-[250px]">
              {history.length === 0 ? (
                <p className="text-gray-500 text-sm py-8 text-center">
                  No records found.
                </p>
              ) : (
                <>
                  <table className="w-full text-black text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-100 border-b">
                        <th className="p-2">Date</th>
                        <th className="p-2">Added By</th>
                        <th className="p-2">Remarks</th>
                        <th className="p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedHistory.map((h) => (
                        <tr key={h.id} className="border-b">
                          <td className="p-2 text-gray-500 text-xs">
                            {new Date(h.createdAt!).toLocaleDateString()}
                          </td>
                          <td className="p-2 text-gray-800 text-xs font-medium">
                            {h.createdByName || h.createdBy}
                          </td>
                          <td className="p-2 text-gray-800">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="max-w-[150px] truncate"
                                title={h.remarks}
                              >
                                {h.remarks}
                              </span>
                              {h.remarks && (
                                <button
                                  type="button"
                                  onClick={() => setViewingRemark(h.remarks)}
                                  className="text-blue-600 underline text-[10px] font-medium hover:text-blue-800 whitespace-nowrap cursor-pointer z-10"
                                >
                                  [View]
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="p-2">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded ${getStatusBadgeClass(
                                h.status
                              )}`}
                            >
                              {h.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {totalHistoryPages > 1 && (
                    <div className="flex justify-between items-center mt-3 pt-2 border-t text-xs">
                      <span>
                        Page {historyPage} of {totalHistoryPages}
                      </span>
                      <div className="space-x-1">
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryPage((p) => Math.max(p - 1, 1))
                          }
                          disabled={historyPage === 1}
                          className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryPage((p) =>
                              Math.min(p + 1, totalHistoryPages)
                            )
                          }
                          disabled={historyPage === totalHistoryPages}
                          className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t">
              <button
                type="button"
                onClick={() => setIsHistoryOpen(false)}
                className="bg-gray-600 text-white px-4 py-2 rounded text-sm hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <LeadHistoryModal
        leadId={historyLeadId}
        onClose={() => setHistoryLeadId(null)}
      />
    </div>
  );
}