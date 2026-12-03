import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Download, Plus, Search, Trash2, Truck } from 'lucide-react';
import {
  CATEGORY_META,
  formatMoney,
  formatQty,
  type CurrencyCode,
  type MaterialCategory,
  type OrderRecord,
  type OrderStatus,
  type Worker,
} from '../types';

interface OrdersViewProps {
  orders: OrderRecord[];
  workers: Worker[];
  currency: CurrencyCode;
  loading: boolean;
  initialWorkerFilter?: string;
  onClearWorkerFilter: () => void;
  onOpenLogOrder: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onRequestDeleteOrder: (order: OrderRecord) => void;
}

const CATEGORIES: Array<'all' | MaterialCategory> = ['all', 'cement', 'sand', 'gravel', 'bricks', 'waterproofing'];

function csvSafe(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function StatusIcon({ status }: { status: OrderStatus }) {
  if (status === 'Delivered') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />;
  if (status === 'Dispatched') return <Truck className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />;
  return <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
}

export function OrdersView({
  orders,
  workers,
  currency,
  loading,
  initialWorkerFilter = 'all',
  onClearWorkerFilter,
  onOpenLogOrder,
  onUpdateStatus,
  onRequestDeleteOrder,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MaterialCategory>('all');
  const [workerFilter, setWorkerFilter] = useState<string>(initialWorkerFilter || 'all');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const activeWorkerFilter = initialWorkerFilter !== 'all' ? initialWorkerFilter : workerFilter;

  const uniqueWorkerNames = useMemo(() => {
    const names = new Set<string>(workers.map((w) => w.name));
    for (const o of orders) names.add(o.workerName);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [workers, orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (categoryFilter !== 'all' && order.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (
        activeWorkerFilter !== 'all' &&
        order.workerName.toLowerCase() !== activeWorkerFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.materialName.toLowerCase().includes(q) ||
        order.brand.toLowerCase().includes(q) ||
        order.workerName.toLowerCase().includes(q) ||
        order.customerSite.toLowerCase().includes(q) ||
        order.notes.toLowerCase().includes(q)
      );
    });
  }, [orders, categoryFilter, statusFilter, activeWorkerFilter, search]);

  const filteredTotal = filteredOrders.reduce((acc, o) => acc + o.totalAmount, 0);

  function handleExportCsv() {
    const headers = [
      'Order ID',
      'Date',
      'Category',
      'Brand',
      'Material',
      'Quantity',
      'Unit',
      'Rate',
      'Total Amount',
      'Worker Name',
      'Customer / Site',
      'Status',
      'Notes',
    ];
    const rows = filteredOrders.map((o) =>
      [
        csvSafe(o.id),
        csvSafe(o.orderDate),
        csvSafe(CATEGORY_META[o.category].shortLabel),
        csvSafe(o.brand),
        csvSafe(o.materialName),
        csvSafe(o.quantity),
        csvSafe(o.unit),
        csvSafe(o.rate),
        csvSafe(o.totalAmount),
        csvSafe(o.workerName),
        csvSafe(o.customerSite),
        csvSafe(o.status),
        csvSafe(o.notes),
      ].join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stoneledger-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    try {
      await onUpdateStatus(orderId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#141413]">Order &amp; Dispatch Ledger</h1>
          <p className="text-sm text-stone-500 mt-1">
            Track material rates, total billing, assigned workers, and delete entries anytime
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
            className="h-10 px-3.5 inline-flex items-center gap-2 text-xs font-medium text-stone-700 bg-white border border-[#E5E5E0] hover:border-stone-400 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOpenLogOrder}
            className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Order
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#E5E5E0] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by order ID, cement brand, site, or worker name..."
              className="w-full h-10 pl-10 pr-3.5 text-sm bg-stone-50 border border-stone-200 rounded-lg text-[#141413] placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-[#141413]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <select
              aria-label="Filter by worker"
              value={activeWorkerFilter}
              onChange={(e) => {
                onClearWorkerFilter();
                setWorkerFilter(e.target.value);
              }}
              className="h-10 px-3 text-xs font-medium bg-stone-50 border border-stone-200 rounded-lg text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="all">All Workers</option>
              {uniqueWorkerNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
              className="h-10 px-3 text-xs font-medium bg-stone-50 border border-stone-200 rounded-lg text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Delivered">Delivered</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg overflow-x-auto max-w-full">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-stone-600 hover:text-[#141413]'
                }`}
              >
                {cat === 'all' ? 'All Materials' : CATEGORY_META[cat].shortLabel}
              </button>
            ))}
          </div>

          <div className="text-xs text-stone-500 font-mono tabular-nums">
            {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'} ·{' '}
            <span className="font-semibold text-[#141413]">{formatMoney(filteredTotal, currency)}</span>
          </div>
        </div>
      </div>

      {/* Table / Empty / Loading */}
      <div className="bg-white border border-[#E5E5E0] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 bg-stone-100 rounded-lg" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#141413]">
              {orders.length === 0 ? 'No orders logged yet' : 'No matching orders found'}
            </p>
            <p className="text-xs text-stone-500 mt-1">
              {orders.length === 0
                ? 'Start logging cement, sand, gravel, brick, or waterproofing dispatches with rates and worker names.'
                : 'Adjust your search query or clear category and worker filters.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              {(search || categoryFilter !== 'all' || activeWorkerFilter !== 'all' || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setWorkerFilter('all');
                    setStatusFilter('all');
                    onClearWorkerFilter();
                  }}
                  className="h-10 px-4 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenLogOrder}
                className="h-10 px-4 text-xs font-medium text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap"
              >
                Log Order
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-xs font-medium text-stone-500 bg-stone-50/70">
                    <th className="py-3 px-4">Order &amp; Date</th>
                    <th className="py-3 px-4">Material &amp; Company</th>
                    <th className="py-3 px-4">Customer / Site</th>
                    <th className="py-3 px-4">Worker / Labourer</th>
                    <th className="py-3 px-4 text-right">Qty</th>
                    <th className="py-3 px-4 text-right">Rate</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-medium text-[#141413]">{order.id}</div>
                        <div className="text-xs font-mono tabular-nums text-stone-500">{order.orderDate}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#141413]">
                          {order.brand} <span className="text-stone-400 font-normal">·</span>{' '}
                          <span className="text-stone-700 font-normal">{CATEGORY_META[order.category].shortLabel}</span>
                        </div>
                        <div className="text-xs text-stone-500 truncate max-w-[220px]">{order.materialName}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm text-[#141413] truncate max-w-[180px]">{order.customerSite}</div>
                        {order.notes && (
                          <div className="text-xs text-stone-500 truncate max-w-[180px]">{order.notes}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            onClearWorkerFilter();
                            setWorkerFilter(order.workerName);
                          }}
                          className="text-xs font-medium text-[#141413] hover:text-[#C2410C] hover:underline"
                        >
                          {order.workerName}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-stone-700 whitespace-nowrap">
                        {formatQty(order.quantity)} {order.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-stone-600 whitespace-nowrap">
                        {formatMoney(order.rate, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#141413] whitespace-nowrap">
                        {formatMoney(order.totalAmount, currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <StatusIcon status={order.status} />
                          <select
                            aria-label={`Change status for order ${order.id}`}
                            disabled={updatingId === order.id}
                            value={order.status}
                            onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                            className="text-xs font-medium bg-transparent text-[#141413] py-1 pr-1 focus:outline-none cursor-pointer"
                          >
                            <option value="Pending">Pending</option>
                            <option value="Dispatched">Dispatched</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRequestDeleteOrder(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                          aria-label={`Delete order ${order.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-stone-100">
              {filteredOrders.map((order) => (
                <div key={order.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-stone-500">
                        {order.id} · {order.orderDate} · {CATEGORY_META[order.category].shortLabel}
                      </div>
                      <h3 className="text-sm font-semibold text-[#141413] mt-0.5">
                        {order.brand} — {order.materialName}
                      </h3>
                      <p className="text-xs text-stone-600 mt-0.5">{order.customerSite}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteOrder(order)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg -mr-2 shrink-0"
                      aria-label={`Delete order ${order.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-stone-50 rounded-lg text-xs">
                    <div>
                      <div className="text-stone-500">Quantity</div>
                      <div className="font-mono tabular-nums font-medium text-[#141413] mt-0.5">
                        {formatQty(order.quantity)} {order.unit}
                      </div>
                    </div>
                    <div>
                      <div className="text-stone-500">Rate</div>
                      <div className="font-mono tabular-nums font-medium text-[#141413] mt-0.5">
                        {formatMoney(order.rate, currency)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-stone-500">Total</div>
                      <div className="font-mono tabular-nums font-semibold text-[#141413] mt-0.5">
                        {formatMoney(order.totalAmount, currency)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-stone-600 truncate">
                      Worker: <strong className="font-medium text-[#141413]">{order.workerName}</strong>
                    </span>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <StatusIcon status={order.status} />
                      <select
                        aria-label={`Change status for order ${order.id}`}
                        disabled={updatingId === order.id}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className="h-9 text-xs font-medium bg-stone-50 border border-stone-200 rounded-md px-2 text-[#141413]"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Dispatched">Dispatched</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
