import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Minus, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CATEGORY_META,
  formatMoney,
  formatQty,
  type CurrencyCode,
  type InventoryItem,
  type MaterialCategory,
} from '../types';
import { MaterialImage } from './MaterialImage';

interface NewInventoryPayload {
  category: MaterialCategory;
  name: string;
  brand: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  defaultRate: number;
}

interface InventoryViewProps {
  inventory: InventoryItem[];
  currency: CurrencyCode;
  loading: boolean;
  selectedCategory: 'all' | MaterialCategory;
  onSelectCategory: (cat: 'all' | MaterialCategory) => void;
  onAdjustStock: (itemId: string, delta: number) => Promise<void>;
  onUpdateRate: (itemId: string, nextRate: number) => Promise<void>;
  onAddItem: (payload: NewInventoryPayload) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onOpenLogOrder: (cat: MaterialCategory, itemId: string) => void;
}

const CATEGORIES: Array<'all' | MaterialCategory> = ['all', 'cement', 'sand', 'gravel', 'bricks', 'waterproofing'];

export function InventoryView({
  inventory,
  currency,
  loading,
  selectedCategory,
  onSelectCategory,
  onAdjustStock,
  onUpdateRate,
  onAddItem,
  onDeleteItem,
  onOpenLogOrder,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [rateDraft, setRateDraft] = useState('');
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [restockCustomId, setRestockCustomId] = useState<string | null>(null);
  const [restockAmount, setRestockAmount] = useState('50');

  // Add item form state
  const [newCat, setNewCat] = useState<MaterialCategory>('cement');
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newUnit, setNewUnit] = useState('bags');
  const [newQty, setNewQty] = useState('100');
  const [newReorder, setNewReorder] = useState('50');
  const [newRate, setNewRate] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        CATEGORY_META[item.category].label.toLowerCase().includes(q)
      );
    });
  }, [inventory, selectedCategory, search]);

  function openAddForCategory(cat: MaterialCategory) {
    setNewCat(cat);
    setNewUnit(CATEGORY_META[cat].defaultUnit);
    setAddError(null);
    setShowAddModal(true);
  }

  async function handleQuickDelta(itemId: string, delta: number) {
    setAdjustingId(itemId);
    try {
      await onAdjustStock(itemId, delta);
    } finally {
      setAdjustingId(null);
    }
  }

  async function handleCustomRestock(e: FormEvent, itemId: string) {
    e.preventDefault();
    const val = Number(restockAmount);
    if (!Number.isFinite(val) || val === 0) return;
    setAdjustingId(itemId);
    try {
      await onAdjustStock(itemId, val);
      setRestockCustomId(null);
    } finally {
      setAdjustingId(null);
    }
  }

  async function handleSaveRate(itemId: string) {
    const val = Number(rateDraft);
    if (!Number.isFinite(val) || val <= 0) return;
    setAdjustingId(itemId);
    try {
      await onUpdateRate(itemId, val);
      setEditingRateId(null);
    } finally {
      setAdjustingId(null);
    }
  }

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    setAddError(null);
    const qty = Number(newQty);
    const reorder = Number(newReorder);
    const rate = Number(newRate);
    if (newName.trim().length < 2 || newBrand.trim().length < 1 || newUnit.trim().length < 1) {
      setAddError('Material name, company/brand, and unit are required.');
      return;
    }
    if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(reorder) || reorder < 0 || !Number.isFinite(rate) || rate <= 0) {
      setAddError('Enter valid stock quantity, reorder threshold, and positive rate.');
      return;
    }

    setAdding(true);
    try {
      await onAddItem({
        category: newCat,
        name: newName.trim(),
        brand: newBrand.trim(),
        unit: newUnit.trim(),
        quantity: qty,
        reorderLevel: reorder,
        defaultRate: rate,
      });
      setNewName('');
      setNewBrand('');
      setNewRate('');
      setShowAddModal(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Unable to add material.');
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#141413]">Inventory &amp; Cement Brands</h1>
          <p className="text-sm text-stone-500 mt-1">
            Monitor stock across cement companies, sand, gravel, bricks, and waterproofing chemical
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddForCategory(selectedCategory === 'all' ? 'cement' : selectedCategory)}
          className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#141413] hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Material / Brand
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-[#E5E5E0] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg overflow-x-auto max-w-full">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-stone-600 hover:text-[#141413]'
              }`}
            >
              {cat === 'all' ? 'All Stock' : CATEGORY_META[cat].shortLabel}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter brand or material..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#141413]"
          />
        </div>
      </div>

      {/* Category Feature Strip when viewing a single category */}
      {selectedCategory !== 'all' && (
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-16 rounded-lg overflow-hidden border border-[#E5E5E0] shrink-0">
              <MaterialImage
                src={CATEGORY_META[selectedCategory].imageUrl}
                alt={CATEGORY_META[selectedCategory].label}
                label={CATEGORY_META[selectedCategory].shortLabel}
                className="w-full h-full"
              />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#141413]">
                {CATEGORY_META[selectedCategory].label}
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                {CATEGORY_META[selectedCategory].description}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div className="text-xs text-stone-500">Category On-Hand</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-[#141413]">
              {formatQty(filteredItems.reduce((s, i) => s + i.quantity, 0))}{' '}
              <span className="text-xs font-sans font-normal text-stone-500">
                {filteredItems[0]?.unit || CATEGORY_META[selectedCategory].defaultUnit}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Table & Mobile Cards */}
      <div className="bg-white border border-[#E5E5E0] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-stone-100 rounded-lg" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#141413]">No materials found in this view</p>
            <button
              type="button"
              onClick={() => openAddForCategory(selectedCategory === 'all' ? 'cement' : selectedCategory)}
              className="mt-4 h-10 px-4 text-xs font-medium text-white bg-[#141413] hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Add Material Item
            </button>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-xs font-medium text-stone-500 bg-stone-50/70">
                    <th className="py-3 px-4">Company / Brand &amp; Item</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">On-Hand Stock</th>
                    <th className="py-3 px-4">Stock State</th>
                    <th className="py-3 px-4 text-right">Standard Rate</th>
                    <th className="py-3 px-4 text-right">Quick Adjust</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {filteredItems.map((item) => {
                    const isLow = item.quantity <= item.reorderLevel;
                    return (
                      <tr key={item.id} className="hover:bg-stone-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#141413]">{item.brand}</div>
                          <div className="text-xs text-stone-500">{item.name}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-stone-600 whitespace-nowrap">
                          {CATEGORY_META[item.category].shortLabel}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold tabular-nums text-[#141413] whitespace-nowrap">
                          {formatQty(item.quantity)}{' '}
                          <span className="text-xs font-sans font-normal text-stone-500">{item.unit}</span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isLow ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Low Stock (≤ {formatQty(item.reorderLevel)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              In Stock
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {editingRateId === item.id ? (
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <input
                                type="number"
                                step="any"
                                min="0.01"
                                value={rateDraft}
                                onChange={(e) => setRateDraft(e.target.value)}
                                className="w-20 h-8 px-2 text-xs font-mono tabular-nums border border-stone-300 rounded"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRate(item.id)}
                                className="h-8 px-2 text-xs font-medium bg-[#141413] text-white rounded"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRateId(null)}
                                className="h-8 px-2 text-xs text-stone-500 hover:text-[#141413]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRateId(item.id);
                                setRateDraft(String(item.defaultRate));
                              }}
                              className="font-mono text-xs tabular-nums text-[#141413] hover:text-[#C2410C] hover:underline"
                              title="Click to edit standard rate"
                            >
                              {formatMoney(item.defaultRate, currency)} / {item.unit}
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {restockCustomId === item.id ? (
                            <form
                              onSubmit={(e) => handleCustomRestock(e, item.id)}
                              className="inline-flex items-center gap-1 justify-end"
                            >
                              <input
                                type="number"
                                step="any"
                                value={restockAmount}
                                onChange={(e) => setRestockAmount(e.target.value)}
                                className="w-20 h-8 px-2 text-xs font-mono tabular-nums border border-stone-300 rounded"
                              />
                              <button
                                type="submit"
                                className="h-8 px-2.5 text-xs font-medium bg-[#141413] text-white rounded"
                              >
                                Add
                              </button>
                              <button
                                type="button"
                                onClick={() => setRestockCustomId(null)}
                                className="p-1.5 text-stone-400 hover:text-[#141413]"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <div className="inline-flex items-center gap-1 justify-end">
                              <button
                                type="button"
                                disabled={adjustingId === item.id || item.quantity <= 0}
                                onClick={() => handleQuickDelta(item.id, -10)}
                                className="h-8 px-2 text-xs font-mono border border-stone-200 hover:border-stone-400 rounded text-stone-700 disabled:opacity-40"
                                title="Subtract 10"
                              >
                                -10
                              </button>
                              <button
                                type="button"
                                disabled={adjustingId === item.id}
                                onClick={() => handleQuickDelta(item.id, 10)}
                                className="h-8 px-2 text-xs font-mono border border-stone-200 hover:border-stone-400 rounded text-stone-700 disabled:opacity-40"
                                title="Add 10"
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRestockCustomId(item.id);
                                  setRestockAmount('50');
                                }}
                                className="h-8 px-2.5 text-xs font-medium bg-stone-100 hover:bg-stone-200 rounded text-[#141413]"
                              >
                                Restock
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenLogOrder(item.category, item.id)}
                              className="h-8 px-2.5 text-xs font-medium text-[#C2410C] hover:bg-orange-50 rounded-md transition-colors"
                            >
                              Dispatch
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              className="p-1.5 text-stone-400 hover:text-red-600 rounded-md transition-colors"
                              aria-label={`Remove ${item.brand} ${item.name}`}
                              title="Remove material SKU"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-stone-100">
              {filteredItems.map((item) => {
                const isLow = item.quantity <= item.reorderLevel;
                return (
                  <div key={item.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-stone-500">
                          {CATEGORY_META[item.category].shortLabel} · {formatMoney(item.defaultRate, currency)} / {item.unit}
                        </div>
                        <h3 className="text-sm font-semibold text-[#141413] mt-0.5">
                          {item.brand} — {item.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 text-stone-400 hover:text-red-600"
                        aria-label={`Remove ${item.brand} ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-lg font-mono font-semibold tabular-nums text-[#141413]">
                          {formatQty(item.quantity)} <span className="text-xs font-sans font-normal text-stone-500">{item.unit}</span>
                        </div>
                        <div className={`text-xs font-medium mt-0.5 ${isLow ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {isLow ? `Low Stock (≤ ${formatQty(item.reorderLevel)})` : 'In Stock'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={adjustingId === item.id || item.quantity <= 0}
                          onClick={() => handleQuickDelta(item.id, -10)}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center border border-stone-200 rounded-lg text-stone-700"
                          aria-label="Subtract 10"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={adjustingId === item.id}
                          onClick={() => handleQuickDelta(item.id, 10)}
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center border border-stone-200 rounded-lg text-stone-700"
                          aria-label="Add 10"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLogOrder(item.category, item.id)}
                          className="h-11 px-3.5 text-xs font-medium text-white bg-[#C2410C] rounded-lg whitespace-nowrap"
                        >
                          Order
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add Material Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/45 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-material-title"
        >
          <div className="w-full sm:max-w-lg bg-white border border-[#E5E5E0] sm:rounded-xl rounded-t-xl shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E0]">
              <h2 id="add-material-title" className="text-base font-semibold text-[#141413]">
                Add Material or Cement Brand
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 -mr-2 text-stone-500 hover:text-[#141413] rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Category</label>
                <select
                  value={newCat}
                  onChange={(e) => {
                    const cat = e.target.value as MaterialCategory;
                    setNewCat(cat);
                    setNewUnit(CATEGORY_META[cat].defaultUnit);
                  }}
                  className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                >
                  <option value="cement">Cement Bags</option>
                  <option value="sand">Sand</option>
                  <option value="gravel">Gravel / Aggregate</option>
                  <option value="bricks">Bricks / Blocks</option>
                  <option value="waterproofing">Waterproofing Chemical</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Company / Brand
                  </label>
                  <input
                    type="text"
                    required
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="e.g. JK Super, UltraTech, Dr. Fixit"
                    className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Material Name / Grade
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Weather Plus PPC (50kg)"
                    className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Unit</label>
                  <input
                    type="text"
                    required
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="bags"
                    className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Initial Stock</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Alert Below</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={newReorder}
                    onChange={(e) => setNewReorder(e.target.value)}
                    className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Rate / Unit</label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    placeholder="400"
                    className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              {addError && (
                <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg" role="alert">
                  {addError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E5E0]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-11 px-4 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="h-11 px-5 text-sm font-medium text-white bg-[#141413] hover:bg-stone-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  {adding ? 'Saving...' : 'Add Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
