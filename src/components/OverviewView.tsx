import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock, Plus, Trash2, Truck } from 'lucide-react';
import {
  CATEGORY_META,
  formatMoney,
  formatQty,
  type AppTab,
  type CurrencyCode,
  type InventoryItem,
  type MaterialCategory,
  type OrderRecord,
  type OrderStatus,
  type Worker,
} from '../types';
import { MaterialImage } from './MaterialImage';

interface OverviewViewProps {
  inventory: InventoryItem[];
  orders: OrderRecord[];
  workers: Worker[];
  currency: CurrencyCode;
  loading: boolean;
  onNavigate: (tab: AppTab) => void;
  onSelectInventoryCategory: (cat: MaterialCategory) => void;
  onOpenLogOrder: (cat?: MaterialCategory, itemId?: string) => void;
  onRequestDeleteOrder: (order: OrderRecord) => void;
  onSelectWorkerFilter: (workerName: string) => void;
}

const CATEGORIES: MaterialCategory[] = ['cement', 'sand', 'gravel', 'bricks', 'waterproofing'];

function StatusIndicator({ status }: { status: OrderStatus }) {
  if (status === 'Delivered') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Delivered
      </span>
    );
  }
  if (status === 'Dispatched') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2410C] whitespace-nowrap">
        <Truck className="w-3.5 h-3.5 shrink-0" />
        Dispatched
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pending
    </span>
  );
}

export function OverviewView({
  inventory,
  orders,
  workers,
  currency,
  loading,
  onNavigate,
  onSelectInventoryCategory,
  onOpenLogOrder,
  onRequestDeleteOrder,
  onSelectWorkerFilter,
}: OverviewViewProps) {
  const totalOrderValue = orders.reduce((acc, o) => acc + o.totalAmount, 0);
  const lowStockItems = inventory.filter((item) => item.quantity <= item.reorderLevel);
  const today = new Date().toISOString().slice(0, 10);
  const todayOrders = orders.filter((o) => o.orderDate === today);

  const workerLeaderboard = workers
    .map((w) => {
      const handled = orders.filter(
        (o) => o.workerName.toLowerCase() === w.name.toLowerCase()
      );
      const value = handled.reduce((sum, o) => sum + o.totalAmount, 0);
      return {
        ...w,
        orderCount: handled.length,
        totalValue: value,
      };
    })
    .sort((a, b) => b.orderCount - a.orderCount || b.totalValue - a.totalValue)
    .slice(0, 5);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-[#E5E5E0] rounded-xl" />
          ))}
        </div>
        <div className="h-56 bg-white border border-[#E5E5E0] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI Metric Strip */}
      <section aria-label="Yard summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="text-xs font-medium text-stone-500">Logged Orders</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#141413]">
              {orders.length}
            </span>
            <span className="text-xs font-mono tabular-nums text-stone-500">
              {todayOrders.length} today
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="text-xs font-medium text-stone-500">Total Ledger Value</div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#141413] truncate">
            {formatMoney(totalOrderValue, currency)}
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="text-xs font-medium text-stone-500">Stocked Materials</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#141413]">
              {inventory.length}
            </span>
            <span className="text-xs text-stone-500">5 categories</span>
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="text-xs font-medium text-stone-500">Low-Stock Alerts</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums ${
                lowStockItems.length > 0 ? 'text-amber-700' : 'text-[#141413]'
              }`}
            >
              {lowStockItems.length}
            </span>
            {lowStockItems.length > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Review
              </button>
            ) : (
              <span className="text-xs text-emerald-700">Nominal</span>
            )}
          </div>
        </div>
      </section>

      {/* Material Stock Snapshot */}
      <section aria-labelledby="material-stock-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="material-stock-heading" className="text-lg font-semibold text-[#141413]">
              Yard Material Categories
            </h2>
            <p className="text-sm text-stone-500">
              Live inventory across cement companies, aggregates, bricks, and waterproofing
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#141413] hover:text-[#C2410C] transition-colors whitespace-nowrap shrink-0"
          >
            Manage Stock
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const items = inventory.filter((i) => i.category === cat);
            const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
            const lowCount = items.filter((i) => i.quantity <= i.reorderLevel).length;
            const unit = items[0]?.unit || meta.defaultUnit;

            return (
              <div
                key={cat}
                className="group bg-white border border-[#E5E5E0] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-stone-400"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#E5E5E0]">
                    <MaterialImage
                      src={meta.imageUrl}
                      alt={meta.label}
                      label={meta.shortLabel}
                      className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                      <span>{items.length} {items.length === 1 ? 'variant' : 'variants'}</span>
                      {lowCount > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <AlertTriangle className="w-3 h-3" />
                          {lowCount} low
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#141413]">{meta.label}</h3>
                    <div className="mt-2 text-lg font-mono font-semibold tabular-nums text-[#141413]">
                      {formatQty(totalQty)}{' '}
                      <span className="text-xs font-normal font-sans text-stone-500">{unit}</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => onSelectInventoryCategory(cat)}
                    className="text-xs font-medium text-stone-600 hover:text-[#141413] py-1.5 whitespace-nowrap"
                  >
                    View Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLogOrder(cat)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] hover:text-[#9A3412] py-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Order
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Split: Recent Orders Ledger + Worker Output */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white border border-[#E5E5E0] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E5E0]">
            <div>
              <h2 className="text-base font-semibold text-[#141413]">Recent Dispatch Orders</h2>
              <p className="text-xs text-stone-500 mt-0.5">Latest entries with rates &amp; assigned workers</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#141413] hover:text-[#C2410C] whitespace-nowrap shrink-0"
            >
              All Orders
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-stone-600">No orders logged yet.</p>
              <button
                type="button"
                onClick={() => onOpenLogOrder()}
                className="mt-4 h-10 px-4 text-sm font-medium text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap"
              >
                Log First Order
              </button>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-stone-500 bg-stone-50/70">
                      <th className="py-2.5 px-4">Order</th>
                      <th className="py-2.5 px-4">Material &amp; Brand</th>
                      <th className="py-2.5 px-4">Worker</th>
                      <th className="py-2.5 px-4 text-right">Qty</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-sm">
                    {orders.slice(0, 6).map((order) => (
                      <tr key={order.id} className="hover:bg-stone-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs font-medium text-[#141413]">{order.id}</div>
                          <div className="text-xs text-stone-500 truncate max-w-[140px]">{order.customerSite}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#141413] truncate max-w-[190px]">
                            {order.brand}
                          </div>
                          <div className="text-xs text-stone-500 truncate max-w-[190px]">
                            {order.materialName}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectWorkerFilter(order.workerName)}
                            className="text-xs font-medium text-[#141413] hover:text-[#C2410C] hover:underline whitespace-nowrap"
                          >
                            {order.workerName}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-stone-700 whitespace-nowrap">
                          {formatQty(order.quantity)} {order.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#141413] whitespace-nowrap">
                          {formatMoney(order.totalAmount, currency)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusIndicator status={order.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onRequestDeleteOrder(order)}
                            className="p-2 text-stone-400 hover:text-red-600 rounded-lg transition-colors"
                            aria-label={`Delete order ${order.id}`}
                            title="Delete order"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden divide-y divide-stone-100">
                {orders.slice(0, 5).map((order) => (
                  <div key={order.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono text-stone-500">
                          {order.id} · {order.orderDate}
                        </div>
                        <div className="text-sm font-semibold text-[#141413] mt-0.5">
                          {order.brand} · {order.materialName}
                        </div>
                        <div className="text-xs text-stone-500">{order.customerSite}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteOrder(order)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 text-stone-400 hover:text-red-600"
                        aria-label={`Delete order ${order.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-stone-600">
                        Worker: <strong className="font-medium text-[#141413]">{order.workerName}</strong>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#141413]">
                        {formatQty(order.quantity)} {order.unit} · {formatMoney(order.totalAmount, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Worker Output Panel */}
        <div className="bg-white border border-[#E5E5E0] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E5E0]">
            <div>
              <h2 className="text-base font-semibold text-[#141413]">Worker &amp; Labourer Tally</h2>
              <p className="text-xs text-stone-500 mt-0.5">Orders completed by crew member</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#141413] hover:text-[#C2410C] whitespace-nowrap shrink-0"
            >
              Roster
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {workerLeaderboard.length === 0 ? (
              <div className="p-6 text-sm text-stone-500 text-center">No workers registered yet.</div>
            ) : (
              workerLeaderboard.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWorkerFilter(w.name)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-stone-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#141413] truncate">{w.name}</div>
                    <div className="text-xs text-stone-500 truncate">{w.role}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-semibold tabular-nums text-[#141413]">
                      {w.orderCount} {w.orderCount === 1 ? 'order' : 'orders'}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-stone-500">
                      {formatMoney(w.totalValue, currency)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
