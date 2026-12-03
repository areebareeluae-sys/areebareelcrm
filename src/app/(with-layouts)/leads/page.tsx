import {
  getActiveSalesStaff,
  getScopedCustomerHistory,
  getScopedLeadDashboardData,
  saveScopedLead,
} from '@/lib/lead-server-actions';
import ClientLeadPage from './ClientLeadPage';

export default async function LeadManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; search?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const searchQuery = resolvedSearchParams.search || '';
  const selectedCustomerId = resolvedSearchParams.customerId || '';

  const [{ allCustomers, dueLeads, isAdmin }, { salesUsers }] =
    await Promise.all([
      getScopedLeadDashboardData(searchQuery),
      getActiveSalesStaff(),
    ]);

  const selectedCustomer =
    allCustomers.find((c) => c.id === selectedCustomerId) || null;

  const history = selectedCustomer
    ? await getScopedCustomerHistory(selectedCustomer.id)
    : [];

  return (
    <ClientLeadPage
      allCustomers={allCustomers}
      dueLeads={dueLeads}
      selectedCustomerId={selectedCustomer ? selectedCustomer.id : ''}
      selectedCustomer={selectedCustomer}
      history={history}
      searchQuery={searchQuery}
      saveLeadAction={saveScopedLead}
      isAdmin={isAdmin}
      salesUsers={salesUsers}
    />
  );
}