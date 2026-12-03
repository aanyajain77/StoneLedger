import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

type MaterialCategory = 'cement' | 'sand' | 'gravel' | 'bricks' | 'waterproofing';
type OrderStatus = 'Pending' | 'Dispatched' | 'Delivered';
type CurrencyCode = 'INR' | 'USD' | 'EUR';

interface InventoryItem {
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

interface Worker {
  id: string;
  name: string;
  role: string;
  active: boolean;
  createdAt: string;
}

interface OrderRecord {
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

interface YardSettings {
  businessName: string;
  currency: CurrencyCode;
}

interface YardStore {
  settings: YardSettings;
  inventory: InventoryItem[];
  workers: Worker[];
  orders: OrderRecord[];
  nextOrderSeq: number;
}

interface AuthFile {
  salt: string;
  hash: string;
  createdAt: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'yard-store.json');
const AUTH_PATH = path.resolve(DATA_DIR, 'yard-auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
  ? process.env.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const ALLOWED_CATEGORIES: MaterialCategory[] = ['cement', 'sand', 'gravel', 'bricks', 'waterproofing'];
const ALLOWED_STATUSES: OrderStatus[] = ['Pending', 'Dispatched', 'Delivered'];
const ALLOWED_CURRENCIES: CurrencyCode[] = ['INR', 'USD', 'EUR'];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function atomicWriteJson(filePath: string, data: unknown, mode = 0o600): void {
  ensureDataDir();
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  const tmpPath = `${resolved}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode });
  fs.renameSync(tmpPath, resolved);
}

function createInitialStore(): YardStore {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  return {
    settings: {
      businessName: 'Stoneledger Yard',
      currency: 'INR',
    },
    inventory: [
      {
        id: 'inv-cem-ultratech',
        category: 'cement',
        name: 'OPC 53 Grade Cement (50kg)',
        brand: 'UltraTech',
        unit: 'bags',
        quantity: 420,
        reorderLevel: 100,
        defaultRate: 415,
        updatedAt: now,
      },
      {
        id: 'inv-cem-acc',
        category: 'cement',
        name: 'Suraksha Power Cement (50kg)',
        brand: 'ACC',
        unit: 'bags',
        quantity: 280,
        reorderLevel: 80,
        defaultRate: 395,
        updatedAt: now,
      },
      {
        id: 'inv-cem-ambuja',
        category: 'cement',
        name: 'Ambuja Plus Roof Special (50kg)',
        brand: 'Ambuja',
        unit: 'bags',
        quantity: 195,
        reorderLevel: 75,
        defaultRate: 405,
        updatedAt: now,
      },
      {
        id: 'inv-cem-dalmia',
        category: 'cement',
        name: 'Dalmia DSP Concrete (50kg)',
        brand: 'Dalmia',
        unit: 'bags',
        quantity: 65,
        reorderLevel: 80,
        defaultRate: 410,
        updatedAt: now,
      },
      {
        id: 'inv-sand-river',
        category: 'sand',
        name: 'Washed River Sand (Fine)',
        brand: 'Narmada Basin',
        unit: 'cu.ft',
        quantity: 1850,
        reorderLevel: 400,
        defaultRate: 68,
        updatedAt: now,
      },
      {
        id: 'inv-sand-msand',
        category: 'sand',
        name: 'Double-Washed M-Sand',
        brand: 'Crusher Direct',
        unit: 'cu.ft',
        quantity: 2400,
        reorderLevel: 500,
        defaultRate: 52,
        updatedAt: now,
      },
      {
        id: 'inv-gravel-20mm',
        category: 'gravel',
        name: '20mm Crushed Granite Aggregate',
        brand: 'Black Basalt',
        unit: 'cu.ft',
        quantity: 1600,
        reorderLevel: 350,
        defaultRate: 48,
        updatedAt: now,
      },
      {
        id: 'inv-gravel-10mm',
        category: 'gravel',
        name: '10mm Baby Jelly Grit',
        brand: 'Black Basalt',
        unit: 'cu.ft',
        quantity: 950,
        reorderLevel: 250,
        defaultRate: 54,
        updatedAt: now,
      },
      {
        id: 'inv-bricks-red',
        category: 'bricks',
        name: 'First-Class Red Clay Bricks',
        brand: 'Kiln Baked',
        unit: 'pcs',
        quantity: 14500,
        reorderLevel: 3000,
        defaultRate: 9.5,
        updatedAt: now,
      },
      {
        id: 'inv-bricks-flyash',
        category: 'bricks',
        name: 'Modular Fly Ash Bricks',
        brand: 'EcoBuild',
        unit: 'pcs',
        quantity: 8200,
        reorderLevel: 2000,
        defaultRate: 7.25,
        updatedAt: now,
      },
      {
        id: 'inv-wp-drfixit',
        category: 'waterproofing',
        name: 'Pidiproof LW+ Liquid Compound',
        brand: 'Dr. Fixit',
        unit: 'liters',
        quantity: 140,
        reorderLevel: 30,
        defaultRate: 165,
        updatedAt: now,
      },
      {
        id: 'inv-wp-sika',
        category: 'waterproofing',
        name: 'SikaLatex Power SBR Emulsion',
        brand: 'Sika',
        unit: 'liters',
        quantity: 64,
        reorderLevel: 25,
        defaultRate: 340,
        updatedAt: now,
      },
    ],
    workers: [
      { id: 'wrk-1', name: 'Ramesh Yadav', role: 'Loader & Dispatch', active: true, createdAt: now },
      { id: 'wrk-2', name: 'Suresh Verma', role: 'Tipper Driver', active: true, createdAt: now },
      { id: 'wrk-3', name: 'Manoj Kumar', role: 'Yard Handler', active: true, createdAt: now },
      { id: 'wrk-4', name: 'Imran Khan', role: 'Material Tally', active: true, createdAt: now },
    ],
    orders: [
      {
        id: 'SL-1001',
        inventoryItemId: 'inv-cem-ultratech',
        category: 'cement',
        materialName: 'OPC 53 Grade Cement (50kg)',
        brand: 'UltraTech',
        quantity: 60,
        unit: 'bags',
        rate: 415,
        totalAmount: 24900,
        workerName: 'Ramesh Yadav',
        customerSite: 'Mehta Residency, Plot 14',
        status: 'Delivered',
        notes: 'Morning slab pour lot',
        orderDate: today,
        createdAt: now,
      },
      {
        id: 'SL-1002',
        inventoryItemId: 'inv-sand-river',
        category: 'sand',
        materialName: 'Washed River Sand (Fine)',
        brand: 'Narmada Basin',
        quantity: 200,
        unit: 'cu.ft',
        rate: 68,
        totalAmount: 13600,
        workerName: 'Suresh Verma',
        customerSite: 'Greenfield Villas Phase 2',
        status: 'Dispatched',
        notes: 'Tipper load #2',
        orderDate: today,
        createdAt: now,
      },
      {
        id: 'SL-1003',
        inventoryItemId: 'inv-bricks-red',
        category: 'bricks',
        materialName: 'First-Class Red Clay Bricks',
        brand: 'Kiln Baked',
        quantity: 2500,
        unit: 'pcs',
        rate: 9.5,
        totalAmount: 23750,
        workerName: 'Manoj Kumar',
        customerSite: 'Patel Commercial Annex',
        status: 'Delivered',
        notes: 'Stacked near north gate',
        orderDate: today,
        createdAt: now,
      },
      {
        id: 'SL-1004',
        inventoryItemId: 'inv-wp-drfixit',
        category: 'waterproofing',
        materialName: 'Pidiproof LW+ Liquid Compound',
        brand: 'Dr. Fixit',
        quantity: 20,
        unit: 'liters',
        rate: 165,
        totalAmount: 3300,
        workerName: 'Imran Khan',
        customerSite: 'Mehta Residency, Plot 14',
        status: 'Pending',
        notes: 'Roof terrace batch',
        orderDate: today,
        createdAt: now,
      },
    ],
    nextOrderSeq: 1005,
  };
}

function loadStore(): YardStore {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialStore();
    atomicWriteJson(STORE_PATH, initial);
    return initial;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  return JSON.parse(raw) as YardStore;
}

function saveStore(store: YardStore): void {
  atomicWriteJson(STORE_PATH, store);
}

function getEnvPasscode(): string {
  return (process.env.OWNER_PASSCODE || '').trim();
}

function loadAuthFile(): AuthFile | null {
  if (!fs.existsSync(AUTH_PATH)) return null;
  try {
    const raw = fs.readFileSync(AUTH_PATH, 'utf8');
    const parsed = JSON.parse(raw) as AuthFile;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function isAuthConfigured(): boolean {
  return getEnvPasscode().length > 0 || loadAuthFile() !== null;
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function verifyPasscode(passcode: string): boolean {
  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const auth = loadAuthFile();
  if (!auth) return false;
  const candidate = Buffer.from(hashPasscode(passcode, auth.salt), 'hex');
  const expected = Buffer.from(auth.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function issueToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'owner', exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { role?: string; exp?: number };
    return decoded.role === 'owner' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function parseFiniteNumber(val: unknown, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  return Math.round(val * 100) / 100;
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{2,64}$/.test(id);
}

// Simple sliding-window rate limiter per IP
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxHits: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxHits) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    if (rateBuckets.size > 2000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.every((t) => now - t >= windowMs)) rateBuckets.delete(k);
      }
    }
    next();
  };
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction): void {
  if (!verifyToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Owner unlock required to make changes.' });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  // Ensure initial store exists on boot
  loadStore();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/state', (req, res) => {
    const store = loadStore();
    res.json({
      settings: store.settings,
      inventory: store.inventory,
      workers: store.workers,
      orders: store.orders,
      auth: {
        configured: isAuthConfigured(),
        isEnvPasscode: getEnvPasscode().length > 0,
        authenticated: verifyToken(req.headers.authorization),
      },
    });
  });

  app.post('/api/auth/claim', rateLimit(10, 15 * 60 * 1000), (req, res) => {
    if (isAuthConfigured()) {
      res.status(409).json({ error: 'Owner passcode is already configured. Please unlock with your passcode.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'Passcode must be between 4 and 64 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(passcode, salt);
    atomicWriteJson(AUTH_PATH, { salt, hash, createdAt: new Date().toISOString() }, 0o600);
    const session = issueToken();
    res.status(201).json(session);
  });

  app.post('/api/auth/login', rateLimit(15, 15 * 60 * 1000), (req, res) => {
    if (!isAuthConfigured()) {
      res.status(400).json({ error: 'No owner passcode set yet. Claim owner access first.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !verifyPasscode(passcode)) {
      res.status(401).json({ error: 'Incorrect owner passcode.' });
      return;
    }
    const session = issueToken();
    res.json(session);
  });

  app.patch('/api/settings', rateLimit(60, 60 * 1000), requireOwnerAuth, (req, res) => {
    const store = loadStore();
    const businessName = sanitizeText(req.body?.businessName, 60);
    const currency = req.body?.currency as CurrencyCode | undefined;

    if (businessName.length >= 2) {
      store.settings.businessName = businessName;
    }
    if (currency && ALLOWED_CURRENCIES.includes(currency)) {
      store.settings.currency = currency;
    }
    saveStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/inventory', rateLimit(120, 60 * 1000), requireOwnerAuth, (req, res) => {
    const category = req.body?.category as MaterialCategory;
    const name = sanitizeText(req.body?.name, 80);
    const brand = sanitizeText(req.body?.brand, 60);
    const unit = sanitizeText(req.body?.unit, 20);
    const quantity = parseFiniteNumber(req.body?.quantity, 0, 10_000_000);
    const reorderLevel = parseFiniteNumber(req.body?.reorderLevel, 0, 10_000_000);
    const defaultRate = parseFiniteNumber(req.body?.defaultRate, 0.01, 10_000_000);

    if (!ALLOWED_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Invalid material category.' });
      return;
    }
    if (name.length < 2 || brand.length < 1 || unit.length < 1) {
      res.status(400).json({ error: 'Material name, company/brand, and unit are required.' });
      return;
    }
    if (quantity === null || reorderLevel === null || defaultRate === null) {
      res.status(400).json({ error: 'Quantity, reorder threshold, and rate must be valid numbers.' });
      return;
    }

    const store = loadStore();
    const newItem: InventoryItem = {
      id: `inv-${crypto.randomBytes(5).toString('hex')}`,
      category,
      name,
      brand,
      unit,
      quantity,
      reorderLevel,
      defaultRate,
      updatedAt: new Date().toISOString(),
    };
    store.inventory.unshift(newItem);
    saveStore(store);
    res.status(201).json({ item: newItem, inventory: store.inventory });
  });

  app.patch('/api/inventory/:id', rateLimit(120, 60 * 1000), requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid item ID.' });
      return;
    }
    const store = loadStore();
    const item = store.inventory.find((entry) => entry.id === id);
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }

    if (req.body?.restockDelta !== undefined) {
      const delta = parseFiniteNumber(req.body.restockDelta, -10_000_000, 10_000_000);
      if (delta === null) {
        res.status(400).json({ error: 'Invalid stock adjustment amount.' });
        return;
      }
      item.quantity = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    }
    if (req.body?.quantity !== undefined) {
      const qty = parseFiniteNumber(req.body.quantity, 0, 10_000_000);
      if (qty === null) {
        res.status(400).json({ error: 'Invalid quantity.' });
        return;
      }
      item.quantity = qty;
    }
    if (req.body?.defaultRate !== undefined) {
      const rate = parseFiniteNumber(req.body.defaultRate, 0.01, 10_000_000);
      if (rate === null) {
        res.status(400).json({ error: 'Invalid rate.' });
        return;
      }
      item.defaultRate = rate;
    }
    if (req.body?.reorderLevel !== undefined) {
      const reorder = parseFiniteNumber(req.body.reorderLevel, 0, 10_000_000);
      if (reorder === null) {
        res.status(400).json({ error: 'Invalid reorder threshold.' });
        return;
      }
      item.reorderLevel = reorder;
    }
    if (req.body?.name !== undefined) {
      const name = sanitizeText(req.body.name, 80);
      if (name.length >= 2) item.name = name;
    }
    if (req.body?.brand !== undefined) {
      const brand = sanitizeText(req.body.brand, 60);
      if (brand.length >= 1) item.brand = brand;
    }

    item.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ item, inventory: store.inventory });
  });

  app.delete('/api/inventory/:id', rateLimit(120, 60 * 1000), requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid item ID.' });
      return;
    }
    const store = loadStore();
    const idx = store.inventory.findIndex((entry) => entry.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    store.inventory.splice(idx, 1);
    saveStore(store);
    res.json({ inventory: store.inventory });
  });

  app.post('/api/orders', rateLimit(120, 60 * 1000), requireOwnerAuth, (req, res) => {
    const store = loadStore();
    const rawItemId = req.body?.inventoryItemId;
    const inventoryItemId = isValidId(rawItemId) ? rawItemId : null;
    const linkedItem = inventoryItemId
      ? store.inventory.find((entry) => entry.id === inventoryItemId) || null
      : null;

    const category = (linkedItem ? linkedItem.category : req.body?.category) as MaterialCategory;
    if (!ALLOWED_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Valid material category is required.' });
      return;
    }

    const materialName = linkedItem ? linkedItem.name : sanitizeText(req.body?.materialName, 80);
    const brand = linkedItem ? linkedItem.brand : sanitizeText(req.body?.brand, 60);
    const unit = linkedItem ? linkedItem.unit : sanitizeText(req.body?.unit, 20);
    const quantity = parseFiniteNumber(req.body?.quantity, 0.01, 10_000_000);
    const rate = parseFiniteNumber(req.body?.rate, 0.01, 10_000_000);
    const workerName = sanitizeText(req.body?.workerName, 60);
    const customerSite = sanitizeText(req.body?.customerSite, 80);
    const status = (req.body?.status || 'Dispatched') as OrderStatus;
    const notes = sanitizeText(req.body?.notes, 160);
    const rawDate = sanitizeText(req.body?.orderDate, 10);
    const orderDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
    const deductStock = req.body?.deductStock !== false;

    if (materialName.length < 2 || unit.length < 1) {
      res.status(400).json({ error: 'Material name and unit are required.' });
      return;
    }
    if (quantity === null || rate === null) {
      res.status(400).json({ error: 'Quantity and rate must be positive numbers.' });
      return;
    }
    if (workerName.length < 2) {
      res.status(400).json({ error: 'Worker / labourer name is required.' });
      return;
    }
    if (customerSite.length < 2) {
      res.status(400).json({ error: 'Customer or delivery site name is required.' });
      return;
    }
    if (!ALLOWED_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    if (linkedItem && deductStock) {
      if (linkedItem.quantity < quantity) {
        res.status(400).json({
          error: `Insufficient stock for ${linkedItem.brand} ${linkedItem.name}. Available: ${linkedItem.quantity} ${linkedItem.unit}.`,
        });
        return;
      }
      linkedItem.quantity = Math.round((linkedItem.quantity - quantity) * 100) / 100;
      linkedItem.updatedAt = new Date().toISOString();
    }

    // Auto-register worker if new
    const existingWorker = store.workers.find(
      (w) => w.name.toLowerCase() === workerName.toLowerCase()
    );
    if (!existingWorker) {
      store.workers.push({
        id: `wrk-${crypto.randomBytes(4).toString('hex')}`,
        name: workerName,
        role: 'Field Worker',
        active: true,
        createdAt: new Date().toISOString(),
      });
    }

    const totalAmount = Math.round(quantity * rate * 100) / 100;
    const orderId = `SL-${store.nextOrderSeq}`;
    store.nextOrderSeq += 1;

    const order: OrderRecord = {
      id: orderId,
      inventoryItemId: linkedItem ? linkedItem.id : null,
      category,
      materialName,
      brand: brand || 'Standard',
      quantity,
      unit,
      rate,
      totalAmount,
      workerName,
      customerSite,
      status,
      notes,
      orderDate,
      createdAt: new Date().toISOString(),
    };

    store.orders.unshift(order);
    saveStore(store);

    res.status(201).json({
      order,
      orders: store.orders,
      inventory: store.inventory,
      workers: store.workers,
    });
  });

  app.patch('/api/orders/:id', rateLimit(120, 60 * 1000), requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const store = loadStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (req.body?.status !== undefined) {
      if (!ALLOWED_STATUSES.includes(req.body.status)) {
        res.status(400).json({ error: 'Invalid status.' });
        return;
      }
      order.status = req.body.status;
    }
    if (req.body?.notes !== undefined) {
      order.notes = sanitizeText(req.body.notes, 160);
    }
    saveStore(store);
    res.json({ order, orders: store.orders });
  });

  app.delete('/api/orders/:id', rateLimit(120, 60 * 1000), requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const restoreStock = req.query.restoreStock === 'true';
    const store = loadStore();
    const idx = store.orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const [removed] = store.orders.splice(idx, 1);

    if (restoreStock && removed.inventoryItemId) {
      const inv = store.inventory.find((item) => item.id === removed.inventoryItemId);
      if (inv) {
        inv.quantity = Math.round((inv.quantity + removed.quantity) * 100) / 100;
        inv.updatedAt = new Date().toISOString();
      }
    }

    saveStore(store);
    res.json({
      deletedId: removed.id,
      orders: store.orders,
      inventory: store.inventory,
    });
  });

  app.post('/api/workers', rateLimit(60, 60 * 1000), requireOwnerAuth, (req, res) => {
    const name = sanitizeText(req.body?.name, 60);
    const role = sanitizeText(req.body?.role, 40) || 'Yard Worker';
    if (name.length < 2) {
      res.status(400).json({ error: 'Worker name must be at least 2 characters.' });
      return;
    }
    const store = loadStore();
    const exists = store.workers.some((w) => w.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      res.status(409).json({ error: 'A worker with this name already exists.' });
      return;
    }
    const worker: Worker = {
      id: `wrk-${crypto.randomBytes(4).toString('hex')}`,
      name,
      role,
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.workers.push(worker);
    saveStore(store);
    res.status(201).json({ worker, workers: store.workers });
  });

  app.delete('/api/workers/:id', rateLimit(60, 60 * 1000), requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid worker ID.' });
      return;
    }
    const store = loadStore();
    const idx = store.workers.findIndex((w) => w.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Worker not found.' });
      return;
    }
    store.workers.splice(idx, 1);
    saveStore(store);
    res.json({ workers: store.workers });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Stoneledger running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
