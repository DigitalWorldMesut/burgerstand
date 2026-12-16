// Data model and storage. Everything stays on this device (localStorage); there is no server.

export interface Topping {
  id: string;
  name: string;
  icon: string;
  group: string;
}

// Icons as in the Festkasse toppings table; the two sauces have no counterpart there.
export const TOPPINGS: Topping[] = [
  { id: 'cheddar', name: 'Cheddar', icon: '🧀', group: 'Käse' },
  { id: 'salat', name: 'Salat', icon: '🥬', group: 'Gemüse' },
  { id: 'jalapenos', name: 'Jalapeños', icon: '🌶️', group: 'Gemüse' },
  { id: 'gurken', name: 'Gewürzgurken', icon: '🥒', group: 'Gemüse' },
  { id: 'zwiebeln', name: 'Zwiebeln', icon: '🧅', group: 'Gemüse' },
  { id: 'sosse', name: 'Burgersoße', icon: '🥣', group: 'Saucen' },
  { id: 'ketchup', name: 'Ketchup', icon: '🍅', group: 'Saucen' },
];

export const GROUPS = ['Käse', 'Gemüse', 'Saucen'];

/** One burger = the ids of its toppings, always in TOPPINGS order (so equal burgers compare equal). */
export type Burger = string[];

export interface Order {
  no: number;
  time: string;
  burgers: Burger[];
  note: string;
  done: boolean;
  doneAt?: string;
}

/** The order currently being taken (or an order being changed, when `editing` is set). */
export interface Draft {
  burgers: Burger[];
  active: number;
  note: string;
  editing: number | null;
}

export interface Data {
  orders: Order[];
  nextNo: number;
  draft: Draft;
}

const KEY = 'burgerstand.v1';

export const emptyDraft = (): Draft => ({ burgers: [[]], active: 0, note: '', editing: null });

export function normalize(b: Burger): Burger {
  return TOPPINGS.filter((t) => b.includes(t.id)).map((t) => t.id);
}

function isBurgerList(x: unknown): x is Burger[] {
  return Array.isArray(x) && x.length > 0 && x.every((b) => Array.isArray(b) && b.every((id) => typeof id === 'string'));
}

function isOrder(x: unknown): x is Order {
  const o = x as Order;
  return !!o && typeof o.no === 'number' && typeof o.time === 'string' && isBurgerList(o.burgers) && typeof o.done === 'boolean';
}

export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<Data>;
      const orders = Array.isArray(d.orders) ? d.orders.filter(isOrder).map((o) => ({ ...o, note: typeof o.note === 'string' ? o.note : '' })) : [];
      const highest = orders.reduce((m, o) => Math.max(m, o.no), 0);
      const nextNo = typeof d.nextNo === 'number' && d.nextNo > highest ? d.nextNo : highest + 1;
      const dr = d.draft;
      const draft =
        dr && isBurgerList(dr.burgers) && typeof dr.active === 'number' && typeof dr.note === 'string'
          ? { burgers: dr.burgers, active: Math.min(Math.max(0, dr.active), dr.burgers.length - 1), note: dr.note, editing: typeof dr.editing === 'number' && orders.some((o) => o.no === dr.editing) ? dr.editing : null }
          : emptyDraft();
      return { orders, nextNo, draft };
    }
  } catch {
    // unreadable storage: start empty
  }
  return { orders: [], nextNo: 1, draft: emptyDraft() };
}

export function save(d: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

export function describe(b: Burger): string {
  if (b.length === 0) return 'ohne alles';
  if (b.length === TOPPINGS.length) return 'mit allem';
  return TOPPINGS.filter((t) => b.includes(t.id)).map((t) => t.name).join(', ');
}

/** Equal burgers of one order grouped: "2×  Salat, Ketchup". */
export function lines(bs: Burger[]): { qty: string; text: string }[] {
  const m: { text: string; n: number }[] = [];
  for (const b of bs) {
    const text = describe(b);
    const hit = m.find((x) => x.text === text);
    if (hit) hit.n++;
    else m.push({ text, n: 1 });
  }
  return m.map((x) => ({ qty: `${x.n}×`, text: x.text }));
}

export function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
