import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORY_META,
  formatMoney,
  formatQty,
  type CurrencyCode,
  type InventoryItem,
  type MaterialCategory,
  type OrderStatus,
  type Worker,
} from '../types';

export interface NewOrderPayload {
  inventoryItemId: string | null;
  category: MaterialCategory;
  materialName: string;
  brand: string;
  quantity: number;
  unit: string;
  rate: number;
  workerName: string;
  customerSite: string;
  status: OrderStatus;
  notes: string;
  orderDate: string;
  deductStock: boolean;
}

interface LogOrderModalProps {
  open: boolean;
  inventory: InventoryItem[];
  workers: Worker[];
  currency: CurrencyCode;
  preselectedCategory?: MaterialCategory;
  preselectedItemId?: string | null;
  onClose: () => void;
  onSubmit: (payload: NewOrderPayload) => Promise<void>;
}

const CATEGORIES: MaterialCategory[] = ['cement', 'sand', 'gravel', 'bricks', 'waterproofing'];

export function LogOrderModal({
  open,
  inventory,
  workers,
  currency,
  preselectedCategory,
  preselectedItemId,
  onClose,
  onSubmit,
}: LogOrderModalProps) {
  const [category, setCategory] = useState<MaterialCategory>('cement');
  const [selectedSkuId, setSelectedSkuId] = useState<string>('');
  const [customMaterial, setCustomMaterial] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customUnit, setCustomUnit] = useState('bags');
  const [quantity, setQuantity] = useState('50');
  const [rate, setRate] = useState('');
  const [workerName, setWorkerName] = useState('');
  const [customerSite, setCustomerSite] = useState('');
  const [status, setStatus] = useState<OrderStatus>('Dispatched');
  const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [deductStock, setDeductStock] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryItems = useMemo(
    () => inventory.filter((item) => item.category === category),
    [inventory, category]
  );

  const selectedItem = useMemo(
    () => inventory.find((item) => item.id === selectedSkuId) || null,
    [inventory, selectedSkuId]
  );

  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpen.current = false;
      return;
    }
    if (wasOpen.current) return;
    wasOpen.current = true;

    setError(null);
    const initialCat = preselectedCategory || 'cement';
    setCategory(initialCat);

    const matchingItem = preselectedItemId
      ? inventory.find((i) => i.id === preselectedItemId)
      : inventory.find((i) => i.category === initialCat);

    if (matchingItem) {
      setCategory(matchingItem.category);
      setSelectedSkuId(matchingItem.id);
      setRate(String(matchingItem.defaultRate));
      setCustomUnit(matchingItem.unit);
      setDeductStock(true);
    } else {
      setSelectedSkuId('__custom__');
      setRate('');
      setCustomUnit(CATEGORY_META[initialCat].defaultUnit);
      setDeductStock(false);
    }
    if (workers.length > 0 && !workerName) {
      setWorkerName(workers[0].name);
    }
  }, [open, preselectedCategory, preselectedItemId, inventory, workers, workerName]);

  function handleCategorySwitch(nextCat: MaterialCategory) {
    setCategory(nextCat);
    const firstMatch = inventory.find((item) => item.category === nextCat);
    if (firstMatch) {
      setSelectedSkuId(firstMatch.id);
      setRate(String(firstMatch.defaultRate));
      setCustomUnit(firstMatch.unit);
      setDeductStock(true);
    } else {
      setSelectedSkuId('__custom__');
      setRate('');
      setCustomUnit(CATEGORY_META[nextCat].defaultUnit);
      setDeductStock(false);
    }
  }

  function handleSkuChange(nextId: string) {
    setSelectedSkuId(nextId);
    if (nextId === '__custom__') {
      setRate('');
      setCustomUnit(CATEGORY_META[category].defaultUnit);
      setDeductStock(false);
      return;
    }
    const found = inventory.find((i) => i.id === nextId);
    if (found) {
      setRate(String(found.defaultRate));
      setCustomUnit(found.unit);
      setDeductStock(true);
    }
  }

  if (!open) return null;

  const qtyNum = Number(quantity) || 0;
  const rateNum = Number(rate) || 0;
  const computedTotal = Math.round(qtyNum * rateNum * 100) / 100;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (qtyNum <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (rateNum <= 0) {
      setError('Rate per unit must be greater than zero.');
      return;
    }
    if (workerName.trim().length < 2) {
      setError('Please enter or select the worker / labourer name.');
      return;
    }
    if (customerSite.trim().length < 2) {
      setError('Please enter the customer or delivery site name.');
      return;
    }

    const isCustom = selectedSkuId === '__custom__' || !selectedItem;
    if (isCustom && customMaterial.trim().length < 2) {
      setError('Please specify the material description.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        inventoryItemId: isCustom ? null : selectedItem.id,
        category,
        materialName: isCustom ? customMaterial.trim() : selectedItem.name,
        brand: isCustom ? customBrand.trim() || 'Standard' : selectedItem.brand,
        quantity: qtyNum,
        unit: isCustom ? customUnit.trim() || CATEGORY_META[category].defaultUnit : selectedItem.unit,
        rate: rateNum,
        workerName: workerName.trim(),
        customerSite: customerSite.trim(),
        status,
        notes: notes.trim(),
        orderDate,
        deductStock: !isCustom && deductStock,
      });
      setCustomerSite('');
      setNotes('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-order-title"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto bg-white border border-[#E5E5E0] sm:rounded-xl rounded-t-xl shadow-lg">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white border-b border-[#E5E5E0]">
          <div>
            <h2 id="log-order-title" className="text-base font-semibold text-[#141413]">
              Log Material Order
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Record quantity, rate per unit, and assigned worker
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-stone-500 hover:text-[#141413] rounded-lg focus-visible:outline-2 focus-visible:outline-[#C2410C]"
            aria-label="Close order modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <span className="block text-xs font-medium text-stone-700 mb-2">Material Category</span>
            <div className="flex flex-wrap gap-1.5 p-1 bg-stone-100 rounded-lg">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategorySwitch(cat)}
                  className={`flex-1 min-w-[76px] px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'bg-white text-[#141413] shadow-xs'
                      : 'text-stone-600 hover:text-[#141413]'
                  }`}
                >
                  {CATEGORY_META[cat].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="order-sku" className="block text-xs font-medium text-stone-700 mb-1.5">
              {category === 'cement' ? 'Cement Brand & Grade' : 'Material Item'}
            </label>
            <select
              id="order-sku"
              value={selectedSkuId}
              onChange={(e) => handleSkuChange(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              {categoryItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.brand} — {item.name} ({formatQty(item.quantity)} {item.unit} avail.)
                </option>
              ))}
              <option value="__custom__">+ Custom / Unlisted {CATEGORY_META[category].shortLabel}</option>
            </select>
          </div>

          {selectedSkuId === '__custom__' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-stone-50 border border-stone-200 rounded-lg">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-700 mb-1">Material Name</label>
                <input
                  type="text"
                  required
                  value={customMaterial}
                  onChange={(e) => setCustomMaterial(e.target.value)}
                  placeholder="e.g. Birla Gold PPC 50kg"
                  className="w-full h-10 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Company / Brand</label>
                <input
                  type="text"
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  placeholder="e.g. Birla"
                  className="w-full h-10 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="order-qty" className="block text-xs font-medium text-stone-700 mb-1.5">
                Quantity ({selectedItem ? selectedItem.unit : customUnit})
              </label>
              <input
                id="order-qty"
                type="number"
                step="any"
                min="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label htmlFor="order-rate" className="block text-xs font-medium text-stone-700 mb-1.5">
                Rate per {selectedItem ? selectedItem.unit : customUnit}
              </label>
              <input
                id="order-rate"
                type="number"
                step="any"
                min="0.01"
                required
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-stone-700 mb-1.5">Order Total</span>
              <div className="h-11 px-3 flex items-center justify-between bg-stone-50 border border-stone-200 rounded-lg">
                <span className="text-xs text-stone-500">Calc</span>
                <span className="text-sm font-mono font-semibold tabular-nums text-[#141413]">
                  {formatMoney(computedTotal, currency)}
                </span>
              </div>
            </div>
          </div>

          {selectedItem && (
            <label className="flex items-center gap-2.5 text-xs text-stone-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deductStock}
                onChange={(e) => setDeductStock(e.target.checked)}
                className="w-4 h-4 accent-[#141413] rounded"
              />
              <span>
                Deduct {quantity || 0} {selectedItem.unit} from {selectedItem.brand} stock (currently{' '}
                <span className="font-mono tabular-nums font-medium">{formatQty(selectedItem.quantity)}</span>)
              </span>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="order-worker" className="block text-xs font-medium text-stone-700 mb-1.5">
                Worker / Labourer Name
              </label>
              <input
                id="order-worker"
                type="text"
                required
                maxLength={60}
                value={workerName}
                onChange={(e) => setWorkerName(e.target.value)}
                placeholder="Enter worker name"
                className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              />
              {workers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {workers.slice(0, 6).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWorkerName(w.name)}
                      className={`px-2 py-1 text-xs rounded border transition-colors whitespace-nowrap ${
                        workerName.trim().toLowerCase() === w.name.toLowerCase()
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      {w.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="order-site" className="block text-xs font-medium text-stone-700 mb-1.5">
                Customer / Delivery Site
              </label>
              <input
                id="order-site"
                type="text"
                required
                maxLength={80}
                value={customerSite}
                onChange={(e) => setCustomerSite(e.target.value)}
                placeholder="e.g. Sharma Plot 9, Sector 4"
                className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="order-date" className="block text-xs font-medium text-stone-700 mb-1.5">
                Order Date
              </label>
              <input
                id="order-date"
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full h-11 px-3 text-sm font-mono bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>
            <div>
              <label htmlFor="order-status" className="block text-xs font-medium text-stone-700 mb-1.5">
                Status
              </label>
              <select
                id="order-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              >
                <option value="Dispatched">Dispatched</option>
                <option value="Delivered">Delivered</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div>
              <label htmlFor="order-notes" className="block text-xs font-medium text-stone-700 mb-1.5">
                Note (Optional)
              </label>
              <input
                id="order-notes"
                type="text"
                maxLength={160}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Vehicle / slip ref"
                className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg" role="alert">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E5E0]">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-5 text-sm font-medium text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {submitting ? 'Saving Order...' : 'Save Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
