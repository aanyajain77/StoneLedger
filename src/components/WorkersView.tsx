import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUpRight, Plus, Trash2, User } from 'lucide-react';
import {
  CATEGORY_META,
  formatMoney,
  formatQty,
  type CurrencyCode,
  type OrderRecord,
  type Worker,
} from '../types';

interface WorkersViewProps {
  workers: Worker[];
  orders: OrderRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onAddWorker: (name: string, role: string) => Promise<void>;
  onDeleteWorker: (workerId: string) => Promise<void>;
  onInspectWorkerOrders: (workerName: string) => void;
  onRequestDeleteOrder: (order: OrderRecord) => void;
}

export function WorkersView({
  workers,
  orders,
  currency,
  loading,
  onAddWorker,
  onDeleteWorker,
  onInspectWorkerOrders,
  onRequestDeleteOrder,
}: WorkersViewProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Loader & Dispatch');
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const workerStats = useMemo(() => {
    const namesMap = new Map<string, { worker?: Worker; orders: OrderRecord[] }>();
    for (const w of workers) {
      namesMap.set(w.name.toLowerCase(), { worker: w, orders: [] });
    }
    for (const o of orders) {
      const key = o.workerName.toLowerCase();
      const entry = namesMap.get(key);
      if (entry) {
        entry.orders.push(o);
      } else {
        namesMap.set(key, { orders: [o] });
      }
    }
    return Array.from(namesMap.values())
      .map((entry) => {
        const displayName = entry.worker?.name || entry.orders[0]?.workerName || 'Unknown';
        const totalValue = entry.orders.reduce((s, o) => s + o.totalAmount, 0);
        const deliveredCount = entry.orders.filter((o) => o.status === 'Delivered').length;
        return {
          id: entry.worker?.id || null,
          name: displayName,
          role: entry.worker?.role || 'Field Worker',
          orders: entry.orders,
          totalValue,
          deliveredCount,
        };
      })
      .sort((a, b) => b.orders.length - a.orders.length || a.name.localeCompare(b.name));
  }, [workers, orders]);

  const activeDetails = useMemo(() => {
    if (!selectedWorker) return workerStats[0] || null;
    return workerStats.find((w) => w.name === selectedWorker) || workerStats[0] || null;
  }, [workerStats, selectedWorker]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter the worker or labourer name.');
      return;
    }
    setSubmitting(true);
    try {
      await onAddWorker(name.trim(), role.trim() || 'Yard Worker');
      setSelectedWorker(name.trim());
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add worker.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#141413]">Workers &amp; Labourers</h1>
        <p className="text-sm text-stone-500 mt-1">
          Track exactly which worker or labourer completed each dispatch and their handled volume
        </p>
      </div>

      {/* Quick Add Worker Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E5E5E0] rounded-xl p-4 sm:p-5 space-y-3"
      >
        <div className="text-xs font-semibold text-[#141413]">Register Worker / Labourer</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name (e.g. Vikram Singh)"
            className="h-10 px-3 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#141413]"
          />
          <input
            type="text"
            maxLength={40}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role (e.g. Loader, Tipper Driver)"
            className="h-10 px-3 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#141413]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-[#141413] hover:bg-stone-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {submitting ? 'Adding...' : 'Add Worker'}
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </form>

      {loading ? (
        <div className="h-48 bg-white border border-[#E5E5E0] rounded-xl animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Worker Directory */}
          <div className="bg-white border border-[#E5E5E0] rounded-xl overflow-hidden divide-y divide-stone-100">
            <div className="px-5 py-3.5 bg-stone-50/70 border-b border-[#E5E5E0] text-xs font-medium text-stone-500">
              Crew Roster ({workerStats.length})
            </div>
            {workerStats.length === 0 ? (
              <div className="p-6 text-sm text-stone-500 text-center">No workers added yet.</div>
            ) : (
              workerStats.map((w) => {
                const isActive = activeDetails?.name === w.name;
                return (
                  <div
                    key={w.name}
                    className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
                      isActive ? 'bg-stone-100/80' : 'hover:bg-stone-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedWorker(w.name)}
                      className="flex-1 text-left min-w-0 flex items-center gap-3 py-1"
                    >
                      <div className="w-8 h-8 rounded-lg bg-stone-200/70 flex items-center justify-center text-stone-700 shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#141413] truncate">{w.name}</div>
                        <div className="text-xs text-stone-500 truncate">
                          {w.role} · <span className="font-mono tabular-nums">{w.orders.length}</span> orders
                        </div>
                      </div>
                    </button>
                    {w.id && (
                      <button
                        type="button"
                        onClick={() => onDeleteWorker(w.id!)}
                        className="p-2 text-stone-400 hover:text-red-600 rounded-lg shrink-0"
                        aria-label={`Remove worker ${w.name}`}
                        title="Remove from roster"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Selected Worker Order Breakdown */}
          <div className="lg:col-span-2 bg-white border border-[#E5E5E0] rounded-xl overflow-hidden">
            {!activeDetails ? (
              <div className="p-10 text-center text-sm text-stone-500">
                Select a worker to inspect their completed orders.
              </div>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-[#E5E5E0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#141413]">{activeDetails.name}</h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {activeDetails.role} · {activeDetails.orders.length} total orders ({activeDetails.deliveredCount}{' '}
                      delivered) ·{' '}
                      <span className="font-mono tabular-nums font-medium text-[#141413]">
                        {formatMoney(activeDetails.totalValue, currency)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectWorkerOrders(activeDetails.name)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] hover:underline whitespace-nowrap shrink-0"
                  >
                    Filter in Order Ledger
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {activeDetails.orders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-stone-500">
                    No orders assigned to {activeDetails.name} yet.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {activeDetails.orders.map((order) => (
                      <div
                        key={order.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-stone-50/70"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-stone-500">
                            {order.id} · {order.orderDate} · {order.status}
                          </div>
                          <div className="text-sm font-medium text-[#141413] mt-0.5 truncate">
                            {order.brand} {order.materialName} ({CATEGORY_META[order.category].shortLabel})
                          </div>
                          <div className="text-xs text-stone-500 truncate">{order.customerSite}</div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-xs font-mono tabular-nums text-stone-700">
                              {formatQty(order.quantity)} {order.unit} × {formatMoney(order.rate, currency)}
                            </div>
                            <div className="text-sm font-mono font-semibold tabular-nums text-[#141413]">
                              {formatMoney(order.totalAmount, currency)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteOrder(order)}
                            className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                            aria-label={`Delete order ${order.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
