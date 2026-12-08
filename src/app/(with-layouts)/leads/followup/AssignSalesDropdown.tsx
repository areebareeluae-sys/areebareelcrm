'use client';

import { useState } from 'react';
import { assignLeadToSalesPerson } from '@/lib/lead-assignment-actions';

type SalesUser = {
  id: string;
  name: string;
  email?: string | null;
};

export default function AssignSalesDropdown({
  leadId,
  currentAssignedTo,
  assignedBy,
  assignedAt,
  salesUsers,
  onAssigned,
}: {
  leadId: string;
  currentAssignedTo: string | null | undefined;
  assignedBy?: string | null;
  assignedAt?: string | null;
  salesUsers: SalesUser[];
  onAssigned?: (newSalesId: string | null, meta?: { assignedBy?: string; assignedAt?: string }) => void;
}) {
  const [selectedSalesId, setSelectedSalesId] = useState<string>(currentAssignedTo || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleChange(nextId: string) {
    setSelectedSalesId(nextId);
    setSaving(true);
    setMessage(null);

    const res = await assignLeadToSalesPerson(leadId, nextId || null);
    setSaving(false);

    if (res?.error) {
      setMessage(res.error);
      return;
    }

    setMessage(nextId ? 'Assigned & saved' : 'Unassigned');
    onAssigned?.(nextId || null, {
      assignedBy: res.assignedBy,
      assignedAt: res.assignedAt,
    });
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <select
          aria-label="Assign to Sales Person"
          value={selectedSalesId}
          disabled={saving}
          onChange={(e) => handleChange(e.target.value)}
          className="border border-gray-300 rounded-md px-2.5 py-1.5 text-xs sm:text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
        >
          <option value="">-- Assign to Sales Person --</option>
          {salesUsers.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
        {saving && <span className="text-xs text-blue-600">Saving...</span>}
      </div>

      {message && (
        <p className="text-[11px] text-emerald-700 font-medium">{message}</p>
      )}
{(assignedBy || assignedAt) && (
        <p className="text-[11px] text-gray-500">
          {assignedBy ? `By ${assignedBy}` : ''}{' '}
          {assignedAt
            ? `• ${new Intl.DateTimeFormat('en-GB', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
                timeZone: 'Asia/Karachi',
              }).format(new Date(assignedAt))}`
            : ''}
        </p>
      )}
    </div>
  );
}