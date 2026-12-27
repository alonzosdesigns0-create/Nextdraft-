import { FormEvent, useMemo, useState } from 'react';
import {
  DollarSign,
  Download,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatMoney,
  getOrderBalanceUsd,
  getOrderCollectedUsd,
  ORDER_STATUSES,
  PACKAGE_LIST,
  PACKAGES,
  PAYMENT_METHODS,
} from '../lib/constants';
import { exportOrdersCsv } from '../lib/storage';
import {
  OrderRecord,
  OrderStatus,
  PackageId,
  StudioSettings,
} from '../types';

interface OrdersTabProps {
  orders: OrderRecord[];
  settings: StudioSettings;
  onAddOrder: (order: Omit<OrderRecord, 'id' | 'createdAt' | 'payments'>) => void;
  onUpdateOrderStatus: (id: string, status: OrderStatus) => void;
  onRecordPayment: (
    orderId: string,
    payment: { amountUsd: number; method: string; date: string; note: string }
  ) => void;
  onRemoveOrder: (id: string) => void;
  onClearSamples: () => void;
  onOpenOrderInStudio: (order: OrderRecord) => void;
  onNotify: (msg: string) => void;
}

export function OrdersTab({
  orders,
  settings,
  onAddOrder,
  onUpdateOrderStatus,
  onRecordPayment,
  onRemoveOrder,
  onClearSamples,
  onOpenOrderInStudio,
  onNotify,
}: OrdersTabProps) {
  const [filterStatus, setFilterStatus] = useState<'ALL' | OrderStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // New Order form state
  const [client, setClient] = useState('');
  const [country, setCountry] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [pkgId, setPkgId] = useState<PackageId>('bundle');
  const [status, setStatus] = useState<OrderStatus>('Lead');
  const [dueLabel, setDueLabel] = useState('24 hours');
  const [notes, setNotes] = useState('');

  // Payment logger modal state
  const [paymentOrderId, setPaymentOrderId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('');

  const activePaymentOrder = orders.find((o) => o.id === paymentOrderId) || null;

  const totals = useMemo(() => {
    let totalBooked = 0;
    let totalCollected = 0;
    let totalPending = 0;
    for (const o of orders) {
      totalBooked += o.amountUsd;
      const got = getOrderCollectedUsd(o);
      totalCollected += got;
      totalPending += Math.max(0, o.amountUsd - got);
    }
    return {
      count: orders.length,
      booked: Math.round(totalBooked * 100) / 100,
      collected: Math.round(totalCollected * 100) / 100,
      pending: Math.round(totalPending * 100) / 100,
    };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = filterStatus === 'ALL' || o.status === filterStatus;
      const matchSearch =
        !q ||
        `${o.client} ${o.country} ${o.targetRole} ${o.pkgLabel}`
          .toLowerCase()
          .includes(q);
      return matchStatus && matchSearch;
    });
  }, [filterStatus, orders, searchQuery]);

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!client.trim()) return;
    const pkg = PACKAGES[pkgId];
    onAddOrder({
      client: client.trim(),
      country: country.trim() || 'Caribbean / Remote',
      pkgId,
      pkgLabel: pkg.name,
      amountUsd: pkg.usd,
      status,
      targetRole: targetRole.trim(),
      dueLabel: dueLabel.trim() || (pkgId === 'express' ? '12 hours' : '24 hours'),
      notes: notes.trim(),
    });
    setClient('');
    setCountry('');
    setTargetRole('');
    setNotes('');
  };

  const handleOpenPayment = (order: OrderRecord) => {
    const remaining = getOrderBalanceUsd(order);
    setPaymentOrderId(order.id);
    setPayAmount(remaining > 0 ? remaining.toString() : order.amountUsd.toString());
    setPayNote(remaining === order.amountUsd ? 'Deposit' : 'Final balance');
    setPayDate(new Date().toISOString().slice(0, 10));
  };

  const handlePaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activePaymentOrder) return;
    const num = parseFloat(payAmount);
    if (!Number.isFinite(num) || num <= 0) {
      onNotify('Enter a valid positive payment amount in USD.');
      return;
    }
    onRecordPayment(activePaymentOrder.id, {
      amountUsd: Math.round(num * 100) / 100,
      method: payMethod,
      date: payDate,
      note: payNote.trim(),
    });
    setPaymentOrderId(null);
  };

  const secondaryCode = settings.currency === 'USD' ? 'TTD' : settings.currency;
  const secondaryValue = formatMoney(
    totals.booked,
    secondaryCode,
    settings.customRates
  );

  return (
    <div className="space-y-6 panel-reveal">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Total Orders</div>
          <div className="font-display text-3xl font-extrabold text-navy mt-1 tabular-nums">
            {totals.count}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {orders.filter((o) => o.status !== 'Delivered').length} active in queue
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Collected (USD)</div>
          <div className="font-display text-3xl font-extrabold text-tealbrand-dark mt-1 tabular-nums">
            ${totals.collected.toLocaleString('en-US', { minimumFractionDigits: totals.collected % 1 ? 2 : 0 })}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Exact sum of logged payments
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Pending Balance</div>
          <div className="font-display text-3xl font-extrabold text-amber-700 mt-1 tabular-nums">
            ${totals.pending.toLocaleString('en-US', { minimumFractionDigits: totals.pending % 1 ? 2 : 0 })}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Awaiting deposit or final payout
          </div>
        </div>
        <div className="bg-navy text-white rounded-xl border border-gold/50 p-5">
          <div className="text-xs font-medium text-slate-300">
            Booked Value ({secondaryCode})
          </div>
          <div className="font-display text-3xl font-extrabold text-gold-light mt-1 tabular-nums">
            {secondaryValue}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            1 USD = {settings.customRates[secondaryCode]} {secondaryCode}
          </div>
        </div>
      </div>

      {/* Add Order Form */}
      <form
        onSubmit={handleAddSubmit}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-bold text-navy">
            Log new client order
          </h2>
          <span className="text-xs text-slate-500">
            Automatically creates an isolated CV draft in Studio.
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            required
            value={client}
            onChange={(e) => setClient(e.target.value)}
            placeholder="Client name *"
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
          />
          <input
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            placeholder="Country / Island"
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
          />
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Target role"
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
          />
          <select
            value={pkgId}
            onChange={(e) => setPkgId(e.target.value as PackageId)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          >
            {PACKAGE_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (${p.usd})
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-tealbrand hover:bg-tealbrand-dark text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Order
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={dueLabel}
            onChange={(e) => setDueLabel(e.target.value)}
            placeholder="Due window (e.g., Tomorrow 5pm)"
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Intake notes / pending client questions..."
            className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
          />
        </div>
      </form>

      {/* Filter Toolbar + Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client, country, or role…"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter orders by status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'ALL' | OrderStatus)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-navy"
            >
              <option value="ALL">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            {orders.some((o) => o.sample) && (
              <button
                type="button"
                onClick={onClearSamples}
                className="text-xs font-medium text-slate-600 hover:text-rose-600 cursor-pointer"
              >
                Clear Samples
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                exportOrdersCsv(orders);
                onNotify('Exported orders CSV.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-navy cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="px-4 py-2.5">Client</th>
                <th className="px-4 py-2.5">Location</th>
                <th className="px-4 py-2.5">Package</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5 text-right">Collected</th>
                <th className="px-4 py-2.5 text-right">Balance</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleOrders.map((ord) => {
                const collected = getOrderCollectedUsd(ord);
                const balance = getOrderBalanceUsd(ord);
                return (
                  <tr key={ord.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-navy">
                        {ord.client}
                        {ord.sample && (
                          <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                            · Sample
                          </span>
                        )}
                      </div>
                      {ord.targetRole && (
                        <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                          {ord.targetRole}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {ord.country || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      <div>{ord.pkgLabel}</div>
                      <div className="text-[11px] text-slate-400">{ord.dueLabel}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-navy tabular-nums whitespace-nowrap">
                      ${ord.amountUsd.toFixed(2)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        collected >= ord.amountUsd
                          ? 'text-tealbrand-dark'
                          : collected > 0
                            ? 'text-amber-700'
                            : 'text-slate-400'
                      }`}
                    >
                      ${collected.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      ${balance.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <select
                        value={ord.status}
                        onChange={(e) =>
                          onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                        }
                        className="px-2 py-1 text-xs font-medium rounded-md border border-slate-200 bg-white text-navy"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleOpenPayment(ord)}
                          className="inline-flex items-center gap-1 font-semibold text-navy hover:text-tealbrand-dark cursor-pointer"
                          title="Log exact payment received"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenOrderInStudio(ord)}
                          className="inline-flex items-center gap-1 font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveOrder(ord.id)}
                          aria-label={`Remove ${ord.client}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleOrders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-400">
                    No matching orders found. Add a client above or log a lead from the Storefront.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exact Payment Entry Modal */}
      {activePaymentOrder && (
        <div
          className="fixed inset-0 z-50 bg-navy/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="payment-modal-title" className="font-display text-lg font-bold text-navy">
                  Log payment — {activePaymentOrder.client}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Total ${activePaymentOrder.amountUsd.toFixed(2)} · Collected $
                  {getOrderCollectedUsd(activePaymentOrder).toFixed(2)} · Balance $
                  {getOrderBalanceUsd(activePaymentOrder).toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentOrderId(null)}
                className="text-slate-400 hover:text-navy cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activePaymentOrder.payments.length > 0 && (
              <div className="space-y-1.5 border-y border-slate-100 py-3 text-xs">
                <div className="font-semibold text-slate-600">Recorded payments</div>
                {activePaymentOrder.payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-slate-600 tabular-nums">
                    <span>
                      {p.date} · {p.method} {p.note ? `(${p.note})` : ''}
                    </span>
                    <span className="font-mono font-semibold text-tealbrand-dark">
                      ${p.amountUsd.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Amount (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Method
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g., 50% deposit via bank transfer"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentOrderId(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-navy cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold cursor-pointer"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
