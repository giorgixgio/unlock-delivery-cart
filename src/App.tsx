import { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry as lazy } from '@/lib/deployGuard';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams, useSearchParams, useLocation } from "react-router-dom";
import { trackPageView } from "@/lib/metaPixel";
import { useSiteBranding } from "@/hooks/useSiteBranding";
import { CartProvider } from "@/contexts/CartContext";
import { DeliveryProvider } from "@/contexts/DeliveryContext";
import { AdminAuthProvider, useAdminAuth } from "@/contexts/AdminAuthContext";
import { StoreProvider } from "@/contexts/StoreContext";
import { CheckoutGateProvider } from "@/contexts/CheckoutGateContext";
import { CartOverlayProvider, useCartOverlay } from "@/contexts/CartOverlayContext";
import { LandingPageProvider } from "@/contexts/LandingPageContext";
import Index from "./pages/Index";
const Cart = lazy(() => import("./pages/Cart"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
import StickyCartHUD from "./components/StickyCartHUD";
import NotFound from "./pages/NotFound";
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminOrderDetail = lazy(() => import("./pages/admin/AdminOrderDetail"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminShipping = lazy(() => import("./pages/admin/AdminShipping"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminSystemEvents = lazy(() => import("./pages/admin/AdminSystemEvents"));
const CourierExportSettings = lazy(() => import("./pages/admin/CourierExportSettings"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminBatches = lazy(() => import("./pages/admin/AdminBatches"));
const AdminBatchDetail = lazy(() => import("./pages/admin/AdminBatchDetail"));
const Shop = lazy(() => import("./pages/Shop"));
const ProductLanding = lazy(() => import("./pages/ProductLanding"));
const BundleLanding = lazy(() => import("./pages/BundleLanding"));
const AdminLandingPages = lazy(() => import("./pages/admin/AdminLandingPages"));
const AdminProductsImport = lazy(() => import("./pages/admin/AdminProductsImport"));
const AdminPackingList = lazy(() => import("./pages/admin/AdminPackingList"));
const AdminOperatorStats = lazy(() => import("./pages/admin/AdminOperatorStats"));
const AdminPackingWaves = lazy(() => import("./pages/admin/AdminPackingWaves"));
const AdminPackingWaveDetail = lazy(() => import("./pages/admin/AdminPackingWaveDetail"));
const AdminPackingRun = lazy(() => import("./pages/admin/AdminPackingRun"));
const AdminStockoutDemand = lazy(() => import("./pages/admin/AdminStockoutDemand"));
const AdminCourierImport = lazy(() => import("./pages/admin/AdminCourierImport"));
const AdminCourierReturnMatching = lazy(() => import("./pages/admin/AdminCourierReturnMatching"));
const AdminCourierAnalytics = lazy(() => import("./pages/admin/AdminCourierAnalytics"));
const AdminCourierImportMapping = lazy(() => import("./pages/admin/AdminCourierImportMapping"));
const AdminPacking = lazy(() => import("./pages/admin/AdminPacking"));
const AdminCourierLabels = lazy(() => import("./pages/admin/AdminCourierLabels"));
const AdminCityQA = lazy(() => import("./pages/admin/AdminCityQA"));
const AdminBinLocations = lazy(() => import("./pages/admin/AdminBinLocations"));
const AdminProductScan = lazy(() => import("./pages/admin/AdminProductScan"));
const AdminPhotoReview = lazy(() => import("./pages/admin/AdminPhotoReview"));
const AdminScanHistory = lazy(() => import("./pages/admin/AdminScanHistory"));
const AdminLiveScans = lazy(() => import("./pages/admin/AdminLiveScans"));
const AdminUnidentifiedItems = lazy(() => import("./pages/admin/AdminUnidentifiedItems"));
const AdminInventoryAudit = lazy(() => import("./pages/admin/AdminInventoryAudit"));
const AdminSkuHealth = lazy(() => import("./pages/admin/AdminSkuHealth"));
const AdminWholesaleOrders = lazy(() => import("./pages/admin/AdminWholesaleOrders"));
const AdminWholesaleCustoms = lazy(() => import("./pages/admin/AdminWholesaleCustoms"));
const AdminFastInventoryCheck = lazy(() => import("./pages/admin/AdminFastInventoryCheck"));
const AdminCourierStats = lazy(() => import("./pages/admin/AdminCourierStats"));
const AdminCourierToday = lazy(() => import("./pages/admin/AdminCourierToday"));
const AdminCourierAlerts = lazy(() => import("./pages/admin/AdminCourierAlerts"));
const AdminCourierStatuses = lazy(() => import("./pages/admin/AdminCourierStatuses"));
const AdminCourierRestock = lazy(() => import("./pages/admin/AdminCourierRestock"));
const AdminTestSku = lazy(() => import("./pages/admin/AdminTestSku"));
const AdminReviews = lazy(() => import('./pages/admin/AdminReviews'));
const AdminCallQueue = lazy(() => import('./pages/admin/AdminCallQueue'));
const AdminIssues = lazy(() => import('./pages/admin/AdminIssues'));
const AdminImportCalculator = lazy(() => import('./pages/admin/AdminImportCalculator'));
const AccountantLayout = lazy(() => import('./pages/accountant/AccountantLayout'));
const AccountantPortal = lazy(() => import('./pages/accountant/AccountantPortal'));
const ReviewForm = lazy(() => import('./pages/ReviewForm'));
const OrderTracking = lazy(() => import('./pages/OrderTracking'));
const RefundRequest = lazy(() => import('./pages/RefundRequest'));
const AdminCustomerFeedback = lazy(() => import('./pages/admin/AdminCustomerFeedback'));
const StorePolicy = lazy(() => import('./pages/StorePolicy'));
import StorePolicyFooter from './components/StorePolicyFooter';
import { STORE_POLICY_LINKS } from '@/lib/storePolicies';

/** Landing page wrapper — provides LandingPageContext */
const LandingPageRoute = () => {
  const { slug } = useParams();
  return (
    <LandingPageProvider slug={slug || ""}>
      <ProductLanding />
    </LandingPageProvider>
  );
};

import { canAccessPath, roleHomePath } from "@/lib/adminPermissions";

const queryClient = new QueryClient();

const AdminGuard = ({ children }: { children: React.ReactNode }) => {
  const { loading, isStaff, isAccountant, session, role } = useAdminAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (session && isAccountant) return <Navigate to="/accountant" replace />;
  if (!session || !isStaff) return <Navigate to="/admin/login" replace />;
  // Restricted roles (warehouse, scanner): only their allowed sections
  if (!canAccessPath(role, location.pathname)) {
    return <Navigate to={roleHomePath(role)} replace />;
  }
  return <>{children}</>;
};

const AccountantGuard = ({ children }: { children: React.ReactNode }) => {
  const { loading, isAccountant, isStaff, session, role } = useAdminAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (!session) return <Navigate to="/admin/login" replace />;
  if (isAccountant || role === "admin") return <>{children}</>;
  if (isStaff) return <Navigate to={roleHomePath(role)} replace />;
  return <Navigate to="/admin/login" replace />;
};

const AdminLoginGuard = () => {
  const { loading, isStaff, isAccountant, session, role } = useAdminAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (session && (isStaff || isAccountant)) {
    return <Navigate to={roleHomePath(role)} replace />;
  }
  return <AdminLogin />;
};

/** Legacy /cart route redirects to current page with cart overlay open */
const LegacyCartRedirect = () => {
  return <Navigate to="/?cart=1" replace />;
};

/** Legacy /products/:handle route from old Shopify store → redirect to shop, preserving all query params */
const LegacyProductRedirect = () => {
  const { handle } = useParams();
  const [searchParams] = useSearchParams();
  const newParams = new URLSearchParams(searchParams);
  newParams.set("product_id", handle || "");
  return <Navigate to={`/shop?${newParams.toString()}`} replace />;
};

const CartOverlayRenderer = () => {
  const { isCartOpen } = useCartOverlay();
  const [hasOpened, setHasOpened] = useState(false);
  useEffect(() => {
    if (isCartOpen) setHasOpened(true);
  }, [isCartOpen]);
  if (!hasOpened) return null;
  return <Suspense fallback={null}><Cart isOpen={isCartOpen} /></Suspense>;
};

/** Applies per-domain storefront branding (never on /admin or /accountant) */
const StorefrontBranding = () => {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin") || location.pathname.startsWith("/accountant");
  return isAdmin ? null : <StorefrontBrandingApplier />;
};

const StorefrontBrandingApplier = () => {
  useSiteBranding();
  return null;
};

/** Fire Meta PageView on SPA route changes */
const MetaPageViewTracker = () => {
  const location = useLocation();
  useEffect(() => {
    trackPageView();
  }, [location.pathname]);
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <CartProvider>
        <DeliveryProvider>
          <AdminAuthProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <CartOverlayProvider>
              <CheckoutGateProvider>
                  <MetaPageViewTracker />
                  <StorefrontBranding />
                  <Suspense fallback={<div className="min-h-screen bg-background" />}>
                  <Routes>
                    {/* Storefront */}
                    <Route path="/" element={<Index />} />
                    <Route path="/cart" element={<LegacyCartRedirect />} />
                    <Route path="/success" element={<OrderSuccess />} />
                    <Route path="/shop" element={<Shop />} />
                    {STORE_POLICY_LINKS.map(link=><Route key={link.path} path={link.path} element={<StorePolicy />} />)}
                    {/* Landing page for individual products */}
                    <Route path="/p/:slug" element={<LandingPageRoute />} />
                    <Route path="/r/:token" element={<ReviewForm />} />
                    <Route path="/refund/:token" element={<Suspense fallback={null}><RefundRequest /></Suspense>} />
                    <Route path="/t/:token" element={<Suspense fallback={null}><OrderTracking /></Suspense>} />
                    {/* 5-for-49 bundle builder */}
                    <Route path="/5for39" element={<BundleLanding />} />
                    <Route path="/bundle" element={<BundleLanding />} />

                    {/* Legacy Shopify product URLs → redirect to shop with handle */}
                    <Route path="/products/:handle" element={<LegacyProductRedirect />} />

                    {/* Admin */}
                    <Route
                      path="/accountant"
                      element={
                        <AccountantGuard>
                          <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
                            <AccountantLayout />
                          </Suspense>
                        </AccountantGuard>
                      }
                    >
                      <Route
                        index
                        element={
                          <Suspense fallback={null}>
                            <AccountantPortal />
                          </Suspense>
                        }
                      />
                      <Route path="*" element={<Navigate to="/accountant" replace />} />
                    </Route>
                    <Route path="/admin/packing-list" element={<AdminGuard><Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}><AdminPackingList /></Suspense></AdminGuard>} />
                    <Route path="/admin/login" element={<Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}><AdminLoginGuard /></Suspense>} />
                    <Route
                      path="/admin"
                      element={
                        <AdminGuard>
                          <StoreProvider>
                            <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
                              <AdminLayout />
                            </Suspense>
                          </StoreProvider>
                        </AdminGuard>
                      }
                    >
                      <Route index element={<Navigate to="/admin/dashboard" replace />} />
                      <Route path="dashboard" element={<AdminDashboard />} />
                      <Route path="orders" element={<AdminOrders />} />
                      <Route path="operator-stats" element={<AdminOperatorStats />} />
                      <Route path="call-queue" element={<Suspense fallback={null}><AdminCallQueue /></Suspense>} />
                      <Route path="issues" element={<Suspense fallback={null}><AdminIssues /></Suspense>} />
                      <Route path="import-calculator" element={<Suspense fallback={null}><AdminImportCalculator /></Suspense>} />
                      <Route path="feedback" element={<Suspense fallback={null}><AdminCustomerFeedback /></Suspense>} />
                      <Route path="orders/:id" element={<AdminOrderDetail />} />
                      <Route path="batches" element={<AdminBatches />} />
                      <Route path="batches/:id" element={<AdminBatchDetail />} />
                      <Route path="packing-waves" element={<AdminPackingWaves />} />
                      <Route path="packing-waves/:id" element={<AdminPackingWaveDetail />} />
                      <Route path="packing-waves/:waveId/runs/:runId" element={<AdminPackingRun />} />
                      <Route path="shipping" element={<AdminShipping />} />
                      <Route path="courier-labels" element={<AdminCourierLabels />} />
                      <Route path="city-qa" element={<AdminCityQA />} />
                      <Route path="products" element={<AdminProducts />} />
                      <Route path="landing-pages" element={<AdminLandingPages />} />
                      <Route path="reviews" element={<AdminReviews />} />
                      <Route path="products-import" element={<AdminProductsImport />} />
                      <Route path="system-events" element={<AdminSystemEvents />} />
                      <Route path="stockout-demand" element={<AdminStockoutDemand />} />
                      <Route path="courier-import" element={<AdminCourierImport />} />
                      <Route path="courier-import/return-matching" element={<AdminCourierReturnMatching />} />
                      <Route path="courier-import/analytics" element={<AdminCourierAnalytics />} />
                      <Route path="courier-import/mapping" element={<AdminCourierImportMapping />} />
                      <Route path="courier/statuses" element={<AdminCourierStatuses />} />
                      <Route path="courier/stats" element={<AdminCourierStats />} />
                      <Route path="courier/today" element={<AdminCourierToday />} />
                      <Route path="courier/alerts" element={<AdminCourierAlerts />} />
                      <Route path="courier/restock" element={<AdminCourierRestock />} />
                      <Route path="test-sku" element={<AdminTestSku />} />
                      <Route path="packing" element={<AdminPacking />} />
                      <Route path="bin-locations" element={<AdminBinLocations />} />
                      <Route path="product-scan" element={<AdminProductScan />} />
                      <Route path="photo-review" element={<AdminPhotoReview />} />
                      <Route path="scan-history" element={<AdminScanHistory />} />
                      <Route path="live-scans" element={<AdminLiveScans />} />
                      <Route path="fast-check" element={<AdminFastInventoryCheck />} />
                      <Route path="unidentified-items" element={<AdminUnidentifiedItems />} />
                      <Route path="inventory-audit" element={<AdminInventoryAudit />} />
                      <Route path="sku-health" element={<AdminSkuHealth />} />
                      <Route path="wholesale/orders" element={<AdminWholesaleOrders />} />
                      <Route path="wholesale/customs" element={<AdminWholesaleCustoms />} />



                      
                      <Route path="settings" element={<AdminSettings />} />
                      <Route path="settings/courier-export" element={<CourierExportSettings />} />
                    </Route>

                    <Route path="*" element={<NotFound />} />
                   </Routes>
                  </Suspense>
                  <StorePolicyFooter />
                  <StickyCartHUD />
                  <CartOverlayRenderer />
                </CheckoutGateProvider>
              </CartOverlayProvider>
            </BrowserRouter>
          </AdminAuthProvider>
        </DeliveryProvider>
      </CartProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
