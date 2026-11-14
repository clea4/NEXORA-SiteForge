/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  ShoppingBag,
  Package,
  ShoppingCart,
  Calendar,
  BarChart3,
  Users,
  Sparkles,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  RefreshCw,
  Archive,
  Clock,
  Wand2,
  Layers
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  StoreProduct,
  ProductCollection,
  StoreOrder,
  MerchantStoreSettings,
  CartCalculationResult,
  BookingConfig,
  AppointmentBooking,
  MerchantCustomer,
  BusinessAssistantProposal,
  BusinessAssistantTaskType,
  Phase7PlanAssignmentProposal
} from '../../types/schema.ts';

type TabId =
  | 'store-builder'
  | 'products'
  | 'cart-checkout'
  | 'booking'
  | 'orders-analytics'
  | 'customers'
  | 'business-assistant'
  | 'plan-assignments';

export const Phase7CommerceModal: React.FC = () => {
  const {
    isPhase7ModalOpen,
    setIsPhase7ModalOpen,
    phase7InitialTab,
    currentProject,
    openProject,
    loadProjects,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<TabId>(phase7InitialTab || 'products');
  const [isLoading, setIsLoading] = useState(false);

  // 1. AI E-Commerce Store Builder state
  const [storePrompt, setStorePrompt] = useState(
    'Create a luxury candle store with a midnight-blue and gold theme, product collections, shopping cart, and customer checkout.'
  );
  const [storeNameInput, setStoreNameInput] = useState('Maison Lumière Candle Co.');
  const [storePalette, setStorePalette] = useState('midnight-gold');
  const [isGeneratingStore, setIsGeneratingStore] = useState(false);

  // 2. Store Data (Settings, Products, Collections, Orders, Analytics)
  const [storeSettings, setStoreSettings] = useState<MerchantStoreSettings | null>(null);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [collections, setCollections] = useState<ProductCollection[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [storeAnalytics, setStoreAnalytics] = useState<{
    verifiedRevenueCents: number;
    sandboxVolumeCents: number;
    verifiedOrderCount: number;
    sandboxOrderCount: number;
    totalActiveProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    paymentSeparationNote: string;
  } | null>(null);
  const [showArchivedProducts, setShowArchivedProducts] = useState(false);

  // New / Edit Product form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('Home Fragrance');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPriceDollars, setProdPriceDollars] = useState('68.00');
  const [prodSku, setProdSku] = useState('SF-LUX-101');
  const [prodStock, setProdStock] = useState('15');
  const [prodCollectionId, setProdCollectionId] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState(
    'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80'
  );
  const [prodVariantTitle, setProdVariantTitle] = useState('Standard 8 oz');
  const [isGeneratingProdImage, setIsGeneratingProdImage] = useState(false);

  // New Collection form
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionDesc, setNewCollectionDesc] = useState('');

  // 3. Shopping Cart & Checkout state
  const [cartItems, setCartItems] = useState<{ productId: string; variantId?: string; quantity: number }[]>([]);
  const [selectedShippingId, setSelectedShippingId] = useState('shp-std');
  const [discountCodeInput, setDiscountCodeInput] = useState('LUXURY10');
  const [cartCalc, setCartCalc] = useState<CartCalculationResult | null>(null);
  const [checkoutName, setCheckoutName] = useState('Elena Vance');
  const [checkoutEmail, setCheckoutEmail] = useState('elena.vance@example.com');
  const [checkoutAddress, setCheckoutAddress] = useState('742 Fifth Avenue, Suite 14B, New York, NY 10019');
  const [checkoutMarketingOptIn, setCheckoutMarketingOptIn] = useState(true);
  const [lastCreatedOrder, setLastCreatedOrder] = useState<StoreOrder | null>(null);
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);

  // 4. Appointment Booking state
  const [bookingConfig, setBookingConfig] = useState<BookingConfig | null>(null);
  const [appointments, setAppointments] = useState<AppointmentBooking[]>([]);
  const [bookServiceId, setBookServiceId] = useState('');
  const [bookDate, setBookDate] = useState('2026-11-05');
  const [bookTime, setBookTime] = useState('11:00');
  const [bookClientName, setBookClientName] = useState('Marcus Sterling');
  const [bookClientEmail, setBookClientEmail] = useState('marcus@sterling.io');
  const [bookNotes, setBookNotes] = useState('Initial consultation regarding bespoke fragrance collection.');
  const [bookingFeedback, setBookingFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // 5. CRM Customers state
  const [customers, setCustomers] = useState<MerchantCustomer[]>([]);
  const [crmInquiries, setCrmInquiries] = useState<any[]>([]);
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustNotes, setNewCustNotes] = useState('');

  // 6. AI Business Assistant state
  const [assistantProposals, setAssistantProposals] = useState<BusinessAssistantProposal[]>([]);
  const [selectedTaskType, setSelectedTaskType] = useState<BusinessAssistantTaskType>('product_description');
  const [assistantPrompt, setAssistantPrompt] = useState(
    'Write compelling luxury product descriptions and suggest collection improvements for our flagship vessels.'
  );
  const [isProposingAssistant, setIsProposingAssistant] = useState(false);

  // 7. Plan Assignments state
  const [planProposals, setPlanProposals] = useState<Phase7PlanAssignmentProposal[]>([]);
  const [planAssignmentsApproved, setPlanAssignmentsApproved] = useState(false);

  useEffect(() => {
    if (isPhase7ModalOpen && phase7InitialTab) {
      setActiveTab(phase7InitialTab);
    }
  }, [isPhase7ModalOpen, phase7InitialTab]);

  const activeProjectId = currentProject?.id || 'template-1';

  const getAuthHeaders = useCallback(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    return headers;
  }, []);

  const loadPhase7Data = useCallback(async () => {
    if (!isPhase7ModalOpen) return;
    setIsLoading(true);
    try {
      const headers = getAuthHeaders();
      const [storeRes, bookingRes, custRes, assistRes, plansRes] = await Promise.all([
        fetch(`/api/projects/${activeProjectId}/store?includeArchived=${showArchivedProducts}`, { headers }),
        fetch(`/api/projects/${activeProjectId}/booking`, { headers }),
        fetch(`/api/projects/${activeProjectId}/customers`, { headers }),
        fetch(`/api/projects/${activeProjectId}/business-assistant`, { headers }),
        fetch(`/api/phase7/plan-assignments`, { headers })
      ]);

      if (storeRes.ok) {
        const sData = await storeRes.json();
        setStoreSettings(sData.settings);
        setProducts(sData.products || []);
        setCollections(sData.collections || []);
        setOrders(sData.orders || []);
        setStoreAnalytics(sData.analytics || null);

        // Initialize default cart item if empty and active products exist
        const activeProds = (sData.products || []).filter(
          (p: StoreProduct) => p.status !== 'archived' && p.stockQuantity > 0
        );
        if (activeProds.length > 0 && cartItems.length === 0) {
          setCartItems([{ productId: activeProds[0].id, quantity: 1 }]);
        }
      }

      if (bookingRes.ok) {
        const bData = await bookingRes.json();
        setBookingConfig(bData.config || null);
        setAppointments(bData.appointments || []);
        if (bData.config?.services?.length && !bookServiceId) {
          setBookServiceId(bData.config.services[0].id);
        }
      }

      if (custRes.ok) {
        const cData = await custRes.json();
        setCustomers(cData.customers || []);
        setCrmInquiries(cData.inquiries || []);
      }

      if (assistRes.ok) {
        const aData = await assistRes.json();
        setAssistantProposals(aData.proposals || []);
      }

      if (plansRes.ok) {
        const pData = await plansRes.json();
        setPlanProposals(pData.proposals || []);
        setPlanAssignmentsApproved(Boolean(pData.approvedForEnforcement));
      }
    } catch (err) {
      console.error('Error loading Phase 7 data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isPhase7ModalOpen, activeProjectId, showArchivedProducts, getAuthHeaders, cartItems.length, bookServiceId]);

  useEffect(() => {
    loadPhase7Data();
  }, [loadPhase7Data]);

  // Recalculate cart totals on server whenever cartItems, shipping, or discount code changes
  const recalculateCart = useCallback(async () => {
    if (!isPhase7ModalOpen || cartItems.length === 0) {
      if (cartItems.length === 0) setCartCalc(null);
      return;
    }
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/store/cart/calculate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          items: cartItems,
          shippingRuleId: selectedShippingId,
          discountCode: discountCodeInput.trim() || undefined
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCartCalc(data.calculation);
      }
    } catch (e) {
      console.warn('Cart calculation error:', e);
    }
  }, [isPhase7ModalOpen, activeProjectId, cartItems, selectedShippingId, discountCodeInput, getAuthHeaders]);

  useEffect(() => {
    recalculateCart();
  }, [recalculateCart]);

  if (!isPhase7ModalOpen) return null;

  // Handlers
  const handleGenerateEcommerceStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storePrompt.trim()) return;
    setIsGeneratingStore(true);
    try {
      const res = await fetch('/api/commerce/generate-store', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          prompt: storePrompt,
          storeName: storeNameInput,
          colorPalette: storePalette
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to generate online store', 'error');
        return;
      }
      await loadProjects();
      openProject(data.project, 'editor');
      showToast(`Generated 7-page store "${data.project.name}" with ${data.products?.length || 3} sample products!`, 'success');
      setActiveTab('products');
    } catch {
      showToast('Network error generating store', 'error');
    } finally {
      setIsGeneratingStore(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodTitle.trim()) return;
    const priceCents = Math.max(0, Math.round(parseFloat(prodPriceDollars || '0') * 100));
    const stockQuantity = Math.max(0, parseInt(prodStock || '0', 10));

    try {
      const url = editingProductId
        ? `/api/projects/${activeProjectId}/store/products/${editingProductId}`
        : `/api/projects/${activeProjectId}/store/products`;
      const method = editingProductId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: prodTitle.trim(),
          category: prodCategory.trim(),
          description: prodDesc.trim(),
          priceCents,
          sku: prodSku.trim() || `SF-${Date.now().toString().slice(-4)}`,
          stockQuantity,
          status: 'active',
          available: stockQuantity > 0,
          collectionIds: prodCollectionId ? [prodCollectionId] : collections[0] ? [collections[0].id] : [],
          images: prodImageUrl.trim() ? [prodImageUrl.trim()] : [],
          variants: prodVariantTitle.trim()
            ? [
                {
                  id: `var-${Date.now()}`,
                  name: prodVariantTitle.trim(),
                  sku: `${prodSku.trim() || 'SKU'}-V1`,
                  priceCents,
                  stockQuantity
                }
              ]
            : [],
          isSampleData: false
        })
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to save product', 'error');
        return;
      }

      showToast(editingProductId ? `Updated "${data.product.name}"` : `Added "${data.product.name}" to catalog`, 'success');
      setEditingProductId(null);
      setProdTitle('');
      setProdDesc('');
      await loadPhase7Data();
    } catch {
      showToast('Failed to save product', 'error');
    }
  };

  const handleGenerateMarketingPhoto = async () => {
    setIsGeneratingProdImage(true);
    try {
      const res = await fetch('/api/media/generate', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          prompt: `Studio product photography of ${prodTitle || 'luxury artisan product'}, clean editorial lighting, high resolution`,
          style: 'photorealistic',
          aspectRatio: '1:1',
          projectId: activeProjectId
        })
      });
      const data = await res.json();
      if (res.ok && data.media?.url) {
        setProdImageUrl(data.media.url);
        showToast('Generated AI marketing product image', 'success');
      }
    } catch {
      showToast('Could not generate marketing image', 'error');
    } finally {
      setIsGeneratingProdImage(false);
    }
  };

  const handleToggleArchiveProduct = async (prod: StoreProduct) => {
    const isArchived = prod.status === 'archived';
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/store/products/${prod.id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status: isArchived ? 'active' : 'archived',
          available: isArchived
        })
      });
      if (res.ok) {
        showToast(isArchived ? `Restored "${prod.name}"` : `Archived "${prod.name}"`, 'info');
        await loadPhase7Data();
      }
    } catch {
      showToast('Error updating product archive status', 'error');
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/store/collections`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: newCollectionName.trim(),
          description: newCollectionDesc.trim(),
          featured: true
        })
      });
      if (res.ok) {
        setNewCollectionName('');
        setNewCollectionDesc('');
        showToast('Collection created', 'success');
        await loadPhase7Data();
      }
    } catch {
      showToast('Failed to create collection', 'error');
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      showToast('Add at least one item to your cart before checking out.', 'error');
      return;
    }
    setIsProcessingCheckout(true);
    try {
      const idempotencyKey = `idem-${activeProjectId}-${Date.now()}`;
      const res = await fetch(`/api/projects/${activeProjectId}/store/checkout`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          idempotencyKey,
          customerName: checkoutName,
          customerEmail: checkoutEmail,
          shippingAddress: checkoutAddress,
          items: cartItems,
          shippingRuleId: selectedShippingId,
          discountCode: discountCodeInput.trim() || undefined,
          marketingOptIn: checkoutMarketingOptIn
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Checkout failed', 'error');
        return;
      }
      setLastCreatedOrder(data.order);
      showToast(`Order ${data.order.id} confirmed (${data.order.paymentMode})`, 'success');
      await loadPhase7Data();
    } catch {
      showToast('Network error during checkout', 'error');
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingFeedback(null);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/booking/appointments`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          serviceId: bookServiceId,
          date: bookDate,
          startTime: bookTime,
          customerName: bookClientName,
          customerEmail: bookClientEmail,
          notes: bookNotes
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingFeedback({ ok: false, message: data.error || 'Slot conflict — double-booking prevented.' });
        showToast(data.error || 'Double-booking prevented', 'error');
        return;
      }
      setBookingFeedback({ ok: true, message: data.message || 'Appointment confirmed!' });
      showToast('Appointment booked!', 'success');
      await loadPhase7Data();
    } catch {
      setBookingFeedback({ ok: false, message: 'Network error booking appointment.' });
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/booking/appointments/${appointmentId}/cancel`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: 'Cancelled by merchant in Business Dashboard' })
      });
      if (res.ok) {
        showToast('Appointment cancelled and slot released', 'info');
        await loadPhase7Data();
      }
    } catch {
      showToast('Failed to cancel appointment', 'error');
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    fulfillmentStatus?: StoreOrder['fulfillmentStatus'],
    paymentStatus?: StoreOrder['paymentStatus'],
    merchantApprovedRefund = false
  ) => {
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/store/orders/${orderId}/status`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ fulfillmentStatus, paymentStatus, merchantApprovedRefund })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Order update failed', 'error');
        return;
      }
      showToast(`Order ${data.order.id} updated`, 'success');
      await loadPhase7Data();
    } catch {
      showToast('Error updating order', 'error');
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustEmail.trim()) return;
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/customers`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: newCustName.trim() || 'Valued Client',
          email: newCustEmail.trim(),
          emailMarketing: true,
          notes: newCustNotes.trim()
        })
      });
      if (res.ok) {
        setNewCustName('');
        setNewCustEmail('');
        setNewCustNotes('');
        showToast('Customer profile saved to CRM', 'success');
        await loadPhase7Data();
      }
    } catch {
      showToast('Error saving customer profile', 'error');
    }
  };

  const handleDeleteCustomerPrivacy = async (customerId: string) => {
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/customers/${customerId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        showToast('Customer personal data deleted & orders anonymized', 'info');
        await loadPhase7Data();
      }
    } catch {
      showToast('Error deleting customer record', 'error');
    }
  };

  const handleGenerateBusinessProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProposingAssistant(true);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/business-assistant/propose`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          taskType: selectedTaskType,
          prompt: assistantPrompt
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast('AI Business Assistant proposal ready for merchant review', 'success');
        await loadPhase7Data();
      } else {
        showToast(data.error || 'Proposal failed', 'error');
      }
    } catch {
      showToast('Error contacting AI Business Assistant', 'error');
    } finally {
      setIsProposingAssistant(false);
    }
  };

  const handleApproveBusinessProposal = async (proposalId: string) => {
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/business-assistant/${proposalId}/approve`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Proposal approved & applied to store!', 'success');
        await loadPhase7Data();
      } else {
        showToast(data.error || 'Approval failed', 'error');
      }
    } catch {
      showToast('Error approving proposal', 'error');
    }
  };

  const handleTogglePlanApproval = async (approved: boolean) => {
    try {
      const res = await fetch('/api/phase7/plan-assignments/approve', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ approved })
      });
      if (res.ok) {
        setPlanAssignmentsApproved(approved);
        showToast(
          approved
            ? 'Approved Phase 7 subscription plan feature assignments'
            : 'Paused Phase 7 plan enforcement (Pending Owner Approval)',
          'info'
        );
        await loadPhase7Data();
      }
    } catch {
      showToast('Error updating plan assignment approval', 'error');
    }
  };

  const navTabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'store-builder', label: '1. AI Store Builder', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'products', label: '2. Products & Catalog', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'cart-checkout', label: '3. Cart & Checkout', icon: <ShoppingCart className="w-3.5 h-3.5" /> },
    { id: 'booking', label: '4. Appointments', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'orders-analytics', label: '5. Orders & Revenue', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'customers', label: '6. Customer CRM', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'business-assistant', label: '7. AI Business Assistant', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'plan-assignments', label: '8. Plan Assignments', icon: <ShieldCheck className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 md:p-6">
      <div className="bg-[#0B0F19] border border-white/15 rounded-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#080B16]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">
                  NEXORA SiteForge™ — E-Commerce & Business Operations Suite
                </h2>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300 uppercase">
                  Phase 7 · Merchant Tools
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Active Store Project: <strong className="text-white">{currentProject?.name || 'Flagship Store'}</strong> ·
                Platform Subscription Billing & Merchant Checkout Strictly Separated
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadPhase7Data}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
              title="Refresh Commerce Data"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D4AF37]' : ''}`} />
            </button>
            <button
              onClick={() => setIsPhase7ModalOpen(false)}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="px-4 py-2 bg-[#080B16]/70 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {navTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-[#D4AF37] text-slate-950 font-extrabold shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Main Workspace Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: AI E-COMMERCE WEBSITE BUILDER */}
          {activeTab === 'store-builder' && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="p-6 rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#D4AF37]/10 to-transparent">
                <span className="text-[11px] font-mono uppercase tracking-widest text-[#D4AF37]">
                  AI E-Commerce Website Builder
                </span>
                <h3 className="text-xl font-bold text-white mt-1">
                  Generate a Complete 7-Page Online Store from a Text Prompt
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Automatically builds and wires: <strong>1. Store Homepage</strong>, <strong>2. Product Catalog</strong>,{' '}
                  <strong>3. Product Detail Pages</strong>, <strong>4. Collection Pages</strong>,{' '}
                  <strong>5. Shopping Cart & Checkout</strong>, <strong>6. Shipping & Returns Policies</strong>, and{' '}
                  <strong>7. Contact Page</strong>. All generated sample products are clearly labeled{' '}
                  <code className="text-amber-300">(Sample)</code> so simulated items are never mistaken for live inventory.
                </p>
              </div>

              <form onSubmit={handleGenerateEcommerceStore} className="p-6 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Store Brand Name</label>
                    <input
                      type="text"
                      value={storeNameInput}
                      onChange={e => setStoreNameInput(e.target.value)}
                      placeholder="e.g. Maison Lumière Candle Co."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Theme & Color Palette</label>
                    <select
                      value={storePalette}
                      onChange={e => setStorePalette(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                    >
                      <option value="midnight-gold">Midnight-Blue & Gold (Luxury Editorial)</option>
                      <option value="emerald-sanctuary">Emerald Sanctuary (Botanical Atelier)</option>
                      <option value="warm-linen">Warm Linen & Amber (Minimalist Gallery)</option>
                      <option value="violet-lavender">Violet & Lavender (Modern Digital Store)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Describe Your Online Store, Products & Aesthetic
                  </label>
                  <textarea
                    rows={3}
                    value={storePrompt}
                    onChange={e => setStorePrompt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isGeneratingStore}
                  className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Wand2 className="w-4 h-4" />
                  {isGeneratingStore
                    ? 'Forging 7-Page Online Store & Sample Catalog...'
                    : 'Generate Complete 7-Page Online Store'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: PRODUCT MANAGEMENT & COLLECTIONS */}
          {activeTab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Create / Edit Product Form & Collection Creator */}
              <div className="lg:col-span-5 space-y-6">
                <form onSubmit={handleSaveProduct} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Package className="w-4 h-4 text-[#D4AF37]" />
                      {editingProductId ? 'Edit Store Product' : 'Add New Product'}
                    </h3>
                    {editingProductId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProductId(null);
                          setProdTitle('');
                          setProdDesc('');
                        }}
                        className="text-[11px] text-slate-400 hover:text-white"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={prodTitle}
                      onChange={e => setProdTitle(e.target.value)}
                      placeholder="e.g. Midnight Oud & Gold Leaf Vessel"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Price (USD) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={prodPriceDollars}
                        onChange={e => setProdPriceDollars(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Stock Qty *</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={prodStock}
                        onChange={e => setProdStock(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">SKU</label>
                      <input
                        type="text"
                        value={prodSku}
                        onChange={e => setProdSku(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Collection</label>
                      <select
                        value={prodCollectionId}
                        onChange={e => setProdCollectionId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      >
                        <option value="">Default Collection</option>
                        {collections.map(col => (
                          <option key={col.id} value={col.id}>
                            {col.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Primary Variant</label>
                      <input
                        type="text"
                        value={prodVariantTitle}
                        onChange={e => setProdVariantTitle(e.target.value)}
                        placeholder="e.g. Standard 8 oz"
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Product Description</label>
                    <textarea
                      rows={2}
                      value={prodDesc}
                      onChange={e => setProdDesc(e.target.value)}
                      placeholder="Describe craftsmanship, notes, dimensions, or materials..."
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-slate-400">Product Image URL or AI Marketing Image</label>
                      <button
                        type="button"
                        onClick={handleGenerateMarketingPhoto}
                        disabled={isGeneratingProdImage}
                        className="text-[11px] font-semibold text-[#D4AF37] hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        {isGeneratingProdImage ? 'Generating...' : 'AI Marketing Photo'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={prodImageUrl}
                      onChange={e => setProdImageUrl(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-slate-950 font-extrabold text-xs"
                  >
                    {editingProductId ? 'Save Product Updates' : 'Add Product to Store'}
                  </button>
                </form>

                {/* Create Collection */}
                <form onSubmit={handleCreateCollection} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-3">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#D4AF37]" /> Create Product Collection ({collections.length})
                  </h4>
                  <input
                    type="text"
                    required
                    value={newCollectionName}
                    onChange={e => setNewCollectionName(e.target.value)}
                    placeholder="Collection Name (e.g. Limited Holiday Reserve)"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newCollectionDesc}
                    onChange={e => setNewCollectionDesc(e.target.value)}
                    placeholder="Short collection description"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs border border-white/15"
                  >
                    + Create Collection
                  </button>
                </form>
              </div>

              {/* Right: Merchant Product Inventory List */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Store Product Catalog ({products.length} items)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Click Edit to modify pricing, variants, or stock quantities, or add directly to the test cart.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showArchivedProducts}
                      onChange={e => setShowArchivedProducts(e.target.checked)}
                    />
                    Show Archived
                  </label>
                </div>

                <div className="space-y-3">
                  {products.map(prod => {
                    const isArchived = prod.status === 'archived';
                    return (
                      <div
                        key={prod.id}
                        className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                          isArchived
                            ? 'border-white/5 bg-white/[0.01] opacity-60'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <img
                            src={
                              prod.images?.[0] ||
                              'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=300&q=80'
                            }
                            alt={prod.name}
                            className="w-14 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-white">{prod.name}</span>
                              {prod.isSampleData && (
                                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                                  Sample Item
                                </span>
                              )}
                              {isArchived && (
                                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[10px] font-mono text-rose-300">
                                  Archived
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              SKU: <span className="font-mono text-slate-300">{prod.sku}</span> · Stock:{' '}
                              <span className={prod.stockQuantity > 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                {prod.stockQuantity} units
                              </span>{' '}
                              · Variants: {prod.variants?.length || 1}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <span className="text-sm font-mono font-bold text-[#D4AF37] mr-2">
                            ${(prod.priceCents / 100).toFixed(2)}
                          </span>
                          <button
                            onClick={() => {
                              setCartItems(prev => {
                                const existing = prev.find(i => i.productId === prod.id);
                                if (existing) {
                                  return prev.map(i =>
                                    i.productId === prod.id ? { ...i, quantity: i.quantity + 1 } : i
                                  );
                                }
                                return [...prev, { productId: prod.id, quantity: 1 }];
                              });
                              showToast(`Added "${prod.name}" to cart`, 'success');
                            }}
                            disabled={isArchived || prod.stockQuantity <= 0}
                            className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#F3E5AB] text-xs font-semibold disabled:opacity-40"
                          >
                            + Cart
                          </button>
                          <button
                            onClick={() => {
                              setEditingProductId(prod.id);
                              setProdTitle(prod.name);
                              setProdCategory(prod.category || 'Home Fragrance');
                              setProdDesc(prod.description || '');
                              setProdPriceDollars((prod.priceCents / 100).toFixed(2));
                              setProdSku(prod.sku);
                              setProdStock(String(prod.stockQuantity));
                              setProdCollectionId(prod.collectionIds?.[0] || '');
                              setProdImageUrl(prod.images?.[0] || '');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggleArchiveProduct(prod)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                            title={isArchived ? 'Restore Product' : 'Archive Product'}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SHOPPING CART & CHECKOUT */}
          {activeTab === 'cart-checkout' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Cart Items, Shipping & Discount Code */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-[#D4AF37]" /> Active Shopping Cart
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      Server-Side Price, Tax & Inventory Validation
                    </span>
                  </div>

                  {cartCalc && cartCalc.items.length > 0 ? (
                    <div className="space-y-2.5">
                      {cartCalc.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-xs font-bold text-white">
                              {item.name} {item.variantName ? `(${item.variantName})` : ''}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              ${(item.unitPriceCents / 100).toFixed(2)} each
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setCartItems(prev =>
                                  prev
                                    .map(ci =>
                                      ci.productId === item.productId
                                        ? { ...ci, quantity: Math.max(0, ci.quantity - 1) }
                                        : ci
                                    )
                                    .filter(ci => ci.quantity > 0)
                                )
                              }
                              className="w-6 h-6 rounded bg-white/10 text-white text-xs font-bold"
                            >
                              -
                            </button>
                            <span className="text-xs font-mono font-bold text-white w-6 text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCartItems(prev =>
                                  prev.map(ci =>
                                    ci.productId === item.productId
                                      ? { ...ci, quantity: ci.quantity + 1 }
                                      : ci
                                  )
                                )
                              }
                              className="w-6 h-6 rounded bg-white/10 text-white text-xs font-bold"
                            >
                              +
                            </button>
                            <span className="text-xs font-mono font-bold text-[#D4AF37] w-16 text-right">
                              ${((item.unitPriceCents * item.quantity) / 100).toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCartItems(prev => prev.filter(ci => ci.productId !== item.productId))
                              }
                              className="p-1 text-slate-400 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                      Your shopping cart is empty. Add a product below to test server-side cart calculation.
                    </div>
                  )}

                  {/* Quick Add from Catalog */}
                  <div className="pt-2">
                    <div className="text-[11px] font-semibold text-slate-400 mb-2">Quick-Add Store Product to Cart:</div>
                    <div className="flex flex-wrap gap-2">
                      {products
                        .filter(p => p.status !== 'archived' && p.stockQuantity > 0)
                        .map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setCartItems(prev => {
                                const ex = prev.find(i => i.productId === p.id);
                                if (ex) {
                                  return prev.map(i =>
                                    i.productId === p.id ? { ...i, quantity: i.quantity + 1 } : i
                                  );
                                }
                                return [...prev, { productId: p.id, quantity: 1 }];
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white"
                          >
                            + {p.name} (${(p.priceCents / 100).toFixed(2)})
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Shipping & Discount Code Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/10">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Shipping Method</label>
                      <select
                        value={selectedShippingId}
                        onChange={e => setSelectedShippingId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      >
                        {(storeSettings?.shippingRules || []).map(r => (
                          <option key={r.id} value={r.id}>
                            {r.name} (${(r.rateCents / 100).toFixed(2)} · {r.estimatedDays})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Promo / Discount Code (Try <code className="text-[#D4AF37]">LUXURY10</code> or{' '}
                        <code className="text-[#D4AF37]">WELCOME20</code>)
                      </label>
                      <input
                        type="text"
                        value={discountCodeInput}
                        onChange={e => setDiscountCodeInput(e.target.value.toUpperCase())}
                        placeholder="LUXURY10"
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Cart Breakdown */}
                  {cartCalc && (
                    <div className="p-4 rounded-xl bg-black/50 border border-white/10 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-300">
                        <span>Subtotal</span>
                        <span className="font-mono">${(cartCalc.subtotalCents / 100).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-400">
                        <span>Discount {cartCalc.discountCode ? `(${cartCalc.discountCode})` : ''}</span>
                        <span className="font-mono">-${(cartCalc.discountCents / 100).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>Shipping ({cartCalc.shippingMethod})</span>
                        <span className="font-mono">${(cartCalc.shippingCents / 100).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>Estimated Tax</span>
                        <span className="font-mono">${(cartCalc.taxCents / 100).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/10">
                        <span>Total Due</span>
                        <span className="font-mono text-[#D4AF37]">${(cartCalc.totalCents / 100).toFixed(2)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Customer Checkout Form */}
              <div className="lg:col-span-5 space-y-4">
                <form onSubmit={handleCheckoutSubmit} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-3.5">
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                    <div className="font-bold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-amber-400" />
                      {storeSettings?.stripeConnectVerified
                        ? 'Verified Stripe Connect Merchant Checkout Active'
                        : 'Test-Mode Sandbox Checkout Active'}
                    </div>
                    <p className="mt-1 text-amber-200/80">
                      Merchant customer orders are strictly isolated from SiteForge platform subscriptions. Raw card numbers are never accepted or stored.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Customer Full Name *</label>
                    <input
                      type="text"
                      required
                      value={checkoutName}
                      onChange={e => setCheckoutName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Customer Email Address *</label>
                    <input
                      type="email"
                      required
                      value={checkoutEmail}
                      onChange={e => setCheckoutEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Shipping Address *</label>
                    <textarea
                      rows={2}
                      required
                      value={checkoutAddress}
                      onChange={e => setCheckoutAddress(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkoutMarketingOptIn}
                      onChange={e => setCheckoutMarketingOptIn(e.target.checked)}
                    />
                    Opt in to merchant order updates & promotional campaigns
                  </label>

                  <button
                    type="submit"
                    disabled={isProcessingCheckout || !cartCalc || cartCalc.items.length === 0}
                    className="w-full py-3 rounded-xl bg-[#D4AF37] text-slate-950 font-extrabold text-xs disabled:opacity-40"
                  >
                    {isProcessingCheckout
                      ? 'Validating Inventory & Idempotency Key...'
                      : `Complete Test-Mode Checkout ($${((cartCalc?.totalCents || 0) / 100).toFixed(2)})`}
                  </button>
                </form>

                {lastCreatedOrder && (
                  <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Order Confirmed: {lastCreatedOrder.id}
                    </div>
                    <div>
                      Total: <strong>${(lastCreatedOrder.totalCents / 100).toFixed(2)}</strong> · Mode:{' '}
                      <code className="text-amber-300">{lastCreatedOrder.paymentMode}</code>
                    </div>
                    <div className="text-[11px] text-emerald-200/80">
                      Idempotency Key: <code>{lastCreatedOrder.idempotencyKey}</code> · Inventory automatically deducted.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: APPOINTMENT BOOKING BUILDER */}
          {activeTab === 'booking' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Book Appointment & Double-Booking Guard Test */}
              <div className="lg:col-span-5 space-y-4">
                <form onSubmit={handleBookAppointment} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-3.5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#D4AF37]" /> Book Service Appointment
                  </h3>
                  <p className="text-xs text-slate-400">
                    Server-side slot conflict detection prevents overlapping bookings on the same date and time.
                  </p>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Select Service</label>
                    <select
                      value={bookServiceId}
                      onChange={e => setBookServiceId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    >
                      {(bookingConfig?.services || []).map(srv => (
                        <option key={srv.id} value={srv.id}>
                          {srv.name} ({srv.durationMinutes} mins · ${(srv.priceCents / 100).toFixed(2)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Date (Mon–Fri)</label>
                      <input
                        type="date"
                        required
                        value={bookDate}
                        onChange={e => setBookDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Start Time</label>
                      <input
                        type="time"
                        required
                        value={bookTime}
                        onChange={e => setBookTime(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Client Name *</label>
                      <input
                        type="text"
                        required
                        value={bookClientName}
                        onChange={e => setBookClientName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Client Email *</label>
                      <input
                        type="email"
                        required
                        value={bookClientEmail}
                        onChange={e => setBookClientEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-slate-950 font-extrabold text-xs"
                  >
                    Confirm Appointment (With Double-Booking Guard)
                  </button>

                  {bookingFeedback && (
                    <div
                      className={`p-3 rounded-xl border text-xs ${
                        bookingFeedback.ok
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                      }`}
                    >
                      {bookingFeedback.message}
                    </div>
                  )}
                </form>

                {bookingConfig && (
                  <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] text-xs space-y-1.5 text-slate-300">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#D4AF37]" /> Calendar & Timezone Configuration
                    </div>
                    <div>Timezone: <code className="text-[#D4AF37]">{bookingConfig.timezone}</code></div>
                    <div>Cancellation Policy: {bookingConfig.cancellationPolicy}</div>
                    <div>
                      External Calendar Sync:{' '}
                      <span className="uppercase font-mono text-amber-300">
                        {bookingConfig.calendarIntegrationProvider} ({bookingConfig.calendarConnected ? 'Connected' : 'Not Connected'})
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Scheduled Appointments List */}
              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Scheduled Appointments ({appointments.length})
                </h3>
                {appointments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                    No appointments booked yet. Use the form on the left to schedule a service slot.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {appointments.map(apt => (
                      <div
                        key={apt.id}
                        className="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">{apt.serviceName}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                                apt.status === 'confirmed'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {apt.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1">
                            <strong>{apt.date}</strong> · {apt.startTime}–{apt.endTime} ({apt.timezone}) · $
                            {(apt.priceCents / 100).toFixed(2)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Client: {apt.customerName} ({apt.customerEmail})
                          </div>
                        </div>
                        {apt.status === 'confirmed' && (
                          <button
                            onClick={() => handleCancelAppointment(apt.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300"
                          >
                            Cancel Booking
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: BUSINESS MANAGEMENT DASHBOARD (ORDERS, INVENTORY & SEPARATED ANALYTICS) */}
          {activeTab === 'orders-analytics' && (
            <div className="space-y-6">
              {/* Revenue Separation Banner */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
                  <div className="text-[10px] font-mono uppercase text-emerald-300">
                    Verified Live Revenue (Stripe Connect)
                  </div>
                  <div className="text-2xl font-mono font-bold text-white mt-1">
                    ${((storeAnalytics?.verifiedRevenueCents || 0) / 100).toFixed(2)}
                  </div>
                  <div className="text-[11px] text-emerald-200/80 mt-0.5">
                    {storeAnalytics?.verifiedOrderCount || 0} verified live orders
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10">
                  <div className="text-[10px] font-mono uppercase text-amber-300">
                    Sandbox Test Order Volume (Simulated)
                  </div>
                  <div className="text-2xl font-mono font-bold text-white mt-1">
                    ${((storeAnalytics?.sandboxVolumeCents || 0) / 100).toFixed(2)}
                  </div>
                  <div className="text-[11px] text-amber-200/80 mt-0.5">
                    {storeAnalytics?.sandboxOrderCount || 0} test orders (Never counted as live earnings)
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.03]">
                  <div className="text-[10px] font-mono uppercase text-slate-400">Active Catalog SKUs</div>
                  <div className="text-2xl font-mono font-bold text-white mt-1">
                    {storeAnalytics?.totalActiveProducts || 0}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {storeAnalytics?.lowStockCount || 0} low stock · {storeAnalytics?.outOfStockCount || 0} out of stock
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.03]">
                  <div className="text-[10px] font-mono uppercase text-slate-400">Appointments & CRM</div>
                  <div className="text-2xl font-mono font-bold text-white mt-1">
                    {appointments.filter(a => a.status === 'confirmed').length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Active bookings · {customers.length} CRM profiles
                  </div>
                </div>
              </div>

              {/* Orders Table */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white">Merchant Order Fulfillment & Refund Controls ({orders.length})</h3>
                {orders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                    No customer orders recorded yet. Complete a test checkout in Tab 3 to inspect order fulfillment.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.map(ord => (
                      <div
                        key={ord.id}
                        className="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-mono font-bold text-white">{ord.id}</span>
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                              {ord.paymentMode === 'stripe_connect_live' ? 'LIVE STRIPE CONNECT' : 'SANDBOX TEST MODE'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-200 uppercase">
                              Fulfillment: {ord.fulfillmentStatus}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-200 uppercase">
                              Payment: {ord.paymentStatus}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1">
                            Customer: <strong>{ord.customerName}</strong> ({ord.customerEmail}) · Total:{' '}
                            <strong className="text-[#D4AF37]">${(ord.totalCents / 100).toFixed(2)}</strong>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Ship to: {ord.shippingAddress}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <select
                            value={ord.fulfillmentStatus}
                            onChange={e =>
                              handleUpdateOrderStatus(ord.id, e.target.value as StoreOrder['fulfillmentStatus'])
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                          >
                            <option value="unfulfilled">Unfulfilled</option>
                            <option value="processing">Processing</option>
                            <option value="shipped">Shipped</option>
                            <option value="completed">Completed</option>
                            <option value="canceled">Canceled</option>
                          </select>
                          {ord.paymentStatus !== 'refunded' && (
                            <button
                              onClick={() => handleUpdateOrderStatus(ord.id, 'canceled', 'refunded', true)}
                              className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300"
                            >
                              Approve Refund
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: CUSTOMER MANAGEMENT (CRM) & PRIVACY DELETION */}
          {activeTab === 'customers' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4">
                <form onSubmit={handleAddCustomer} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#D4AF37]" /> Add / Update Customer CRM
                  </h3>
                  <input
                    type="text"
                    required
                    value={newCustName}
                    onChange={e => setNewCustName(e.target.value)}
                    placeholder="Customer Full Name *"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <input
                    type="email"
                    required
                    value={newCustEmail}
                    onChange={e => setNewCustEmail(e.target.value)}
                    placeholder="Customer Email Address *"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={newCustNotes}
                    onChange={e => setNewCustNotes(e.target.value)}
                    placeholder="VIP preferences, notes, or inquiry details"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-slate-950 font-extrabold text-xs"
                  >
                    Save Customer Profile
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Authorized Merchant CRM Profiles ({customers.length}) & Smart Form Inquiries ({crmInquiries.length})
                  </h3>
                  <span className="text-[11px] font-mono text-emerald-400">GDPR / CCPA Data Deletion Ready</span>
                </div>

                {customers.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                    No customer profiles yet. Customers are automatically synced from Orders, Appointments, and Smart Contact Forms.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {customers.map(cust => (
                      <div
                        key={cust.id}
                        className="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">{cust.name}</span>
                            <span className="text-xs font-mono text-slate-400">{cust.email}</span>
                            {cust.contactPreferences?.emailMarketing && (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-[10px] font-mono text-emerald-300">
                                Opted-In
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-300 mt-1">
                            Orders: <strong>{cust.orderIds.length}</strong> · Appointments:{' '}
                            <strong>{cust.appointmentIds.length}</strong> · Inquiries:{' '}
                            <strong>{cust.inquiryIds.length}</strong> · Verified Spend:{' '}
                            <strong className="text-emerald-400">${(cust.verifiedSpentCents / 100).toFixed(2)}</strong> ·
                            Sandbox Spend:{' '}
                            <strong className="text-[#D4AF37]">${(cust.sandboxTestSpentCents / 100).toFixed(2)}</strong>
                          </div>
                          {cust.notes && <div className="text-[11px] text-slate-400 mt-0.5">Note: {cust.notes}</div>}
                        </div>
                        <button
                          onClick={() => handleDeleteCustomerPrivacy(cust.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 flex items-center gap-1 self-end sm:self-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Privacy Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: AI BUSINESS ASSISTANT (REQUIRES EXPLICIT MERCHANT APPROVAL) */}
          {activeTab === 'business-assistant' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5">
                <form onSubmit={handleGenerateBusinessProposal} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                    <h3 className="text-sm font-bold text-white">AI Business Assistant</h3>
                  </div>
                  <p className="text-xs text-slate-400">
                    Generates structured store improvements. <strong>Requires explicit merchant approval</strong> before modifying any product descriptions, prices, collections, or SEO metadata.
                  </p>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Select Assistant Task</label>
                    <select
                      value={selectedTaskType}
                      onChange={e => setSelectedTaskType(e.target.value as BusinessAssistantTaskType)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    >
                      <option value="product_description">1. Write Luxury Product Descriptions</option>
                      <option value="organize_collections">2. Organize Product Collections</option>
                      <option value="promo_campaign">3. Draft Promotional Campaign (With Opt-In Guard)</option>
                      <option value="store_seo">4. Improve Store SEO Metadata</option>
                      <option value="missing_product_info">5. Audit Missing Product Information</option>
                      <option value="sales_summary">6. Summarize Sales Performance (Verified vs Sandbox)</option>
                      <option value="inventory_improvements">7. Suggest Inventory Restock Improvements</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Merchant Instructions / Focus</label>
                    <textarea
                      rows={3}
                      value={assistantPrompt}
                      onChange={e => setAssistantPrompt(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isProposingAssistant}
                    className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-slate-950 font-extrabold text-xs disabled:opacity-50"
                  >
                    {isProposingAssistant ? 'Generating Merchant Proposal...' : 'Generate Proposal for Review'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Merchant Approval Queue ({assistantProposals.length})
                </h3>
                {assistantProposals.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
                    No AI Business Assistant proposals yet. Select a task on the left to generate a proposal.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {assistantProposals.map(prop => (
                      <div key={prop.id} className="p-4 rounded-xl border border-white/10 bg-white/[0.03] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{prop.title}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded text-[10px] font-mono uppercase ${
                              prop.status === 'approved_applied'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {prop.status === 'approved_applied' ? 'Approved & Applied' : 'Pending Merchant Approval'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{prop.summary}</p>
                        <div className="p-3 rounded-lg bg-black/40 border border-white/5 text-[11px] text-slate-300 whitespace-pre-wrap">
                          {prop.contentBody}
                        </div>
                        {prop.status === 'pending_approval' && (
                          <div className="pt-2 flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApproveBusinessProposal(prop.id)}
                              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Apply ({prop.proposedActions.length} Action
                              {prop.proposedActions.length === 1 ? '' : 's'})
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: EXISTING SUBSCRIPTION PLAN FEATURE ASSIGNMENTS */}
          {activeTab === 'plan-assignments' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl border border-[#D4AF37]/30 bg-white/[0.02] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37]">
                    Existing Subscription Integration · Owner Approval Gate
                  </span>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    Proposed Phase 7 Feature Assignments (Existing Plan Names & Prices Preserved)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    No existing subscription plan names or prices have been altered. Review and approve how Phase 7 E-Commerce, Booking, and AI Business Assistant features map to each tier before enforcement.
                  </p>
                </div>
                <button
                  onClick={() => handleTogglePlanApproval(!planAssignmentsApproved)}
                  className={`px-4 py-2.5 rounded-xl font-extrabold text-xs whitespace-nowrap ${
                    planAssignmentsApproved
                      ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                      : 'bg-[#D4AF37] text-slate-950'
                  }`}
                >
                  {planAssignmentsApproved
                    ? '✓ Approved by Owner (Click to Pause)'
                    : 'Approve Phase 7 Plan Assignments'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {planProposals.map(plan => (
                  <div key={plan.tier} className="p-5 rounded-2xl border border-white/10 bg-white/[0.03] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-white">{plan.planName}</span>
                      <span className="text-base font-mono font-bold text-[#D4AF37]">
                        ${plan.priceMonthly}/mo (${plan.priceAnnual}/mo annual)
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-black/40 p-2.5 rounded-lg border border-white/5">
                      <div>
                        <div className="text-slate-400">Max Products</div>
                        <div className="font-mono font-bold text-white">{plan.maxProducts}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Booking Services</div>
                        <div className="font-mono font-bold text-white">{plan.maxBookingServices}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">AI Business Asst</div>
                        <div className="font-mono font-bold text-white">
                          {plan.aiBusinessAssistant ? 'Included' : 'Preview Only'}
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{plan.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
