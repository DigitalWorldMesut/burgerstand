import { useEffect, useState } from 'react';
import { ArrowRight, Check, ChefHat, List, PlusCircle, ShoppingCart, Trash2 } from 'lucide-react';
import {
  Burger, CARD_ORDER, Data, Order, GROUPS, TOPPINGS,
  emptyDraft, groupBurgers, load, normalize, nowTime, save,
} from './store';
import { screenInfo } from './screen';

type Tab = 'neu' | 'liste';
type Confirm = { kind: 'del'; no: number } | { kind: 'reset' } | null;
interface Toast { id: number; text: string; undo?: () => void }

function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

const countBurgers = (os: Order[]) => os.reduce((n, o) => n + o.burgers.length, 0);

/** One kind of burger on an order card: a big count, then each topping in its own frame. */
function BurgerGroup({ n, burger, muted }: { n: number; burger: Burger; muted?: boolean }) {
  const chip = 'inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg border-2 text-[15px] font-semibold whitespace-nowrap';
  return (
    <div className={cn('flex items-start gap-2.5', muted && 'opacity-60')}>
      <span
        className={cn(
          'shrink-0 min-w-[52px] h-10 px-2 rounded-xl text-[21px] font-extrabold tabular-nums flex items-center justify-center',
          n > 1 ? 'bg-amber-400 text-slate-900' : 'bg-green-500 text-slate-900',
        )}
      >
        {n}×
      </span>
      <div className="flex flex-wrap gap-1.5 min-w-0 pt-0.5">
        {burger.length === TOPPINGS.length ? (
          <span className={cn(chip, 'border-green-500 bg-green-600/20 text-green-300')}>
            <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" /> Mit allem
          </span>
        ) : burger.length === 0 ? (
          <span className={cn(chip, 'border-dashed border-slate-400 text-slate-200')}>Ohne alles</span>
        ) : (
          CARD_ORDER.filter((id) => burger.includes(id)).map((id) => TOPPINGS.find((t) => t.id === id)!).map((t) => (
            <span key={t.id} className={cn(chip, 'border-slate-500 bg-slate-900/40 text-white')}>
              <span aria-hidden="true">{t.icon}</span>
              {t.name}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState<Data>(load);
  const [tab, setTab] = useState<Tab>('neu');
  const [listTab, setListTab] = useState<'offen' | 'erledigt'>('offen');
  const [saved, setSaved] = useState<number | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [storageOk, setStorageOk] = useState(true);
  const [flash, setFlash] = useState<{ id: number; text: string } | null>(null); // short confirmation on the button
  const [nudge, setNudge] = useState(0); // time of a save attempt without "Hinzufügen": the button shakes
  // Burger from the cart shown in the tiles: `src` is the cart entry it was opened from, `b` the toppings shown
  const [open, setOpen] = useState<{ i: number; src: Burger; b: Burger } | null>(null);

  // Every change is written to the phone at once
  useEffect(() => {
    setStorageOk(save(data));
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(t);
  }, [flash]);

  useEffect(() => {
    if (highlight == null) return;
    const t = setTimeout(() => setHighlight(null), 1700);
    return () => clearTimeout(t);
  }, [highlight]);

  const { draft, orders, nextNo } = data;
  const cur = draft.current;
  const cart = draft.cart;
  // An opened burger is only valid while its cart entry is unchanged (saving, removing etc. close it)
  const opened = open && cart[open.i] === open.src ? open : null;
  const shown = opened ? opened.b : cur; // the burger the tiles show
  const openChanged = !!opened && opened.b.join() !== normalize(opened.src).join();
  // Saving needs at least one burger in the cart and nothing chosen that was not added or taken over yet
  const canSave = cart.length > 0 && cur.length === 0 && !openChanged;
  const allSel = shown.length === TOPPINGS.length;
  const openOrders = orders.filter((o) => !o.done);
  const doneOrders = orders.filter((o) => o.done).slice().reverse();
  const editing = draft.editing;

  const showToast = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo });

  const setCurrent = (b: Burger) => setData((d) => ({ ...d, draft: { ...d.draft, current: normalize(b) } }));

  const setShown = (b: Burger) => (opened ? setOpen({ ...opened, b: normalize(b) }) : setCurrent(b));
  const toggle = (id: string) => setShown(shown.includes(id) ? shown.filter((x) => x !== id) : [...shown, id]);
  const toggleAll = () => setShown(allSel ? [] : TOPPINGS.map((t) => t.id));

  // Tap a cart number: its burger appears in the tiles; tap it again to go back to the new burger
  const openBurger = (i: number) => setOpen(opened?.i === i ? null : { i, src: cart[i], b: [...cart[i]] });

  // The white button: adds the new burger, or takes over the changes of an opened one
  const commit = () => {
    if (opened) {
      setData((d) => ({ ...d, draft: { ...d.draft, cart: d.draft.cart.map((x, j) => (j === opened.i ? opened.b : x)) } }));
      setOpen(null);
      setFlash({ id: Date.now(), text: 'Übernommen' });
      return;
    }
    setData((d) => ({ ...d, draft: { ...d.draft, cart: [...d.draft.cart, normalize(d.draft.current)], current: [] } }));
    setFlash({ id: Date.now(), text: 'Hinzugefügt' });
  };

  const removeFromCart = (i: number) => {
    const gone = cart[i];
    setOpen(null);
    if (!gone) return;
    setData((d) => ({ ...d, draft: { ...d.draft, cart: d.draft.cart.filter((_, j) => j !== i) } }));
    showToast(`Burger ${i + 1} entfernt`, () =>
      setData((d) => ({ ...d, draft: { ...d.draft, cart: [...d.draft.cart.slice(0, i), gone, ...d.draft.cart.slice(i)] } })),
    );
  };

  const setNote = (note: string) => setData((d) => ({ ...d, draft: { ...d.draft, note } }));

  const saveOrder = () => {
    if (!canSave) {
      setNudge(Date.now());
      if (opened && openChanged) {
        showToast(`Erst „Burger ${opened.i + 1} übernehmen“ drücken`);
      } else {
        setOpen(null);
        showToast('Erst „Hinzufügen“ drücken');
      }
      return;
    }
    setOpen(null);
    const burgers = cart.map(normalize);
    const note = draft.note.trim();
    if (editing != null) {
      setData((d) => ({
        ...d,
        orders: d.orders.map((o) => (o.no === editing ? { ...o, burgers, note } : o)),
        draft: emptyDraft(),
      }));
      setTab('liste');
      setListTab('offen');
      setHighlight(editing);
      showToast(`#${editing} geändert`);
      return;
    }
    const no = nextNo;
    setData((d) => ({
      orders: [...d.orders, { no, time: nowTime(), burgers, note, done: false }],
      nextNo: no + 1,
      draft: emptyDraft(),
    }));
    setToast(null);
    setSaved(no);
  };

  const cancelEdit = () => {
    setData((d) => ({ ...d, draft: emptyDraft() }));
    setTab('liste');
  };

  const setDone = (no: number, done: boolean) =>
    setData((d) => ({
      ...d,
      orders: d.orders.map((o) => (o.no === no ? { ...o, done, doneAt: done ? nowTime() : undefined } : o)),
    }));

  const markDone = (no: number) => {
    setDone(no, true);
    showToast(`#${no} ist fertig`, () => {
      setDone(no, false);
      setHighlight(no);
    });
  };

  const bringBack = (no: number) => {
    setDone(no, false);
    setListTab('offen');
    setHighlight(no);
  };

  const editOrder = (o: Order) => {
    setData((d) => ({
      ...d,
      draft: { cart: o.burgers.map((b) => [...b]), current: [], note: o.note, editing: o.no },
    }));
    setToast(null);
    setTab('neu');
  };

  const deleteOrder = (no: number) => {
    const gone = orders.find((o) => o.no === no);
    setConfirm(null);
    if (!gone) return;
    setData((d) => ({
      ...d,
      orders: d.orders.filter((o) => o.no !== no),
      draft: d.draft.editing === no ? emptyDraft() : d.draft,
    }));
    showToast(`#${no} gelöscht`, () =>
      setData((d) => ({ ...d, orders: [...d.orders, gone].sort((a, b) => a.no - b.no) })),
    );
  };

  const resetDay = () => {
    const before = data;
    setConfirm(null);
    setData({ orders: [], nextNo: 1, draft: emptyDraft() });
    setListTab('offen');
    showToast('Neuer Tag: es geht los mit #1', () => setData(before));
  };

  const savedOrder = saved == null ? null : orders.find((o) => o.no === saved) ?? null;

  return (
    <div className="h-screen h-svh flex flex-col max-w-lg mx-auto relative">
      {/* Header */}
      <header className="shrink-0 border-b border-slate-800" style={{ paddingTop: 'var(--safe-top, env(safe-area-inset-top))' }}>
        <div className="min-h-[52px] px-4 py-1.5 flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold leading-tight min-w-0 break-words">
            {tab === 'liste' ? 'Bestellungen' : editing != null ? `Bestellung #${editing} ändern` : 'Neue Bestellung'}
          </h1>
          {tab === 'neu' && editing == null && (
            <span className="shrink-0 text-sm text-slate-300 border border-slate-700 rounded-full px-3 py-1.5 whitespace-nowrap">
              nächste Nr. <b className="text-green-400 tabular-nums">#{nextNo}</b>
            </span>
          )}
          {tab === 'neu' && editing != null && (
            <button
              onClick={cancelEdit}
              className="press shrink-0 min-h-[44px] px-3.5 rounded-xl border border-slate-600 text-slate-200 text-[15px] font-semibold"
            >
              Abbrechen
            </button>
          )}
        </div>
      </header>

      {!storageOk && (
        <div className="shrink-0 mx-4 mt-3 rounded-xl border border-red-500/60 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          Speichern auf dem Handy klappt gerade nicht. Bitte nicht im privaten Modus öffnen.
        </div>
      )}

      {/* New order */}
      {tab === 'neu' && (
        <>
          <main className="flex-1 min-h-0 overflow-y-auto">
            <div key="neu" className="anim-fade-in p-3 flex flex-col gap-2.5">
              <section className="bg-slate-800 border border-slate-700 rounded-2xl p-3 flex flex-col gap-2.5">
                {/* Cart: one number per added burger; tap a number to show that burger in the tiles */}
                <div className="flex items-start justify-between gap-2 min-h-[44px]">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 min-h-[44px]">
                    <h2 className="text-[17px] font-bold mr-0.5">Warenkorb</h2>
                    {cart.length === 0 ? (
                      <span className="text-[15px] text-slate-400">noch leer</span>
                    ) : (
                      cart.map((_, j) => (
                        <button
                          key={j}
                          onClick={() => openBurger(j)}
                          aria-pressed={opened?.i === j}
                          aria-label={`Burger ${j + 1}`}
                          className={cn(
                            'anim-pop-in press w-11 h-11 rounded-xl border-2 text-[17px] font-bold tabular-nums',
                            opened?.i === j
                              ? 'bg-green-500 border-green-500 text-slate-900'
                              : 'bg-green-600/20 border-green-500 text-green-400',
                          )}
                        >
                          {j + 1}
                        </button>
                      ))
                    )}
                  </div>
                </div>
                <button
                  onClick={toggleAll}
                  className={cn(
                    'press w-full min-h-[44px] rounded-xl font-semibold text-[15px] border-2',
                    allSel
                      ? 'bg-red-600/20 border-red-500 text-red-400'
                      : 'bg-green-600/20 border-green-500 text-green-400',
                  )}
                >
                  {allSel ? '✕ Alle abwählen' : '✓ Alle auswählen'}
                </button>
                {GROUPS.map((g) => (
                  <div key={g} className="flex flex-col gap-1.5">
                    <h3 className="text-[13px] font-semibold uppercase tracking-wider text-slate-400">{g}</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {TOPPINGS.filter((t) => t.group === g).map((t) => {
                        const sel = shown.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            onClick={() => toggle(t.id)}
                            aria-pressed={sel}
                            className={cn(
                              'press-tile relative min-h-[54px] px-2 py-1 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5',
                              sel ? 'bg-green-600/20 border-green-500' : 'bg-slate-700/60 border-slate-600',
                            )}
                          >
                            <span className="text-[24px] leading-none" aria-hidden="true">{t.icon}</span>
                            <span className="text-[15px] font-semibold leading-tight text-center hyphens-auto break-words max-w-full">{t.name}</span>
                            {sel && (
                              <span className="anim-badge-pop absolute top-1.5 right-1.5 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                                <Check className="w-3 h-3 text-white" strokeWidth={3.5} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {/* The free cell next to Cheddar: remove the opened burger without shifting anything */}
                      {g === GROUPS[0] && opened && (
                        <button
                          onClick={() => removeFromCart(opened.i)}
                          className="anim-fade-in-scale press-tile min-h-[54px] px-2 py-1 rounded-xl border-2 border-red-900 bg-red-950/40 text-red-400 flex flex-col items-center justify-center gap-0.5"
                        >
                          <Trash2 className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
                          <span className="text-[15px] font-semibold leading-tight text-center">Burger {opened.i + 1} entfernen</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </section>
              <button
                key={nudge}
                onClick={commit}
                className={cn(
                  'press min-h-[52px] rounded-2xl text-[17px] font-bold flex items-center justify-center gap-2',
                  nudge ? 'anim-shake' : '',
                  flash ? 'bg-green-600 text-white' : 'bg-slate-100 text-slate-900',
                )}
              >
                {flash ? (
                  <>
                    <Check className="w-5 h-5" strokeWidth={3} /> {flash.text}
                  </>
                ) : opened ? (
                  <>
                    <Check className="w-5 h-5" strokeWidth={3} /> Burger {opened.i + 1} übernehmen
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-5 h-5" strokeWidth={2.4} /> Hinzufügen
                  </>
                )}
              </button>
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                Notiz (optional)
                <input
                  value={draft.note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="z. B. roter Pulli"
                  enterKeyHint="done"
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-600 bg-slate-800 text-white text-base placeholder:text-slate-500 outline-none focus:border-green-500"
                />
              </label>
            </div>
          </main>
          <div className="shrink-0 px-3 py-2.5 border-t border-slate-800 bg-slate-900">
            <button
              onClick={saveOrder}
              className={cn(
                'press w-full h-[56px] rounded-2xl text-xl font-bold',
                canSave ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-slate-700 text-slate-400',
              )}
            >
              {editing != null ? 'Änderung speichern' : 'Speichern'} ·{' '}
              <span key={cart.length} className="anim-badge-pop inline-block tabular-nums">{cart.length}</span> Burger
            </button>
          </div>
        </>
      )}

      {/* List */}
      {tab === 'liste' && (
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div key="liste" className="anim-fade-in p-4 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-800 border border-slate-700 rounded-2xl">
              {(['offen', 'erledigt'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setListTab(k)}
                  className={cn(
                    'press min-h-[44px] rounded-xl text-[15px] font-semibold',
                    listTab === k ? 'bg-slate-700 text-white' : 'text-slate-400',
                  )}
                >
                  {k === 'offen' ? `Offen (${countBurgers(openOrders)} Burger)` : `Erledigt (${countBurgers(doneOrders)} Burger)`}
                </button>
              ))}
            </div>

            {listTab === 'offen' &&
              (openOrders.length === 0 ? (
                <p className="py-8 px-4 text-center text-base text-slate-400 border border-dashed border-slate-700 rounded-2xl">
                  Keine offenen Bestellungen.
                </p>
              ) : (
                openOrders.map((o) => (
                  <article
                    key={o.no}
                    className={cn(
                      'anim-card-enter bg-slate-800 border border-slate-700 rounded-2xl px-4 pt-3.5 pb-4 flex flex-col gap-2.5',
                      highlight === o.no && 'anim-highlight',
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[44px] font-extrabold leading-none tracking-tight tabular-nums">#{o.no}</span>
                      <span className="text-sm text-slate-400 whitespace-nowrap">
                        {o.time} · {o.burgers.length} Burger
                      </span>
                    </div>
                    {/* One block per kind of burger, separated by a line across the whole card */}
                    <div className="-mx-4 flex flex-col divide-y-2 divide-slate-500">
                      {groupBurgers(o.burgers).map((g) => (
                        <div key={g.burger.join(',')} className="px-4 py-3 first:pt-0.5 last:pb-0.5">
                          <BurgerGroup n={g.n} burger={g.burger} />
                        </div>
                      ))}
                    </div>
                    {o.note && (
                      <p className="text-[15px] text-amber-300 bg-amber-300/10 border border-amber-300/35 rounded-xl px-2.5 py-2 break-words">
                        Notiz: {o.note}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => markDone(o.no)}
                        className="press flex-1 min-w-0 min-h-[52px] rounded-2xl bg-green-600 hover:bg-green-700 text-white text-lg font-bold flex items-center justify-center gap-2"
                      >
                        <Check className="w-5 h-5 shrink-0 max-[359px]:hidden" strokeWidth={3} />
                        Fertig
                      </button>
                      <button
                        onClick={() => editOrder(o)}
                        className="press shrink-0 min-h-[52px] px-3 rounded-2xl border border-slate-600 text-slate-200 text-[15px] font-semibold"
                      >
                        Ändern
                      </button>
                      <button
                        onClick={() => setConfirm({ kind: 'del', no: o.no })}
                        className="press shrink-0 min-h-[52px] px-3 rounded-2xl border border-red-900 text-red-400 text-[15px] font-semibold"
                      >
                        Löschen
                      </button>
                    </div>
                  </article>
                ))
              ))}

            {listTab === 'erledigt' &&
              (doneOrders.length === 0 ? (
                <p className="py-8 px-4 text-center text-base text-slate-400 border border-dashed border-slate-700 rounded-2xl">
                  Noch nichts erledigt.
                </p>
              ) : (
                doneOrders.map((o) => (
                  <article
                    key={o.no}
                    className="anim-card-enter bg-slate-800/50 border border-slate-800 rounded-2xl px-4 py-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[32px] font-extrabold leading-none text-slate-400 tabular-nums">#{o.no}</span>
                      <span className="text-sm text-slate-400">fertig um {o.doneAt}</span>
                    </div>
                    <div className="-mx-4 flex flex-col divide-y-2 divide-slate-700">
                      {groupBurgers(o.burgers).map((g) => (
                        <div key={g.burger.join(',')} className="px-4 py-3 first:pt-0.5 last:pb-0.5">
                          <BurgerGroup n={g.n} burger={g.burger} muted />
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => bringBack(o.no)}
                      className="press self-start min-h-[44px] px-3.5 rounded-xl border border-slate-600 text-slate-200 text-[15px] font-semibold"
                    >
                      Zurückholen
                    </button>
                  </article>
                ))
              ))}

            <button
              onClick={() => setConfirm({ kind: 'reset' })}
              className="press mt-3 min-h-[48px] rounded-2xl border border-red-900 text-red-400 text-[15px] font-semibold"
            >
              Neuer Tag – alles löschen
            </button>
            {/* Temporary: screen values for checking the iPhone app from a screenshot */}
            <p className="text-[13px] text-slate-500 text-center break-words">{screenInfo()}</p>
          </div>
        </main>
      )}

      {/* Tab bar */}
      <nav
        className="shrink-0 grid grid-cols-2 bg-[#0b1222] border-t border-slate-800"
        style={{ paddingBottom: 'var(--safe-bottom, env(safe-area-inset-bottom))' }}
      >
        {(
          [
            ['neu', 'Neue Bestellung', PlusCircle],
            ['liste', `Liste (${countBurgers(openOrders)} Burger)`, List],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              'press h-[68px] border-t-[3px] flex flex-col items-center justify-center gap-1 text-sm font-semibold',
              tab === k ? 'border-green-400 text-green-400' : 'border-transparent text-slate-400',
            )}
          >
            <Icon className="w-[22px] h-[22px]" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Toast */}
      {toast && (
        <div
          key={toast.id}
          className="anim-slide-in-up fixed left-3 right-3 z-30 mx-auto max-w-[calc(32rem-24px)] min-h-[52px] pl-4 pr-1.5 py-1.5 rounded-2xl bg-slate-100 text-slate-900 flex items-center justify-between gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
          style={{ bottom: `calc(${tab === 'neu' ? 164 : 80}px + var(--safe-bottom, env(safe-area-inset-bottom)))` }}
          role="status"
        >
          <span className="text-[15px] font-semibold">{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="press shrink-0 min-h-[44px] px-3.5 rounded-xl border border-slate-900 text-[15px] font-bold"
            >
              Rückgängig
            </button>
          )}
        </div>
      )}

      {/* Saved: the number, big */}
      {savedOrder && (
        <div className="anim-fade-in fixed inset-0 z-40 bg-[#052e16] overflow-y-auto">
          <div
            className="min-h-full max-w-lg mx-auto px-6 py-8 flex flex-col items-center justify-center gap-3.5 text-center"
            style={{ paddingTop: 'max(32px, var(--safe-top, env(safe-area-inset-top)))', paddingBottom: 'max(32px, var(--safe-bottom, env(safe-area-inset-bottom)))' }}
          >
            <div className="anim-bounce-once w-16 h-16 rounded-full bg-green-500 flex items-center justify-center">
              <Check className="w-9 h-9 text-white" strokeWidth={3} />
            </div>
            <p className="text-xl font-semibold text-green-200">Gespeichert – Bestellnummer</p>
            <p
              className={cn(
                'anim-pop-in font-extrabold leading-none tracking-tighter tabular-nums',
                savedOrder.no >= 100 ? 'text-[112px]' : 'text-[150px]',
              )}
            >
              #{savedOrder.no}
            </p>
            {savedOrder.note && <p className="text-[15px] text-amber-300">Notiz: {savedOrder.note}</p>}
            <p className="text-[15px] text-green-200">Sag dem Kunden diese Nummer.</p>
            <div className="w-full flex flex-col gap-2.5 mt-3">
              {/* To the list = to the preparation: the eye-catching way out */}
              <button
                onClick={() => {
                  setSaved(null);
                  setTab('liste');
                  setListTab('offen');
                }}
                className="press min-h-[72px] pl-4 pr-3 py-2 rounded-2xl bg-amber-400 text-slate-900 flex items-center gap-3 text-left shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
              >
                <ChefHat className="w-8 h-8 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[21px] font-extrabold leading-tight">Zur Liste</span>
                  <span className="text-[15px] font-semibold leading-tight opacity-80">weiter zur Zubereitung</span>
                </span>
                <span className="shrink-0 w-11 h-11 rounded-full bg-slate-900 text-amber-300 flex items-center justify-center">
                  <ArrowRight className="anim-nudge w-6 h-6" strokeWidth={3} aria-hidden="true" />
                </span>
              </button>
              <button
                onClick={() => setSaved(null)}
                className="press min-h-[56px] rounded-2xl border-2 border-white/70 text-white text-[17px] font-bold flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" /> Nächste Bestellung
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation sheet */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div className="anim-fade-in modal-backdrop absolute inset-0 bg-black/70" onClick={() => setConfirm(null)} />
          <div
            className="anim-slide-up relative w-full max-w-lg mx-auto bg-slate-800 border-t border-slate-700 rounded-t-3xl px-4 pt-5 flex flex-col gap-3"
            style={{ paddingBottom: 'max(24px, var(--safe-bottom, env(safe-area-inset-bottom)))' }}
            role="dialog"
            aria-modal="true"
          >
            <h2 className="text-xl font-bold">
              {confirm.kind === 'del' ? `Bestellung #${confirm.no} löschen?` : 'Neuer Tag?'}
            </h2>
            <p className="text-[15px] leading-relaxed text-slate-300">
              {confirm.kind === 'del'
                ? 'Die Bestellung verschwindet aus der Liste.'
                : 'Alle Bestellungen werden gelöscht. Die Nummern starten wieder bei #1.'}
            </p>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <button
                onClick={() => setConfirm(null)}
                className="press min-h-[52px] rounded-2xl border border-slate-600 text-slate-200 text-base font-semibold"
              >
                Abbrechen
              </button>
              <button
                onClick={() => (confirm.kind === 'del' ? deleteOrder(confirm.no) : resetDay())}
                className="press min-h-[52px] rounded-2xl bg-red-700 text-white text-base font-bold"
              >
                {confirm.kind === 'del' ? 'Löschen' : 'Alles löschen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
