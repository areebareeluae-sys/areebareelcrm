'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Users,
  Phone,
  MapPin,
  ShieldCheck,
  Plus,
  Filter,
  UserCheck,
  X,
  ChevronLeft,
  ChevronRight,
  FileText,
  Upload,
  Download,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import Link from 'next/link';
import { getActiveSalesStaff } from '@/lib/lead-server-actions';

interface Customer {
  id: string | number;
  fullname?: string | null;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  address?: string | null;
  refname?: string | null;
  tags?: string | null;
  refnumber?: string | null;
  refemail?: string | null;
  refaddress?: string | null;
  status?: string | null;
  assignedTo?: string | null;
  assignedToName?: string | null;
  createdAt: string;
}

interface SalesUser {
  id: string;
  name: string;
  email?: string | null;
}

interface DocumentItem {
  id: string;
  tableName: string;
  entityId: string | number;
  fileUrl: string;
  title: string | null;
  createdAt: string;
}

// PKT (+05:00) YYYY-MM-DD extractor
function toPktDateStr(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  const match = trimmed.match(/^\d{4}-\d{2}-\d{2}/);
  if (match && !trimmed.includes('T') && !trimmed.includes(' ')) {
    return match[0];
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return match ? match[0] : null;
  }
  const shifted = new Date(parsed.getTime() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

export default function CustomerListPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  // Admin & Sales Staff state
  const [isAdmin, setIsAdmin] = useState(false);
  const [salesUsers, setSalesUsers] = useState<SalesUser[]>([]);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [userFilter, setUserFilter] = useState('ALL'); // 'ALL' | 'UNASSIGNED' | salesUser.id
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Referral Modal State
  const [selectedReferral, setSelectedReferral] = useState<Customer | null>(null);

  // PDF Modals States
  const [viewPdfCustomer, setViewPdfCustomer] = useState<Customer | null>(null);
  const [customerDocuments, setCustomerDocuments] = useState<DocumentItem[]>([]);
  const [fetchingDocs, setFetchingDocs] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);

  const [uploadPdfCustomer, setUploadPdfCustomer] = useState<Customer | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  useEffect(() => {
    fetchCustomers();
    fetchSalesStaff();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, userFilter, fromDate, toDate]);

  async function fetchSalesStaff() {
    try {
      const res = await getActiveSalesStaff();
      setIsAdmin(res.isAdmin);
      setSalesUsers(res.salesUsers || []);
    } catch (error) {
      console.error('Error fetching sales staff:', error);
    }
  }

  async function fetchCustomers() {
    setLoading(true);
    try {
      const res = await fetch('/api/leadcustomer');
      const result = await res.json();
      if (result.success) {
        setCustomers(result.data || []);
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    } finally {
      setLoading(false);
    }
  }

  const salesMap = useMemo(() => {
    const map = new Map<string, string>();
    salesUsers.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [salesUsers]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('');
    setUserFilter('ALL');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  async function handleOpenViewPdf(cust: Customer) {
    setViewPdfCustomer(cust);
    setPreviewPdfUrl(null);
    setFetchingDocs(true);
    try {
      const res = await fetch(`/api/documents?tableName=customer&entityId=${cust.id}`);
      const result = await res.json();
      if (result.success) {
        setCustomerDocuments(result.data || []);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setFetchingDocs(false);
    }
  }

  async function handleUploadPdfSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadPdfCustomer || !pdfFile) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('tableName', 'customer');
      formData.append('entityId', String(uploadPdfCustomer.id));
      formData.append('title', pdfTitle || pdfFile.name);
      formData.append('file', pdfFile);

      const res = await fetch('/api/documents', {
        method: 'POST',
        body: formData,
      });
      const result = await res.json();

      if (result.success) {
        alert('PDF uploaded successfully!');
        setUploadPdfCustomer(null);
        setPdfFile(null);
        setPdfTitle('');
      } else {
        alert(result.error || 'Failed to upload PDF');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload PDF');
    } finally {
      setUploading(false);
    }
  }

  const filteredCustomers = customers.filter((cust) => {
    const term = searchQuery.trim().toLowerCase();

    // 1. Search filter
    const matchSearch =
      !term ||
      (cust.fullname || '').toLowerCase().includes(term) ||
      (cust.phone || '').toLowerCase().includes(term) ||
      String(cust.id || '').toLowerCase().includes(term) ||
      (cust.email || '').toLowerCase().includes(term);

    // 2. Status filter
    const matchStatus = statusFilter
      ? (cust.status || '').toLowerCase() === statusFilter.toLowerCase()
      : true;

    // 3. User filter (Admin)
    let matchUser = true;
    if (isAdmin && userFilter !== 'ALL') {
      if (userFilter === 'UNASSIGNED') {
        matchUser = !cust.assignedTo;
      } else {
        matchUser = cust.assignedTo === userFilter;
      }
    }

    // 4. Date range filter (createdAt)
    let matchDate = true;
    if (fromDate || toDate) {
      const custDate = toPktDateStr(cust.createdAt);
      if (!custDate) {
        matchDate = false;
      } else {
        if (fromDate && custDate < fromDate) matchDate = false;
        if (toDate && custDate > toDate) matchDate = false;
      }
    }

    return matchSearch && matchStatus && matchUser && matchDate;
  });

  const getStatusBadgeStyle = (status?: string | null) => {
    switch (status?.toLowerCase()) {
      case 'won':
        return 'bg-emerald-50 text-emerald-600 border border-emerald-200';
      case 'lost':
        return 'bg-rose-50 text-rose-600 border border-rose-200';
      case 'visit booked':
        return 'bg-purple-50 text-purple-600 border border-purple-200';
      case 'qualified':
        return 'bg-sky-50 text-sky-600 border border-sky-200';
      case 'contacted':
        return 'bg-amber-50 text-amber-600 border border-amber-200';
      case 'new':
        return 'bg-indigo-50 text-indigo-600 border border-indigo-200';
      default:
        return 'bg-gray-50 text-gray-600 border border-gray-200';
    }
  };

  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentCustomers = filteredCustomers.slice(indexOfFirstItem, indexOfLastItem);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(statusFilter) ||
    userFilter !== 'ALL' ||
    Boolean(fromDate) ||
    Boolean(toDate);

  return (
    <div className="min-h-screen bg-gray-50/60 p-6 md:p-8 space-y-6 text-gray-900">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white p-6 rounded-2xl shadow-sm border border-gray-100 gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <Users className="w-6 h-6" />
              </div>
              Lead Management
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              View and manage all registered Leads, search by ID, name, or phone number.
            </p>
          </div>
          <Link
            href="/leadcustomer/add-customer"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-sm transition"
          >
            <Plus className="w-4 h-4" /> Add New Lead
          </Link>
        </div>

        {/* Search, User & Date Range Filters Section */}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            {/* Search */}
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                Search Lead
              </label>
              <div className="relative flex items-center">
                <Search className="absolute left-3.5 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="ID, Name, Email, or Phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 text-gray-900 placeholder-gray-400 pl-10 pr-8 py-2 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 text-gray-400 hover:text-gray-600"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Assigned User Filter (Admin Only) */}
            {isAdmin && (
              <div>
                <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                  Assigned User
                </label>
                <select
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 text-gray-700 px-3 py-2 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition cursor-pointer"
                >
                  <option value="ALL">All Users</option>
                  <option value="UNASSIGNED">Unassigned</option>
                  {salesUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Status Filter */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                Status
              </label>
              <div className="relative">
                <Filter className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 text-gray-700 pl-9 pr-3 py-2 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition appearance-none cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Qualified">Qualified</option>
                  <option value="Visit Booked">Visit Booked</option>
                  <option value="won">Won</option>
                  <option value="lost">Lost</option>
                </select>
              </div>
            </div>

            {/* From Date */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 text-gray-700 px-3 py-1.5 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition"
              />
            </div>

            {/* To Date */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 text-gray-700 px-3 py-1.5 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition"
              />
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
              <span className="text-gray-500">
                Showing <strong className="text-gray-800">{filteredCustomers.length}</strong> of{' '}
                {customers.length} leads
              </span>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-semibold transition"
              >
                <RotateCcw className="w-3 h-3" /> Reset Filters
              </button>
            </div>
          )}
        </div>

        {/* Customer Table List */}
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/75 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="p-4">Date</th>
                  <th className="p-4">Lead ID</th>
                  <th className="p-4">Full Name</th>
                  <th className="p-4">Phone Number</th>
                  <th className="p-4">Email / City</th>
                  <th className="p-4">Tags</th>
                  {isAdmin && <th className="p-4">Assigned To</th>}
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Referral & Documents</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {loading ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 9 : 8}
                      className="text-center py-10 text-gray-400 font-medium"
                    >
                      Loading Leads list...
                    </td>
                  </tr>
                ) : currentCustomers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 9 : 8}
                      className="text-center py-10 text-gray-400 font-medium"
                    >
                      No Leads found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  currentCustomers.map((cust) => {
                    const assignedName = cust.assignedTo
                      ? cust.assignedToName || salesMap.get(cust.assignedTo) || 'Assigned'
                      : 'Unassigned';

                    return (
                      <tr key={cust.id} className="hover:bg-gray-50/60 transition">
                        <td className="p-4 font-mono font-bold text-indigo-600">
                          {cust.createdAt ? (
                            <div>
                              <div>{new Date(cust.createdAt).toLocaleDateString()}</div>
                              <div className="text-xs font-normal text-gray-500">
                                {new Date(cust.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                          ) : (
                            'N/A'
                          )}
                        </td>
                        <td className="p-4 font-mono font-bold text-indigo-600">
                          #{cust.id}
                        </td>
                        <td className="p-4 font-bold text-gray-900">
                          {cust.fullname || 'N/A'}
                        </td>
                        <td className="p-4 text-gray-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-gray-400" /> {cust.phone || 'N/A'}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="text-gray-900 font-medium">{cust.email || 'N/A'}</div>
                          <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-gray-400" />
                            {[cust.city, cust.country].filter(Boolean).join(', ') || 'N/A'}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-gray-400" />
                            {[cust.tags].filter(Boolean).join(', ') || 'N/A'}
                          </div>
                        </td>
                        {isAdmin && (
                          <td className="p-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                                cust.assignedTo
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : 'bg-gray-100 text-gray-500'
                              }`}
                            >
                              {assignedName}
                            </span>
                          </td>
                        )}
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${getStatusBadgeStyle(
                              cust.status
                            )}`}
                          >
                            <ShieldCheck className="w-3 h-3" /> {cust.status || 'New'}
                          </span>
                        </td>
                        <td className="p-4 text-right space-y-1">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedReferral(cust)}
                              className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition"
                            >
                              <UserCheck className="w-3 h-3" /> Referral
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenViewPdf(cust)}
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition"
                            >
                              <FileText className="w-3 h-3" /> View PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => setUploadPdfCustomer(cust)}
                              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition"
                            >
                              <Upload className="w-3 h-3" /> Upload PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {!loading && filteredCustomers.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-gray-50/50 border-t border-gray-100 gap-4">
              <div className="text-xs text-gray-500">
                Showing{' '}
                <span className="font-semibold text-gray-700">{indexOfFirstItem + 1}</span> to{' '}
                <span className="font-semibold text-gray-700">
                  {Math.min(indexOfLastItem, filteredCustomers.length)}
                </span>{' '}
                of <span className="font-semibold text-gray-700">{filteredCustomers.length}</span> entries
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white border border-gray-200 text-gray-700 rounded-lg text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 transition flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>

                <span className="text-xs font-semibold text-gray-700 px-2">
                  Page {currentPage} of {totalPages || 1}
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1.5 bg-white border border-gray-200 text-gray-700 rounded-lg text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 transition flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Referral Details Modal */}
      {selectedReferral && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-md overflow-hidden space-y-4">
            <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Referral Details</h3>
                  <p className="text-[11px] text-gray-500">
                    Referred Lead:{' '}
                    <span className="font-semibold text-gray-700">
                      {selectedReferral.fullname || 'N/A'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReferral(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-2 space-y-3 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl space-y-2 border border-gray-100">
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500 font-medium">Referral Name:</span>
                  <span className="text-gray-900 font-bold text-right">
                    {selectedReferral.refname || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500 font-medium">Referral Phone:</span>
                  <span className="text-gray-900 font-semibold text-right">
                    {selectedReferral.refnumber || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500 font-medium">Referral Email:</span>
                  <span className="text-gray-900 font-semibold text-right">
                    {selectedReferral.refemail || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500 font-medium">Referral Address:</span>
                  <span className="text-gray-900 font-semibold text-right">
                    {selectedReferral.refaddress || 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 text-right">
              <button
                type="button"
                onClick={() => setSelectedReferral(null)}
                className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW PDF MODAL (With In-Popup Iframe Viewer) */}
      {viewPdfCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-b border-gray-100">
              <div className="flex items-center gap-2">
                {previewPdfUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewPdfUrl(null)}
                    className="p-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-700 transition flex items-center gap-1 text-xs font-semibold"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to List
                  </button>
                )}
                <h3 className="text-sm font-bold text-gray-900">
                  {previewPdfUrl
                    ? 'Viewing PDF Preview'
                    : `Customer PDFs: ${viewPdfCustomer.fullname || 'N/A'}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewPdfCustomer(null)}
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-200/60 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {previewPdfUrl ? (
                <div className="w-full h-[500px] border border-gray-200 rounded-xl overflow-hidden bg-gray-50">
                  <iframe
                    src={`https://docs.google.com/gview?url=${encodeURIComponent(previewPdfUrl)}&embedded=true`}
                    className="w-full h-full border-0"
                    title="PDF Viewer"
                  />
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {fetchingDocs ? (
                    <p className="text-center py-10 text-gray-400">PDFs load ho rahe hain...</p>
                  ) : customerDocuments.length === 0 ? (
                    <p className="text-center py-10 text-gray-400">
                      Is Lead ki koi PDF maujood nahi hai.
                    </p>
                  ) : (
                    customerDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-xl hover:bg-gray-100/50 transition"
                      >
                        <div>
                          <p className="font-semibold text-gray-900">
                            {doc.title || 'Document PDF'}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {new Date(doc.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewPdfUrl(doc.fileUrl)}
                            className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg font-semibold hover:bg-indigo-100 transition"
                          >
                            View
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const response = await fetch(doc.fileUrl);
                                const blob = await response.blob();
                                const blobUrl = window.URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = blobUrl;
                                link.download = `${doc.title || 'document'}.pdf`;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                window.URL.revokeObjectURL(blobUrl);
                              } catch {
                                window.open(doc.fileUrl, '_blank');
                              }
                            }}
                            className="px-3 py-1.5 bg-gray-900 text-white rounded-lg font-semibold hover:bg-gray-800 transition inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Download
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
              {previewPdfUrl ? (
                <button
                  type="button"
                  onClick={() => setPreviewPdfUrl(null)}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl text-xs font-semibold transition"
                >
                  Back to List
                </button>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={() => setViewPdfCustomer(null)}
                className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPLOAD PDF MODAL */}
      {uploadPdfCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-md overflow-hidden space-y-4">
            <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">
                Upload PDF for {uploadPdfCustomer.fullname || 'N/A'}
              </h3>
              <button
                type="button"
                onClick={() => setUploadPdfCustomer(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUploadPdfSubmit} className="px-6 py-3 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">Document Title</label>
                <input
                  type="text"
                  placeholder="e.g. Agreement, ID Card PDF"
                  value={pdfTitle}
                  onChange={(e) => setPdfTitle(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">Select PDF File</label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-600 hover:file:bg-indigo-100"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadPdfCustomer(null)}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Upload to Cloudinary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}