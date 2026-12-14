'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  getMetaDistributionSettings,
  saveMetaDistributionSettings,
} from '@/app/api/facebookAutoAssignSettings';

type SalesRow = {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  metaleadsdistributon?: number | boolean | null;
  selected: boolean;
};

export default function MetaDistributionSettingsPage() {
  const [distributionOn, setDistributionOn] = useState(false);
  const [salesUsers, setSalesUsers] = useState<SalesRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    (async () => {
      try {
        const res = await getMetaDistributionSettings();
        setDistributionOn(res.isOverallOn);
        setSalesUsers(res.salesUsers);
        setSelectedIds(res.salesUsers.filter((u) => u.selected).map((u) => u.id));
      } catch (err: any) {
        setMsg(err?.message || 'Error loading settings');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toggleUser = (id: string) => {
    setMsg(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    setMsg(null);
    startTransition(async () => {
      await saveMetaDistributionSettings({
        enabled: distributionOn,
        selectedUserIds: selectedIds,
      });
      setMsg(
        distributionOn
          ? `Meta Leads Distribution ON hai (${selectedIds.length} sales users selected).`
          : 'Meta Leads Distribution OFF kar di gayi hai.'
      );
    });
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">
        Meta Leads Auto Distribution Settings
      </h1>

      <div className="bg-white p-5 rounded-lg border shadow flex items-center justify-between">
        <div>
          <p className="font-semibold text-gray-800">
            Facebook / Meta Auto Distribution
          </p>
          <p className="text-xs text-gray-500">
            {distributionOn
              ? 'ON: Sirf neeche selected sales users ko Meta leads auto-assign hongi.'
              : 'OFF: Meta leads auto-assign nahi hongi.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMsg(null);
            setDistributionOn((prev) => !prev);
          }}
          className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
            distributionOn
              ? 'bg-green-600 text-white'
              : 'bg-red-100 text-red-700 border border-red-300'
          }`}
        >
          {distributionOn ? 'ON' : 'OFF'}
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded bg-blue-50 border border-blue-200 text-sm text-blue-800">
          {msg}
        </div>
      )}

      <div className="bg-white rounded-lg border shadow divide-y">
        <div className="p-4 bg-gray-50 flex justify-between items-center">
          <span className="text-sm font-semibold text-gray-700">
            Sales Users ({selectedIds.length} selected)
          </span>
          <div className="space-x-2">
            <button
              type="button"
              onClick={() => setSelectedIds(salesUsers.map((u) => u.id))}
              className="text-xs px-2.5 py-1 border rounded bg-white text-gray-700"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs px-2.5 py-1 border rounded bg-white text-gray-700"
            >
              Clear
            </button>
          </div>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-gray-500 text-center">Loading...</p>
        ) : (
          salesUsers.map((user) => {
            const checked = selectedIds.includes(user.id);
            return (
              <label
                key={user.id}
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleUser(user.id)}
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      {user.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {user.phone || 'No phone'}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded font-medium ${
                    checked && distributionOn
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {checked && distributionOn ? 'Active' : 'Off'}
                </span>
              </label>
            );
          })
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending || loading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded text-sm font-medium cursor-pointer"
        >
          {isPending ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}