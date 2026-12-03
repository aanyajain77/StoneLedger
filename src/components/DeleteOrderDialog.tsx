import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { formatMoney, formatQty, type CurrencyCode, type OrderRecord } from '../types';

interface DeleteOrderDialogProps {
  order: OrderRecord | null;
  currency: CurrencyCode;
  onClose: () => void;
  onConfirm: (orderId: string, restoreStock: boolean) => Promise<void>;
}

export function DeleteOrderDialog({
  order,
  currency,
  onClose,
  onConfirm,
}: DeleteOrderDialogProps) {
  const [restoreStock, setRestoreStock] = useState(true);
  const [deleting, setDeleting] = useState(false);

  if (!order) return null;

  async function handleConfirm() {
    if (!order) return;
    setDeleting(true);
    try {
      await onConfirm(order.id, Boolean(order.inventoryItemId && restoreStock));
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-order-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E5E5E0] rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E0]">
          <div className="flex items-center gap-2 text-red-700">
            <Trash2 className="w-4 h-4" />
            <h2 id="delete-order-title" className="text-base font-semibold text-[#141413]">
              Delete Order {order.id}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-stone-500 hover:text-[#141413] rounded-lg"
            aria-label="Close delete confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-stone-600 leading-relaxed">
            This will permanently remove this order from the ledger.
          </p>

          <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-1.5 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-stone-500">Material</span>
              <span className="font-medium text-[#141413] text-right">
                {order.brand} · {order.materialName}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-stone-500">Qty &amp; Rate</span>
              <span className="font-mono tabular-nums text-[#141413]">
                {formatQty(order.quantity)} {order.unit} × {formatMoney(order.rate, currency)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-stone-500">Total Value</span>
              <span className="font-mono tabular-nums font-semibold text-[#141413]">
                {formatMoney(order.totalAmount, currency)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-stone-500">Worker</span>
              <span className="font-medium text-[#141413]">{order.workerName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-stone-500">Site</span>
              <span className="text-[#141413]">{order.customerSite}</span>
            </div>
          </div>

          {order.inventoryItemId && (
            <label className="flex items-center gap-2.5 text-xs text-stone-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={restoreStock}
                onChange={(e) => setRestoreStock(e.target.checked)}
                className="w-4 h-4 accent-[#141413] rounded"
              />
              <span>
                Restore <span className="font-mono tabular-nums font-medium">{formatQty(order.quantity)} {order.unit}</span> back to {order.brand} inventory
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="h-11 px-4 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Keep Order
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={deleting}
              className="h-11 px-5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {deleting ? 'Deleting...' : 'Delete Order'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
