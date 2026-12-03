'use client';

import { useState } from 'react';
import { ALL_PERMISSIONS, ROLE_PRESETS } from '@/lib/rbac';

export default function AddUserForm({ addUser }: { addUser: any }) {
  const [role, setRole] = useState('sales');
  const [checkedPerms, setCheckedPerms] = useState<string[]>(ROLE_PRESETS.sales);
  const [receiveLeads, setReceiveLeads] = useState(true);

  const handleRoleChange = (newRole: string) => {
    setRole(newRole);
    setCheckedPerms(ROLE_PRESETS[newRole] || []);
  };

  const togglePermission = (perm: string) => {
    setCheckedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  return (
    <form
      action={async (formData) => {
        await addUser(formData);
        setRole('sales');
        setCheckedPerms(ROLE_PRESETS.sales);
        setReceiveLeads(true);
      }}
      className="bg-white p-6 rounded shadow grid grid-cols-1 md:grid-cols-2 gap-4 text-left"
    >
      <h2 className="text-xl text-black font-semibold col-span-full text-center">
        Add New User
      </h2>

      <input name="name" placeholder="Full Name" required className="border p-2 rounded" />
      <input name="email" type="email" placeholder="Email" required className="border p-2 rounded" />
      <input name="password" type="password" placeholder="Password" required className="border p-2 rounded" />
      <input name="phone" placeholder="Phone" required className="border p-2 rounded" />
      <input name="country" placeholder="Country" required className="border p-2 rounded" />

      {/* Role Selector */}
      <select
        name="role"
        value={role}
        onChange={(e) => handleRoleChange(e.target.value)}
        className="border p-2 rounded bg-white"
      >
        <option value="admin">Admin</option>
        <option value="manager">Manager</option>
        <option value="sales">Sales Executive</option>
        <option value="viewer">Viewer</option>
      </select>

      {/* Lead Distribution Option */}
      <div className="col-span-full flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded">
        <input
          id="add-receiveLeads"
          name="receiveLeads"
          type="checkbox"
          checked={receiveLeads}
          onChange={(e) => setReceiveLeads(e.target.checked)}
          className="h-4 w-4"
        />
        <label htmlFor="add-receiveLeads" className="text-sm font-medium text-gray-800 cursor-pointer">
          Receive Leads in Distribution (Is user ko auto/round-robin leads assign hon gi)
        </label>
      </div>

      {/* Permissions Checkboxes */}
      <div className="col-span-full border p-4 rounded bg-gray-50">
        <p className="text-sm font-semibold text-gray-700 mb-2">
          User Permissions (Kya kya kaam kar sakta hai)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {ALL_PERMISSIONS.map((item) => (
            <label key={item.key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                name="permissions"
                value={item.key}
                checked={checkedPerms.includes(item.key)}
                onChange={() => togglePermission(item.key)}
                className="h-4 w-4"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="submit"
        className="bg-blue-600 text-white p-2 rounded col-span-full hover:bg-blue-700"
      >
        Add User
      </button>
    </form>
  );
}