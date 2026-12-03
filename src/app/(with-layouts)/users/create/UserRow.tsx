'use client';

import { useState } from 'react';
import { ALL_PERMISSIONS, ROLE_PRESETS, parsePermissions } from '@/lib/rbac';

export default function UserRow({
  user,
  updateUser,
  deleteUser,
}: {
  user: any;
  updateUser: any;
  deleteUser: any;
}) {
  if (!user) return null;

  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [role, setRole] = useState<string>(user.role || 'sales');
  const [checkedPerms, setCheckedPerms] = useState<string[]>(
    parsePermissions(user.permissions)
  );
  const [receiveLeads, setReceiveLeads] = useState<boolean>(
    user.receiveLeads === 1
  );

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
    <tr className="border-b text-black hover:bg-gray-50 align-middle text-sm">
      {!isEditing ? (
        <>
          <td className="p-3 font-medium">{user.name}</td>
          <td className="p-3 text-gray-500">{user.email}</td>
          <td className="p-3">{user.phone}</td>
          <td className="p-3">{user.country}</td>
          <td className="p-3">
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold text-xs uppercase">
              {user.role || 'sales'}
            </span>
          </td>
          <td className="p-3 text-center">
            {user.receiveLeads === 1 ? (
              <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 font-semibold text-xs">
                Yes
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-semibold text-xs">
                No
              </span>
            )}
          </td>
          <td className="p-3 text-center space-x-2 whitespace-nowrap">
            <button
              onClick={() => {
                setRole(user.role || 'sales');
                setCheckedPerms(parsePermissions(user.permissions));
                setReceiveLeads(user.receiveLeads === 1);
                setIsEditing(true);
              }}
              className="bg-amber-500 text-white px-3 py-1 rounded text-xs hover:bg-amber-600"
            >
              Edit
            </button>
            <form action={deleteUser.bind(null, user.id)} className="inline">
              <button
                type="submit"
                className="bg-red-500 text-white px-3 py-1 rounded text-xs hover:bg-red-600"
              >
                Delete
              </button>
            </form>
          </td>
        </>
      ) : (
        <td colSpan={7} className="p-4 bg-gray-50">
          <form
            action={async (formData) => {
              await updateUser(user.id, formData);
              setIsEditing(false);
            }}
            className="space-y-3 text-left"
          >
            {/* Row 1: Basic Info + Role + Password */}
            <div className="grid grid-cols-1 md:grid-cols-6 gap-2 items-center">
              <input
                name="name"
                defaultValue={user.name}
                placeholder="Name"
                className="border text-black p-1.5 rounded text-sm bg-white"
                required
              />
              <input
                type="email"
                value={user.email?.toLowerCase()}
                disabled
                className="border p-1.5 rounded text-sm bg-gray-100 text-gray-500 cursor-not-allowed lowercase"
              />
              <input
                name="phone"
                defaultValue={user.phone}
                placeholder="Phone"
                className="border p-1.5 text-black rounded text-sm bg-white"
                required
              />
              <input
                name="country"
                defaultValue={user.country}
                placeholder="Country"
                className="border p-1.5 rounded text-black text-sm bg-white"
                required
              />
              <select
                name="role"
                value={role}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="border p-1.5 rounded text-black text-sm bg-white"
              >
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="sales">Sales</option>
                <option value="viewer">Viewer</option>
              </select>

              <div className="relative flex items-center w-full">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  defaultValue={user.password}
                  placeholder="Password"
                  className="border p-1.5 text-black rounded text-sm w-full pr-12 bg-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 text-xs text-blue-600 font-semibold hover:underline"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* Row 2: Lead Distribution Toggle */}
            <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 p-2 rounded">
              <input
                id={`edit-receive-${user.id}`}
                name="receiveLeads"
                type="checkbox"
                checked={receiveLeads}
                onChange={(e) => setReceiveLeads(e.target.checked)}
                className="h-4 w-4"
              />
              <label
                htmlFor={`edit-receive-${user.id}`}
                className="text-xs font-medium text-gray-800 cursor-pointer"
              >
                Receive Leads in Distribution (Lead distribute karte waqt is user ko lead mile)
              </label>
            </div>

            {/* Row 3: Granular Permissions */}
            <div className="border p-2.5 rounded bg-white">
              <p className="text-xs font-semibold text-gray-600 mb-1.5">Permissions:</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {ALL_PERMISSIONS.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      name="permissions"
                      value={item.key}
                      checked={checkedPerms.includes(item.key)}
                      onChange={() => togglePermission(item.key)}
                      className="h-3.5 w-3.5"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Row 4: Save / Cancel Buttons */}
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                className="bg-green-600 text-white px-4 py-1.5 rounded text-xs hover:bg-green-700"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="bg-gray-400 text-white px-4 py-1.5 rounded text-xs hover:bg-gray-500"
              >
                Cancel
              </button>
            </div>
          </form>
        </td>
      )}
    </tr>
  );
}