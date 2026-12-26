"use client";

import React, { useEffect, useState } from "react";

interface ConvertLeadButtonProps {
  leadId: string;
  currentStatus?: string;
  existingCustomerId?: string | null;
  createdBy?: string;
  onConverted?: (customerId: string) => void;
}

export default function ConvertLeadButton({
  leadId,
  currentStatus,
  existingCustomerId = null,
  createdBy,
  onConverted,
}: ConvertLeadButtonProps) {
  const [loading, setLoading] = useState(false);
  const [lastRefId, setLastRefId] = useState<string | null>(null);
  const [showSuccessBadge, setShowSuccessBadge] = useState(false);

  // Lead change hone par purana badge/ref clear kar dein
  useEffect(() => {
    setLoading(false);
    setLastRefId(null);
    setShowSuccessBadge(false);
  }, [leadId]);

  const handleConvert = async () => {
    if (loading) return;

    setLoading(true);
    try {
      const res = await fetch("/api/leads/convert-to-customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, createdBy }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        const refId = data.customerId || existingCustomerId || null;
        setLastRefId(refId);
        setShowSuccessBadge(true);
        onConverted?.(data.customerId);

        // Thori der baad badge hata kar again "Add as Customer" button show karein
        setTimeout(() => {
          setShowSuccessBadge(false);
        }, 2500);
      } else if (data.alreadyExists) {
        setLastRefId(data.customerId || null);
        setShowSuccessBadge(true);
        setTimeout(() => {
          setShowSuccessBadge(false);
        }, 2500);
      } else {
        alert(data.message || "Convert nahi ho saka");
      }
    } catch (err) {
      console.error(err);
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (showSuccessBadge) {
    return (
      <div className="flex flex-col items-end gap-1">
        <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-100 text-emerald-700">
          Added as Customer
        </span>
        {lastRefId && (
          <span className="text-[10px] font-mono text-gray-600 bg-gray-100 px-2 py-0.5 rounded border">
            Ref: {lastRefId.slice(0, 8)}...
          </span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleConvert}
      disabled={loading}
      className="px-3.5 py-2 rounded-xl text-xs font-semibold transition bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
    >
      {loading
        ? "Adding..."
        : currentStatus?.toLowerCase() === "converted"
        ? "Add as Customer"
        : "Add as Customer"}
    </button>
  );
}