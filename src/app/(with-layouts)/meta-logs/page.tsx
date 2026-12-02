'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Eye,
  X,
} from 'lucide-react';

interface MetaCapiLog {
  id: string;
  eventId: string;
  customerId: string;
  eventName: string;
  payload: string;
  status: string; // 'PENDING' | 'SENT' | 'FAILED'
  retryCount: number;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
}

interface SummaryCounts {
  total: number;
  sent: number;
  failed: number;
  pending: number;
}

export default function MetaCapiLogsPage() {
  const [logs, setLogs] = useState<MetaCapiLog[]>([]);
  const [summary, setSummary] = useState<SummaryCounts>({
    total: 0,
    sent: 0,
    failed: 0,
    pending: 0,
  });
  const [loading, setLoading] = useState(true);
  const [retryingAll, setRetryingAll] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState<MetaCapiLog | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/meta-capi/logs', { cache: 'no-store' });
      const result = await res.json();
      if (result.success) {
        setLogs(result.data || []);
        if (result.summary) {
          setSummary(result.summary);
        }
      }
    } catch (error) {
      console.error('Failed to load Meta CAPI logs:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  async function handleRetryFailed() {
    setRetryingAll(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/meta-capi/retry', {
        method: 'POST',
      });
      const result = await res.json();
      if (result.success) {
        setFeedbackMsg(`Retried ${result.retriedCount ?? 0} failed event(s).`);
        await fetchLogs();
      } else {
        setFeedbackMsg(result.error || 'Failed to retry events.');
      }
    } catch (error: any) {
      setFeedbackMsg(error.message || 'Error retrying failed events.');
    } finally {
      setRetryingAll(false);
    }
  }

  async function handleRetrySingle(logId: string) {
    setRetryingId(logId);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/meta-capi/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logId }),
      });
      const result = await res.json();
      if (result.success) {
        setFeedbackMsg('Event retry attempted.');
        await fetchLogs();
      } else {
        setFeedbackMsg(result.error || 'Retry failed.');
      }
    } catch (error: any) {
      setFeedbackMsg(error.message || 'Error during retry.');
    } finally {
      setRetryingId(null);
    }
  }

  const renderStatusBadge = (status: string) => {
    switch (status.toUpperCase()) {
      case 'SENT':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 bg-emerald-50 text-emerald-600 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" /> SENT
          </span>
        );
      case 'FAILED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 bg-rose-50 text-rose-600 border border-rose-200">
            <XCircle className="w-3 h-3" /> FAILED
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 bg-amber-50 text-amber-600 border border-amber-200">
            <Clock className="w-3 h-3" /> PENDING
          </span>
        );
    }
  };

  const filteredLogs = logs.filter((log) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      log.eventName.toLowerCase().includes(q) ||
      log.eventId.toLowerCase().includes(q) ||
      log.customerId.toLowerCase().includes(q) ||
      (log.errorMessage && log.errorMessage.toLowerCase().includes(q));

    const matchesStatus = statusFilter ? log.status.toUpperCase() === statusFilter : true;
    return matchesSearch && matchesStatus;
  });

  const formatJson = (raw: string) => {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/60 p-6 md:p-8 space-y-6 text-gray-900">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white p-6 rounded-2xl shadow-sm border border-gray-100 gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <Activity className="w-6 h-6" />
              </div>
              Meta CAPI Logs
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Track server-side events sent to Meta Conversions API, inspect errors, and retry failed deliveries.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchLogs}
              disabled={loading}
              className="px-3.5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleRetryFailed}
              disabled={retryingAll || summary.failed === 0}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${retryingAll ? 'animate-spin' : ''}`} />
              {retryingAll ? 'Retrying...' : `Retry Failed (${summary.failed})`}
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedbackMsg && (
          <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between">
            <span>{feedbackMsg}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-indigo-600 hover:text-indigo-900 font-bold"
            >
              &times;
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-[11px] font-bold uppercase text-gray-400">Total Events</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{summary.total}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-[11px] font-bold uppercase text-emerald-500">Sent</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.sent}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-[11px] font-bold uppercase text-rose-500">Failed</p>
            <p className="text-2xl font-bold text-rose-600 mt-1">{summary.failed}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-[11px] font-bold uppercase text-amber-500">Pending</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{summary.pending}</p>
          </div>
        </div>

        {/* Search & Status Filter */}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Event Name, Event ID, Customer ID, or Error..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 text-gray-900 placeholder-gray-400 pl-10 pr-4 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition"
            />
          </div>

          <div className="relative w-full md:w-48">
            <Filter className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 text-gray-700 pl-10 pr-4 py-2.5 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:outline-none transition appearance-none cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="SENT">SENT</option>
              <option value="FAILED">FAILED</option>
              <option value="PENDING">PENDING</option>
            </select>
          </div>
        </div>

        {/* Logs Table */}
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/75 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="p-4">Event</th>
                  <th className="p-4">Customer ID</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Retries</th>
                  <th className="p-4">Error / Sent Time</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-gray-400 font-medium">
                      Loading Meta CAPI logs...
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-gray-400 font-medium">
                      No Meta CAPI logs found.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50/60 transition">
                      <td className="p-4">
                        <div className="font-bold text-gray-900">{log.eventName}</div>
                        <div className="font-mono text-[10px] text-gray-500 mt-0.5">{log.eventId}</div>
                        <div className="text-[10px] text-gray-400 mt-0.5">
                          Created: {new Date(log.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="p-4 font-mono text-indigo-600 font-semibold">
                        #{log.customerId}
                      </td>
                      <td className="p-4">{renderStatusBadge(log.status)}</td>
                      <td className="p-4 font-semibold text-gray-700">{log.retryCount}</td>
                      <td className="p-4 max-w-xs">
                        {log.errorMessage ? (
                          <div className="text-rose-600 font-medium break-words">
                            {log.errorMessage}
                          </div>
                        ) : log.sentAt ? (
                          <div className="text-emerald-700 text-[11px]">
                            Sent: {new Date(log.sentAt).toLocaleString()}
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLog(log)}
                            className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition"
                          >
                            <Eye className="w-3 h-3" /> Payload
                          </button>

                          {log.status === 'FAILED' && (
                            <button
                              type="button"
                              onClick={() => handleRetrySingle(log.id)}
                              disabled={retryingId === log.id}
                              className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition disabled:opacity-50"
                            >
                              <RotateCcw className={`w-3 h-3 ${retryingId === log.id ? 'animate-spin' : ''}`} />
                              {retryingId === log.id ? 'Retrying...' : 'Retry'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Payload Inspection Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Event Payload: {selectedLog.eventName}
                </h3>
                <p className="font-mono text-[11px] text-gray-500">{selectedLog.eventId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-200/60 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 bg-gray-900 text-gray-100 text-xs font-mono">
              <pre className="whitespace-pre-wrap break-words">{formatJson(selectedLog.payload)}</pre>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 text-right">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}