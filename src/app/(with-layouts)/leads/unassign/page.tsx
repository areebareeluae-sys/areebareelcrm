import { redirect } from 'next/navigation';
import { getAssignedLeadsAndSales } from '@/lib/lead-server-actions';
import ReassignClient from './ReassignLeadsClient';

export default async function ReassignLeadsPage() {
  const { authorized, assignedLeads, salesUsers } =
    await getAssignedLeadsAndSales();

  if (!authorized) {
    redirect('/dashboard?accessDenied=1');
  }

  return (
    <ReassignClient
      assignedLeads={assignedLeads}
      salesUsers={salesUsers}
    />
  );
}