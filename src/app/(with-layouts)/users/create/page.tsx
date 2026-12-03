import { getUsers, addUser, deleteUser, updateUser } from '@/lib/user-actions';
import AddUserForm from './AddUserForm';
import UserTableManager from './UserTableManager';

export default async function UsersPage() {
  const allUsers = await getUsers();

  return (
    <div className="p-8 max-w-6xl mx-auto text-black text-center space-y-8">
      <h1 className="text-2xl font-bold">User Management Dashboard</h1>

      {/* Add User Form with Role, Permissions & Lead Distribution */}
      <AddUserForm addUser={addUser} />

      {/* Search & Users Table Manager */}
      <UserTableManager
        initialUsers={allUsers}
        updateUser={updateUser}
        deleteUser={deleteUser}
      />
    </div>
  );
}