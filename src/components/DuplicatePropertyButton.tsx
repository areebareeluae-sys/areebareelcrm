'use client';

import React, { useState, useTransition } from 'react';
import { Copy } from 'lucide-react';
import { duplicateProperty } from '@/lib/property-actions';

interface DuplicatePropertyButtonProps {
  propertyId: string;
  status: string;
  onDuplicated?: (newId: string) => void;
  onError?: (message: string) => void;
}

export default function DuplicatePropertyButton({
  propertyId,
  status,
  onDuplicated,
  onError,
}: DuplicatePropertyButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  const isActive = String(status || '').trim().toLowerCase() === 'active';

  const handleDuplicate = () => {
    if (!isActive || isPending) return;

    setFeedback(null);
    startTransition(async () => {
      const res = await duplicateProperty(propertyId);
      if (!res.success) {
        const msg = res.error || 'Duplicate nahi ho saka.';
        setFeedback(msg);
        onError?.(msg);
        return;
      }

      setFeedback('Duplicated');
      onDuplicated?.(res.newId || '');
    });
  };

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={!isActive || isPending}
        onClick={handleDuplicate}
        title={
          isActive
            ? 'Duplicate Active Property'
            : `Sirf Active property duplicate ho sakti hai (${status})`
        }
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
          isActive
            ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-50'
            : 'cursor-not-allowed bg-gray-100 text-gray-400 opacity-70'
        }`}
      >
        <Copy className="h-3.5 w-3.5" />
        {isPending ? 'Duplicating...' : 'Duplicate'}
      </button>
      {feedback && (
        <span
          className={`text-[10px] font-medium ${
            feedback === 'Duplicated' ? 'text-emerald-600' : 'text-red-600'
          }`}
        >
          {feedback}
        </span>
      )}
    </div>
  );
}