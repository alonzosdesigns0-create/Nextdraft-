import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { OrdersTab } from './components/OrdersTab';
import { ScriptsTab } from './components/ScriptsTab';
import { StorefrontTab } from './components/StorefrontTab';
import { StudioTab } from './components/StudioTab';
import {
  createBlankDocument,
  getOrderCollectedUsd,
  PACKAGES,
  SAMPLE_DOCUMENT,
} from './lib/constants';
import {
  createDocumentForOrder,
  exportBackupJson,
  loadActiveDocId,
  loadDocuments,
  loadOrders,
  loadSettings,
  saveActiveDocId,
  saveDocuments,
  saveOrders,
  saveSettings,
  StudioBackupPayload,
} from './lib/storage';
import {
  ActiveTab,
  ClientDocument,
  CurrencyCode,
  DocTheme,
  OrderRecord,
  OrderStatus,
  PackageId,
  StudioSettings,
} from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('storefront');
  const [settings, setSettings] = useState<StudioSettings>(() => loadSettings());
  const [orders, setOrders] = useState<OrderRecord[]>(() => loadOrders());
  const [documents, setDocuments] = useState<Record<string, ClientDocument>>(() =>
    loadDocuments()
  );
  const [activeDocId, setActiveDocId] = useState<string>(() =>
    loadActiveDocId(loadDocuments())
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Persist changes reliably
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  useEffect(() => {
    saveDocuments(documents);
  }, [documents]);

  useEffect(() => {
    saveActiveDocId(activeDocId);
  }, [activeDocId]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const openSpotsRemaining = useMemo(() => {
    const activeNonSample = orders.filter(
      (o) => !o.sample && o.status !== 'Delivered'
    ).length;
    return Math.max(0, (settings.spots || 3) - activeNonSample);
  }, [orders, settings.spots]);

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateSettings = (patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeCurrency = (code: CurrencyCode) => {
    handleUpdateSettings({ currency: code });
  };

  const handleChangeTheme = (docTheme: DocTheme) => {
    handleUpdateSettings({ docTheme });
  };

  const handleUpdateDoc = (id: string, patch: Partial<ClientDocument>) => {
    setDocuments((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      return {
        ...prev,
        [id]: { ...existing, ...patch },
      };
    });
  };

  const handleCreateBlankDoc = () => {
    const fresh = createBlankDocument();
    setDocuments((prev) => ({ ...prev, [fresh.id]: fresh }));
    setActiveDocId(fresh.id);
    setActiveTab('studio');
    notify('Started a new isolated client draft.');
  };

  const handleLoadSampleDoc = () => {
    setDocuments((prev) => ({
      ...prev,
      [SAMPLE_DOCUMENT.id]: {
        ...SAMPLE_DOCUMENT,
        updatedAt: new Date().toISOString(),
      },
    }));
    setActiveDocId(SAMPLE_DOCUMENT.id);
    setActiveTab('studio');
    notify('Loaded sample client CV & cover letter.');
  };

  const handleDeleteDoc = (id: string) => {
    setDocuments((prev) => {
      const next = { ...prev };
      delete next[id];
      const remainingIds = Object.keys(next);
      if (remainingIds.length === 0) {
        const fresh = createBlankDocument();
        next[fresh.id] = fresh;
        setActiveDocId(fresh.id);
      } else if (activeDocId === id) {
        setActiveDocId(remainingIds[0]);
      }
      return next;
    });
    notify('Client draft deleted.');
  };

  const handleLogLead = (lead: {
    client: string;
    country: string;
    pkgId: PackageId;
    targetRole: string;
    paymentMethod: string;
  }) => {
    const pkg = PACKAGES[lead.pkgId];
    const orderId = `ord-${Date.now()}`;
    const newOrder: OrderRecord = {
      id: orderId,
      client: lead.client,
      country: lead.country,
      pkgId: lead.pkgId,
      pkgLabel: pkg.name,
      amountUsd: pkg.usd,
      payments: [],
      status: 'Lead',
      targetRole: lead.targetRole,
      createdAt: new Date().toISOString(),
      dueLabel: lead.pkgId === 'express' ? '12 hours' : '24 hours',
      notes: `Preferred payment: ${lead.paymentMethod}`,
    };
    setOrders((prev) => [newOrder, ...prev]);
    const doc = createDocumentForOrder(newOrder);
    setDocuments((prev) => ({ ...prev, [doc.id]: doc }));
    notify(`Logged ${lead.client} in Orders with a linked Studio draft.`);
  };

  const handleAddOrder = (
    orderInput: Omit<OrderRecord, 'id' | 'createdAt' | 'payments'>
  ) => {
    const newOrder: OrderRecord = {
      ...orderInput,
      id: `ord-${Date.now()}`,
      createdAt: new Date().toISOString(),
      payments: [],
    };
    setOrders((prev) => [newOrder, ...prev]);
    const doc = createDocumentForOrder(newOrder);
    setDocuments((prev) => ({ ...prev, [doc.id]: doc }));
    notify(`Added order and Studio draft for ${newOrder.client}.`);
  };

  const handleUpdateOrderStatus = (id: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status } : o))
    );
  };

  const handleRecordPayment = (
    orderId: string,
    payment: { amountUsd: number; method: string; date: string; note: string }
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const nextPayments = [
          ...o.payments,
          { id: `pay-${Date.now()}`, ...payment },
        ];
        const nextOrder = { ...o, payments: nextPayments };
        const collected = getOrderCollectedUsd(nextOrder);
        let nextStatus = o.status;
        if (collected >= o.amountUsd && o.status !== 'Delivered') {
          nextStatus = 'Paid';
        } else if (collected > 0 && o.status === 'Lead') {
          nextStatus = 'Deposit Paid';
        }
        return { ...nextOrder, status: nextStatus };
      })
    );
    notify(`Recorded $${payment.amountUsd.toFixed(2)} USD payment.`);
  };

  const handleRemoveOrder = (id: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    notify('Order removed.');
  };

  const handleClearSamples = () => {
    setOrders((prev) => prev.filter((o) => !o.sample));
    notify('Sample orders cleared.');
  };

  const handleOpenOrderInStudio = (order: OrderRecord) => {
    if (!documents[order.id]) {
      const fresh = createDocumentForOrder(order);
      setDocuments((prev) => ({ ...prev, [fresh.id]: fresh }));
    }
    setActiveDocId(order.id);
    setActiveTab('studio');
    notify(`Opened ${order.client}'s isolated draft in Studio.`);
  };

  const handleExportBackup = () => {
    const payload: StudioBackupPayload = {
      version: 3,
      exportedAt: new Date().toISOString(),
      settings,
      orders,
      documents,
      activeDocId,
    };
    exportBackupJson(payload);
    notify('Exported complete NextDraft backup JSON.');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<StudioBackupPayload>;
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure.');
        }
        if (parsed.settings) setSettings((prev) => ({ ...prev, ...parsed.settings }));
        if (Array.isArray(parsed.orders)) setOrders(parsed.orders);
        if (parsed.documents && typeof parsed.documents === 'object' && Object.keys(parsed.documents).length > 0) {
          setDocuments(parsed.documents);
          const nextId =
            parsed.activeDocId && parsed.documents[parsed.activeDocId]
              ? parsed.activeDocId
              : Object.keys(parsed.documents)[0];
          setActiveDocId(nextId);
        }
        notify('Backup restored successfully.');
      } catch {
        notify('Could not restore backup — invalid JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-navy">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewDraft={handleCreateBlankDoc}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'storefront' && (
          <StorefrontTab
            settings={settings}
            openSpotsRemaining={openSpotsRemaining}
            onChangeCurrency={handleChangeCurrency}
            onOpenStudio={() => handleSelectTab('studio')}
            onOpenScripts={() => handleSelectTab('scripts')}
            onLogLead={handleLogLead}
            onNotify={notify}
          />
        )}

        {activeTab === 'studio' && (
          <StudioTab
            documents={documents}
            activeDocId={activeDocId}
            docTheme={settings.docTheme}
            onSelectDoc={setActiveDocId}
            onUpdateDoc={handleUpdateDoc}
            onCreateBlankDoc={handleCreateBlankDoc}
            onLoadSampleDoc={handleLoadSampleDoc}
            onDeleteDoc={handleDeleteDoc}
            onChangeTheme={handleChangeTheme}
            onNotify={notify}
          />
        )}

        {activeTab === 'scripts' && (
          <ScriptsTab
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onNotify={notify}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersTab
            orders={orders}
            settings={settings}
            onAddOrder={handleAddOrder}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onRecordPayment={handleRecordPayment}
            onRemoveOrder={handleRemoveOrder}
            onClearSamples={handleClearSamples}
            onOpenOrderInStudio={handleOpenOrderInStudio}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>NextDraft · Regional 24-Hour CV &amp; Cover Letter Studio</span>
          <span>Fact-checked drafting · Local browser storage with JSON backup</span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-navy text-white text-xs font-medium shadow-lg border border-gold/40 no-print panel-reveal"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
