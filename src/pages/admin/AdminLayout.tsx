import { Outlet, NavLink, Navigate, useNavigate, useLocation } from "react-router-dom";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { LayoutDashboard, ShoppingCart, Truck, Package, Settings, LogOut, FileSpreadsheet, Activity, Menu, LayoutTemplate, Wand2, BarChart3, PackageX, Upload, GitMerge, LineChart, Columns3, PackageCheck, MapPin, ScanLine, ImageUp, History, Radio, Zap, HelpCircle, ClipboardList, HeartPulse, Printer, Boxes, FileText, AlertTriangle, ListChecks, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useIsMobile } from "@/hooks/use-mobile";
import { Suspense, useState } from "react";
import { canAccessPath, queueOnlyRedirect } from "@/lib/adminPermissions";
import ToggleStore from "@/components/admin/ToggleStore";
import DefaultStorePicker from "@/components/admin/DefaultStorePicker";
import CallSyncPanels from "@/components/admin/CallSyncPanels";
import { useCourierAlertBadge } from "@/hooks/useCourierAlertBadge";
import { useCallSync } from "@/hooks/useCallSync";
import { isDesktopDevice, getOpenTelOnThisDevice, setOpenTelOnThisDevice } from "@/lib/callSync";
import { useCallQueueAccess } from "@/hooks/useCallQueueAccess";
import { Headphones } from "lucide-react";
import NewVersionBanner from "@/components/admin/NewVersionBanner";
import AdminMobileNav from "@/components/admin/AdminMobileNav";
import { useOpenIssueCount } from "@/hooks/useOpenIssueCount";

const navGroups = [
  {
    label: "Overview",
    items: [
      { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { to: "/admin/operator-stats", label: "Operator Stats", icon: BarChart3 },
      { to: "/admin/feedback", label: "Customer feedback", icon: BarChart3 },
      { to: "/accountant", label: "Accounting", icon: Calculator, adminOnly: true },
    ],
  },
  {
    label: "Warehouse",
    items: [
      { to: "/admin/packing", label: "Packing", icon: PackageCheck },
      { to: "/admin/bin-locations", label: "Bin Locations", icon: MapPin },
      { to: "/admin/fast-check", label: "Fast Check", icon: Zap },
      { to: "/admin/product-scan", label: "Product Scan", icon: ScanLine },
      { to: "/admin/photo-review", label: "Photo Review", icon: ImageUp },
      { to: "/admin/scan-history", label: "Scan History", icon: History },
      { to: "/admin/live-scans", label: "Live Scans", icon: Radio },
      { to: "/admin/unidentified-items", label: "Unidentified Items", icon: HelpCircle },
      { to: "/admin/inventory-audit", label: "Inventory Audit", icon: ClipboardList },
      { to: "/admin/sku-health", label: "SKU Health", icon: HeartPulse },
    ],
  },
  {
    label: "Shipping",
    items: [
      { to: "/admin/shipping", label: "Shipping", icon: Truck },
      { to: "/admin/courier-labels", label: "Courier Labels", icon: Printer },
      { to: "/admin/city-qa", label: "City QA", icon: MapPin },
    ],
  },
  {
    label: "Courier",
    items: [
      { to: "/admin/courier-import", label: "Import", icon: Upload },
      { to: "/admin/courier/today", label: "Today (Onway)", icon: Radio },
      { to: "/admin/courier/stats", label: "Statistics", icon: BarChart3 },
      { to: "/admin/courier/alerts", label: "Alerts", icon: AlertTriangle },
      { to: "/admin/courier/restock", label: "Restock", icon: PackageCheck },
      { to: "/admin/courier/statuses", label: "Statuses", icon: ListChecks },
      { to: "/admin/courier-import/mapping", label: "Import Mapping", icon: Columns3 },
      { to: "/admin/courier-import/return-matching", label: "Return Matching", icon: GitMerge },
      { to: "/admin/courier-import/analytics", label: "Shipment Browser", icon: LineChart },
    ],
  },
  {
    label: "Catalog",
    items: [
      { to: "/admin/products", label: "Products", icon: Package },
      { to: "/admin/landing-pages", label: "Landing Pages", icon: LayoutTemplate },
      { to: '/admin/reviews', label: 'Reviews', icon: ListChecks },
      { to: "/admin/products-import", label: "AI Import", icon: Wand2 },
      { to: "/admin/import-calculator", label: "Import & Profit Calc", icon: Calculator, adminOnly: true },
      { to: "/admin/stockout-demand", label: "Stockout Demand", icon: PackageX },
      { to: "/admin/test-sku", label: "Test SKUs", icon: Zap },
    ],
  },
  {
    label: "Wholesale",
    items: [
      { to: "/admin/wholesale/orders", label: "Wholesale CRM", icon: Boxes },
      { to: "/admin/wholesale/customs", label: "Customs & Docs", icon: FileText },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/admin/system-events", label: "System Events", icon: Activity },
      { to: "/admin/settings", label: "Settings", icon: Settings },
      { to: "/admin/settings/courier-export", label: "Export Template", icon: FileSpreadsheet },
    ],
  },
];

const AdminLayout = () => {
  const { user, signOut, isDemo, role } = useAdminAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const { data: alertCount } = useCourierAlertBadge();
  const callSync = useCallSync(user?.id);
  const [openTelHere, setOpenTelHere] = useState(() => getOpenTelOnThisDevice());
  const callQueue = useCallQueueAccess();
  const issueCount = useOpenIssueCount();

  const callSyncBadge = (
    <span className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className={`w-2 h-2 rounded-full ${callSync.connected ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
        {callSync.connected ? "Call sync: connected" : "Call sync: offline"}
      </span>
      {isDesktopDevice() && (
        <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={openTelHere}
            onChange={(e) => {
              setOpenTelOnThisDevice(e.target.checked);
              setOpenTelHere(e.target.checked);
            }}
          />
          Also open calls on this computer (Phone Link / Skype)
        </label>
      )}
    </span>
  );

  const OPERATOR_HIDDEN_GROUPS = ["Warehouse", "Courier", "Catalog", "Wholesale", "System"];
  const isOperator = role === "operator";
  const visibleGroups = navGroups
    .filter((g) => !(isOperator && OPERATOR_HIDDEN_GROUPS.includes(g.label)))
    .map((g) => ({ ...g, items: g.items.filter((n) => (!(n as { adminOnly?: boolean }).adminOnly || role === "admin") && canAccessPath(role, n.to) && !(isOperator && n.to === "/admin/dashboard")) }))
    .filter((g) => g.items.length > 0);

  const activeGroup =
    visibleGroups.find((g) => g.items.some((i) => pathname.startsWith(i.to)))?.label ??
    visibleGroups[0]?.label;
  const mobilePaths = visibleGroups.flatMap((group) => group.items.map((item) => item.to));
  const hasMobileShortcuts = mobilePaths.some((path) => [
    "/admin/dashboard", "/admin/courier-labels", "/admin/courier/today", "/admin/test-sku", "/admin/products",
  ].includes(path));
  const queueRedirect = queueOnlyRedirect(pathname, callQueue.queueOnly);

  const handleSignOut = async () => {
    await signOut();
    navigate("/admin");
  };

  const navContent = (
    <>
      <div className="p-4 border-b border-border shrink-0">
        <h2 className="text-lg font-extrabold text-foreground flex items-center gap-2">
          Admin
          {isDemo && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
              DEMO
            </span>
          )}
        </h2>
        <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
        <div className="mt-1.5">{callSyncBadge}</div>
        <ToggleStore className="mt-3 w-full" compact />
      </div>
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2">
        {callQueue.allowed && (
          <NavLink
            to="/admin/call-queue"
            onClick={() => setSheetOpen(false)}
            className={({ isActive }) =>
              `mb-1 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-colors ${
                isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
              }`
            }
          >
            <Headphones className="w-4 h-4 shrink-0" />
            Call Queue
          </NavLink>
        )}
        <NavLink
          to="/admin/issues"
          onClick={() => setSheetOpen(false)}
          className={({ isActive }) =>
            `mb-1 flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
            }`
          }
        >
          <span className="w-4 text-center">⚑</span>
          Issues
          {!!issueCount && <span className="ml-auto rounded-full bg-destructive px-2 text-xs font-bold text-destructive-foreground">{issueCount}</span>}
        </NavLink>
        <Accordion type="multiple" defaultValue={activeGroup ? [activeGroup] : []} className="space-y-1">
          {visibleGroups.map((group) => (
            <AccordionItem key={group.label} value={group.label} className="border-0">
              <AccordionTrigger className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground hover:no-underline hover:text-foreground">
                <span className="flex items-center gap-2">
                  {group.label}
                  {group.label === "Courier" && !!alertCount && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-300">
                      {alertCount}
                    </span>
                  )}
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-1">
                <div className="space-y-1">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSheetOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "text-foreground hover:bg-muted"
                        }`
                      }
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </nav>
      <div className="p-2 border-t border-border shrink-0">
        <Button variant="ghost" onClick={handleSignOut} className="w-full justify-start gap-3 text-sm">
          <LogOut className="w-4 h-4" />
          Sign Out
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-background">
      <DefaultStorePicker />
      {/* Desktop Sidebar */}
      {!isMobile && (
        <aside className="w-56 bg-card border-r border-border flex flex-col flex-shrink-0 sticky top-0 h-screen">
          {navContent}
        </aside>
      )}

      {/* Main content */}
      <main className={`flex-1 min-w-0 ${isMobile && hasMobileShortcuts ? "pb-[calc(88px+env(safe-area-inset-bottom))]" : ""}`}>
        {/* Mobile top bar */}
        {isMobile && (
          <div className="sticky top-0 z-40 flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="shrink-0" aria-label="Open admin menu">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0 flex flex-col h-full max-h-screen">
                {navContent}
              </SheetContent>
            </Sheet>
            <h2 className="text-base font-bold text-foreground">Admin</h2>
            <span className="ml-auto">{callSyncBadge}</span>
          </div>
        )}
        <NewVersionBanner />
        <CallSyncPanels incoming={callSync.incoming} onDismiss={callSync.dismiss} />
        {queueRedirect
          ? <Navigate to={queueRedirect} replace />
          : role === "operator" && !callQueue.loaded && pathname.startsWith("/admin/orders")
            ? null
            : <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading...</div>}><Outlet /></Suspense>}
      </main>
      {isMobile && <AdminMobileNav visiblePaths={mobilePaths} />}
    </div>
  );
};

export default AdminLayout;
