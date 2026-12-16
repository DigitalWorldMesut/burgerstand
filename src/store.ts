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

/** Order of the toppings on the order cards = the order they go on the burger (cheddar always first). */
export const CARD_ORDER = ['cheddar', 'sosse', 'ketchup', 'gurken', 'jalapenos', 'zwiebeln', 'salat'];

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

/**
 * The order currently being taken (or an order being changed, when `editing` is set).
 * `cart` holds the burgers already added with "Hinzufügen"; `current` is the burger being put together.
 */
export interface Draft {
  cart: Burger[];
  current: Burger;
  note: string;
  editing: number | null;
}

export interface Data {
  orders: Order[];
  nextNo: number;
  draft: Draft;
}

const KEY = 'burgerstand.v1';

export const emptyDraft = (): Draft => ({ cart: [], current: [], note: '', editing: null });

export function normalize(b: Burger): Burger {
  return TOPPINGS.filter((t) => b.includes(t.id)).map((t) => t.id);
}

function isBurger(x: unknown): x is Burger {
  return Array.isArray(x) && x.every((id) => typeof id === 'string');
}

function isBurgerList(x: unknown): x is Burger[] {
  return Array.isArray(x) && x.length > 0 && x.every(isBurger);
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
      const dr = d.draft as (Partial<Draft> & { burgers?: unknown; active?: unknown }) | undefined;
      let draft = emptyDraft();
      if (dr && typeof dr.note === 'string') {
        const editing = typeof dr.editing === 'number' && orders.some((o) => o.no === dr.editing) ? dr.editing : null;
        if (Array.isArray(dr.cart) && dr.cart.every(isBurger) && isBurger(dr.current)) {
          draft = { cart: dr.cart, current: dr.current, note: dr.note, editing };
        } else if (isBurgerList(dr.burgers) && typeof dr.active === 'number') {
          // Draft saved by the earlier version (all burgers in one list, one of them open):
          // the open one goes back to the toppings, the others into the cart.
          const a = Math.min(Math.max(0, dr.active), dr.burgers.length - 1);
          draft = { cart: dr.burgers.filter((_, i) => i !== a), current: dr.burgers[a], note: dr.note, editing };
        }
      }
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

/** Equal burgers of one order grouped, in order of first appearance. */
export function groupBurgers(bs: Burger[]): { n: number; burger: Burger }[] {
  const m: { key: string; n: number; burger: Burger }[] = [];
  for (const b of bs) {
    const burger = normalize(b);
    const key = burger.join(',');
    const hit = m.find((x) => x.key === key);
    if (hit) hit.n++;
    else m.push({ key, n: 1, burger });
  }
  return m.map(({ n, burger }) => ({ n, burger }));
}

export function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
