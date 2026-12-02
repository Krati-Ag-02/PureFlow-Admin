// Pure functions: easy to test, and the dashboard never shows hardcoded numbers.
export const PENDING_ORDER = ['placed', 'confirmed', 'packed', 'shipped'];

export function computeStats({ orders = [], users = [], applications = [], services = [] }) {
  return {
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => PENDING_ORDER.includes(o.status)).length,
    completedOrders: orders.filter((o) => o.status === 'delivered').length,
    totalCustomers: users.filter((u) => u.role === 'customer').length,
    pendingDealers: applications.filter((a) => a.status === 'pending').length,
    totalServices: services.length,
    revenue: orders.filter((o) => o.status === 'delivered').reduce((n, o) => n + (o.total || 0), 0),
  };
}

export const ORDER_STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
export const SERVICE_STATUSES = ['requested', 'scheduled', 'in-progress', 'completed', 'cancelled'];
