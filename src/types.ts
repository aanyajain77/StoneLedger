export type MaterialCategory = 'cement' | 'sand' | 'gravel' | 'bricks' | 'waterproofing';
export type OrderStatus = 'Pending' | 'Dispatched' | 'Delivered';
export type CurrencyCode = 'INR' | 'USD' | 'EUR';
export type AppTab = 'overview' | 'orders' | 'inventory' | 'workers';

export interface InventoryItem {
  id: string;
  category: MaterialCategory;
  name: string;
  brand: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  defaultRate: number;
  updatedAt: string;
}

export interface Worker {
  id: string;
  name: string;
  role: string;
  active: boolean;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  inventoryItemId: string | null;
  category: MaterialCategory;
  materialName: string;
  brand: string;
  quantity: number;
  unit: string;
  rate: number;
  totalAmount: number;
  workerName: string;
  customerSite: string;
  status: OrderStatus;
  notes: string;
  orderDate: string;
  createdAt: string;
}

export interface YardSettings {
  businessName: string;
  currency: CurrencyCode;
}

export interface AuthState {
  configured: boolean;
  isEnvPasscode: boolean;
  authenticated: boolean;
}

export interface YardSnapshot {
  settings: YardSettings;
  inventory: InventoryItem[];
  workers: Worker[];
  orders: OrderRecord[];
  auth: AuthState;
}

export const CATEGORY_META: Record<
  MaterialCategory,
  {
    label: string;
    shortLabel: string;
    defaultUnit: string;
    imageUrl: string;
    description: string;
  }
> = {
  cement: {
    label: 'Cement Bags',
    shortLabel: 'Cement',
    defaultUnit: 'bags',
    imageUrl: '/src/assets/images/mat_cement_bags_1796270014139.jpg',
    description: 'OPC & PPC bags across partner cement manufacturers',
  },
  sand: {
    label: 'Sand & Fine Aggregate',
    shortLabel: 'Sand',
    defaultUnit: 'cu.ft',
    imageUrl: '/src/assets/images/mat_river_sand_1796270013124.jpg',
    description: 'Washed river sand, plaster sand, and M-Sand',
  },
  gravel: {
    label: 'Gravel & Crushed Stone',
    shortLabel: 'Gravel',
    defaultUnit: 'cu.ft',
    imageUrl: '/src/assets/images/mat_crushed_gravel_1796270013270.jpg',
    description: '10mm, 20mm, and 40mm graded aggregate metal',
  },
  bricks: {
    label: 'Bricks & Masonry',
    shortLabel: 'Bricks',
    defaultUnit: 'pcs',
    imageUrl: '/src/assets/images/mat_clay_bricks_1796270013496.jpg',
    description: 'Kiln-baked clay bricks, fly ash bricks, and blocks',
  },
  waterproofing: {
    label: 'Waterproofing Chemical',
    shortLabel: 'Waterproofing',
    defaultUnit: 'liters',
    imageUrl: '/src/assets/images/mat_waterproofing_1796270014256.jpg',
    description: 'Integral liquid admixtures, SBR latex, and sealants',
  },
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatQty(qty: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(qty);
}
