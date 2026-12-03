/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Lock, LockOpen, Plus } from 'lucide-react';
import { AuthGateModal } from './components/AuthGateModal';
import { DeleteOrderDialog } from './components/DeleteOrderDialog';
import { InventoryView } from './components/InventoryView';
import { LogOrderModal, type NewOrderPayload } from './components/LogOrderModal';
import { OrdersView } from './components/OrdersView';
import { OverviewView } from './components/OverviewView';
import { WorkersView } from './components/WorkersView';
import type {
  AppTab,
  AuthState,
  CurrencyCode,
  InventoryItem,
  MaterialCategory,
  OrderRecord,
  OrderStatus,
  Worker,
  YardSettings,
  YardSnapshot,
} from './types';

const NAV_TABS: { id: AppTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'Orders' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'workers', label: 'Workers' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [settings, setSettings] = useState<YardSettings>({
    businessName: 'Stoneledger Yard',
    currency: 'INR',
  });
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [auth, setAuth] = useState<AuthState>({
    configured: false,
    isEnvPasscode: false,
    authenticated: false,
  });

  // Bearer token held strictly in React memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authHint, setAuthHint] = useState<string | undefined>(undefined);
  const [pendingAction, setPendingAction] = useState<((tokenOverride?: string) => void) | null>(null);

  // Filters & Modals
  const [inventoryCategory, setInventoryCategory] = useState<'all' | MaterialCategory>('all');
  const [ordersWorkerFilter, setOrdersWorkerFilter] = useState<string>('all');
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logPreselectCat, setLogPreselectCat] = useState<MaterialCategory | undefined>(undefined);
  const [logPreselectItemId, setLogPreselectItemId] = useState<string | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<OrderRecord | null>(null);

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showNotice = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const fetchState = useCallback(async (token?: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/state', { headers });
      if (!res.ok) throw new Error('Unable to load yard ledger');
      const data = (await res.json()) as YardSnapshot;
      setSettings(data.settings);
      setInventory(data.inventory);
      setWorkers(data.workers);
      setOrders(data.orders);
      setAuth(data.auth);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState(authToken);
  }, [fetchState, authToken]);

  const requireUnlocked = useCallback(
    (hint: string, action: (tokenOverride?: string) => void) => {
      if (authToken) {
        action(authToken);
        return;
      }
      setAuthHint(hint);
      setPendingAction(() => action);
      setAuthModalOpen(true);
    },
    [authToken]
  );

  const authedFetch = useCallback(
    async (url: string, init: RequestInit, tokenOverride?: string) => {
      const token = tokenOverride || authToken;
      if (!token) throw new Error('Owner unlock required.');
      const res = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init.headers || {}),
        },
      });
      const data = await res.json();
      if (res.status === 401) {
        setAuthToken(null);
        setAuth((prev) => ({ ...prev, authenticated: false }));
        throw new Error(data.error || 'Session expired. Please unlock again.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Request failed.');
      }
      return data;
    },
    [authToken]
  );

  function handleOpenLogOrder(cat?: MaterialCategory, itemId?: string) {
    requireUnlocked('log a new order', () => {
      setLogPreselectCat(cat);
      setLogPreselectItemId(itemId || null);
      setLogModalOpen(true);
    });
  }

  async function handleCreateOrder(payload: NewOrderPayload) {
    const data = await authedFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setOrders(data.orders);
    setInventory(data.inventory);
    setWorkers(data.workers);
    showNotice('ok', `Order ${data.order.id} logged (${data.order.workerName}).`);
  }

  async function handleUpdateOrderStatus(orderId: string, status: OrderStatus) {
    requireUnlocked('update order status', async (tokenOverride) => {
      try {
        const data = await authedFetch(
          `/api/orders/${encodeURIComponent(orderId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          },
          tokenOverride
        );
        setOrders(data.orders);
        showNotice('ok', `${orderId} marked ${status}.`);
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Unable to update status.');
      }
    });
  }

  function handleRequestDeleteOrder(order: OrderRecord) {
    requireUnlocked(`delete order ${order.id}`, () => {
      setOrderToDelete(order);
    });
  }

  async function handleConfirmDeleteOrder(orderId: string, restoreStock: boolean) {
    try {
      const data = await authedFetch(
        `/api/orders/${encodeURIComponent(orderId)}?restoreStock=${restoreStock ? 'true' : 'false'}`,
        { method: 'DELETE' }
      );
      setOrders(data.orders);
      setInventory(data.inventory);
      showNotice('ok', `Order ${orderId} deleted.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Unable to delete order.');
    }
  }

  async function handleAdjustStock(itemId: string, delta: number) {
    requireUnlocked('adjust yard stock', async (tokenOverride) => {
      try {
        const data = await authedFetch(
          `/api/inventory/${encodeURIComponent(itemId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ restockDelta: delta }),
          },
          tokenOverride
        );
        setInventory(data.inventory);
        showNotice('ok', `Stock updated for ${data.item.brand}.`);
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Unable to adjust stock.');
      }
    });
  }

  async function handleUpdateRate(itemId: string, nextRate: number) {
    requireUnlocked('update material rate', async (tokenOverride) => {
      try {
        const data = await authedFetch(
          `/api/inventory/${encodeURIComponent(itemId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ defaultRate: nextRate }),
          },
          tokenOverride
        );
        setInventory(data.inventory);
        showNotice('ok', `Standard rate updated for ${data.item.brand}.`);
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Unable to update rate.');
      }
    });
  }

  async function handleAddInventoryItem(payload: {
    category: MaterialCategory;
    name: string;
    brand: string;
    unit: string;
    quantity: number;
    reorderLevel: number;
    defaultRate: number;
  }) {
    if (!authToken) {
      requireUnlocked('add a new material', () => {
        showNotice('ok', 'Unlocked. Please submit the material form again.');
      });
      throw new Error('Please unlock owner access first.');
    }
    const data = await authedFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setInventory(data.inventory);
    showNotice('ok', `Added ${data.item.brand} ${data.item.name}.`);
  }

  async function handleDeleteInventoryItem(itemId: string) {
    requireUnlocked('remove material SKU', async (tokenOverride) => {
      try {
        const data = await authedFetch(
          `/api/inventory/${encodeURIComponent(itemId)}`,
          { method: 'DELETE' },
          tokenOverride
        );
        setInventory(data.inventory);
        showNotice('ok', 'Material item removed.');
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Unable to remove item.');
      }
    });
  }

  async function handleAddWorker(name: string, role: string) {
    if (!authToken) {
      requireUnlocked('add a worker', () => {
        showNotice('ok', 'Unlocked. Click Add Worker to save.');
      });
      throw new Error('Please unlock owner access first.');
    }
    const data = await authedFetch('/api/workers', {
      method: 'POST',
      body: JSON.stringify({ name, role }),
    });
    setWorkers(data.workers);
    showNotice('ok', `Worker ${data.worker.name} registered.`);
  }

  async function handleDeleteWorker(workerId: string) {
    requireUnlocked('remove worker from roster', async (tokenOverride) => {
      try {
        const data = await authedFetch(
          `/api/workers/${encodeURIComponent(workerId)}`,
          { method: 'DELETE' },
          tokenOverride
        );
        setWorkers(data.workers);
        showNotice('ok', 'Worker removed from roster.');
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Unable to remove worker.');
      }
    });
  }

  async function handleCurrencyChange(currency: CurrencyCode) {
    requireUnlocked('change display currency', async (tokenOverride) => {
      try {
        const data = await authedFetch(
          '/api/settings',
          {
            method: 'PATCH',
            body: JSON.stringify({ currency }),
          },
          tokenOverride
        );
        setSettings(data.settings);
        showNotice('ok', `Currency updated to ${currency}.`);
      } catch (err) {
        showNotice('err', err instanceof Error ? err.message : 'Unable to update currency.');
      }
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#141413]">
      {/* Top Bar Contract: Zone 1 (Wordmark) — Zone 2 (4 Nav Links) — Zone 3 (1 Primary Action) */}
      <header className="bg-white border-b border-[#E5E5E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-lg font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C2410C]"
          >
            Stoneledger
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#C2410C] text-[#141413]'
                      : 'border-transparent text-stone-500 hover:text-[#141413]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleOpenLogOrder()}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#141413] hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Order
            </button>
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-stone-100 px-4 flex items-center gap-1 overflow-x-auto"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#C2410C] text-[#141413]'
                    : 'border-transparent text-stone-500'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Workspace Sub-Toolbar (Currency & Owner Lock Controls) */}
      <div className="bg-white/60 border-b border-[#E5E5E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-stone-500">
            <span className="font-medium text-[#141413]">{settings.businessName}</span>
            <span className="mx-2 text-stone-300">/</span>
            <span>Cement, Sand, Gravel, Bricks &amp; Waterproofing Ledger</span>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-stone-500">
              <span>Currency</span>
              <select
                aria-label="Select currency"
                value={settings.currency}
                onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="h-7 px-2 text-xs font-mono font-medium bg-white border border-stone-200 rounded text-[#141413]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </label>

            {authToken ? (
              <button
                type="button"
                onClick={() => {
                  setAuthToken(null);
                  setAuth((prev) => ({ ...prev, authenticated: false }));
                  showNotice('ok', 'Owner session locked. Public link is now read-only.');
                }}
                className="h-7 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap"
              >
                <LockOpen className="w-3.5 h-3.5" />
                Unlocked · Lock
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthHint(undefined);
                  setPendingAction(null);
                  setAuthModalOpen(true);
                }}
                className="h-7 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-md hover:border-stone-400 transition-colors whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                {auth.configured ? 'Unlock Edits' : 'Set Owner Passcode'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {loadError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4 text-sm text-red-800">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => fetchState(authToken)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewView
            inventory={inventory}
            orders={orders}
            workers={workers}
            currency={settings.currency}
            loading={loading}
            onNavigate={setActiveTab}
            onSelectInventoryCategory={(cat) => {
              setInventoryCategory(cat);
              setActiveTab('inventory');
            }}
            onOpenLogOrder={handleOpenLogOrder}
            onRequestDeleteOrder={handleRequestDeleteOrder}
            onSelectWorkerFilter={(workerName) => {
              setOrdersWorkerFilter(workerName);
              setActiveTab('orders');
            }}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={orders}
            workers={workers}
            currency={settings.currency}
            loading={loading}
            initialWorkerFilter={ordersWorkerFilter}
            onClearWorkerFilter={() => setOrdersWorkerFilter('all')}
            onOpenLogOrder={() => handleOpenLogOrder()}
            onUpdateStatus={handleUpdateOrderStatus}
            onRequestDeleteOrder={handleRequestDeleteOrder}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            inventory={inventory}
            currency={settings.currency}
            loading={loading}
            selectedCategory={inventoryCategory}
            onSelectCategory={setInventoryCategory}
            onAdjustStock={handleAdjustStock}
            onUpdateRate={handleUpdateRate}
            onAddItem={handleAddInventoryItem}
            onDeleteItem={handleDeleteInventoryItem}
            onOpenLogOrder={(cat, itemId) => handleOpenLogOrder(cat, itemId)}
          />
        )}

        {activeTab === 'workers' && (
          <WorkersView
            workers={workers}
            orders={orders}
            currency={settings.currency}
            loading={loading}
            onAddWorker={handleAddWorker}
            onDeleteWorker={handleDeleteWorker}
            onInspectWorkerOrders={(workerName) => {
              setOrdersWorkerFilter(workerName);
              setActiveTab('orders');
            }}
            onRequestDeleteOrder={handleRequestDeleteOrder}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E5E0] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <span>Stoneledger · Building Material Supply &amp; Yard Ledger</span>
          <span>Read access open via shared link · Edits protected by owner passcode</span>
        </div>
      </footer>

      {/* Modals */}
      <AuthGateModal
        open={authModalOpen}
        auth={auth}
        actionHint={authHint}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={(token, configured) => {
          setAuthToken(token);
          setAuth((prev) => ({ ...prev, configured, authenticated: true }));
          setAuthModalOpen(false);
          showNotice('ok', 'Owner access unlocked.');
          if (pendingAction) {
            const fn = pendingAction;
            setPendingAction(null);
            fn(token);
          }
        }}
      />

      <LogOrderModal
        open={logModalOpen}
        inventory={inventory}
        workers={workers}
        currency={settings.currency}
        preselectedCategory={logPreselectCat}
        preselectedItemId={logPreselectItemId}
        onClose={() => setLogModalOpen(false)}
        onSubmit={handleCreateOrder}
      />

      <DeleteOrderDialog
        order={orderToDelete}
        currency={settings.currency}
        onClose={() => setOrderToDelete(null)}
        onConfirm={handleConfirmDeleteOrder}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 max-w-sm px-4 py-3 text-xs font-medium rounded-xl shadow-lg border ${
            notice.type === 'ok'
              ? 'bg-[#141413] text-white border-stone-800'
              : 'bg-red-600 text-white border-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
}
