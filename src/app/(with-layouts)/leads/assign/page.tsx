import { redirect } from 'next/navigation';
import { getUnassignedLeadsAndSales } from '@/lib/lead-server-actions';
import AutoAssignClient from './AutoAssignClient';

export default async function AutoAssignLeadsPage() {
  const { authorized, unassignedLeads, salesUsers } =
    await getUnassignedLeadsAndSales();

  if (!authorized) {
    redirect('/dashboard?accessDenied=1');
  }

  return (
    <AutoAssignClient
      unassignedLeads={unassignedLeads}
      salesUsers={salesUsers}
    />
  );
}