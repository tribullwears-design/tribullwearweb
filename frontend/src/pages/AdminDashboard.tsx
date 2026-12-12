import {
  Activity, AlertTriangle, Archive, BarChart3, Bell, Box, Boxes, ChevronDown, ChevronRight, Download, Eye, EyeOff, Megaphone,
  ClipboardList, DollarSign, FileText, Globe2, Image, LayoutDashboard,
  LifeBuoy, Menu, MoreHorizontal, PackageCheck, PackageOpen, PanelLeftClose, PanelLeftOpen,
  Percent, Plus, Search, Settings, ShoppingBag, SlidersHorizontal, Star, Store, Tag, Truck,
  UserRound, Users, Video, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { type Product, type ProductColorImageIndexes } from "../../../shared/products";
import { defaultProductTypeCategories, type ProductTypeCategory } from "../../../shared/productTypeCategories";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLocation } from "wouter";
import { apiFetch, apiUrl } from "../lib/api";
import { deleteAdminReview, fetchAdminReviews, type PublicReview } from "../lib/reviews";
import { deleteAdminUserAndRefresh, saveAdminUserAndRefresh } from "../lib/adminUsers";
import { adminPermissionSections, adminRoleTitles, defaultRolePermissions, getEffectiveAdminPermissions, hasAdminPermission, type AdminPermissions, type AdminRoleTitle, type AdminPermissionSection } from "../lib/adminAccess";
import { getAdminProductLoadError } from "../lib/adminProductError";
import AdminAccountSettings from "./AdminAccountSettings";
import AdminHelpCenter from "./AdminHelpCenter";
import AdminOperations, { type OperationModule } from "./AdminOperations";
import { getCheckoutPaymentLabel } from "../../../shared/checkout";
import { filterOrders, getDashboardMetrics, paginate, type DashboardMetrics, type DashboardRange } from "../lib/adminDashboardData";
import { createCategory, createSubcategory, defaultCategoryHierarchy, deleteCategory, deleteSubcategory as deleteSubcategoryApi, loadCategoryHierarchy, publishCategoryHierarchy, saveCategoryHierarchy, updateCategory, updateCategoryVisibility, updateSubcategory, updateSubcategoryVisibility, type CategoryHierarchy } from "../lib/categoryHierarchy";
import { deleteBanner, loadBanners, saveBanner, updateBanner, type CategoryBanner } from "../lib/categoryBanners";
import { loadFeatureImages, saveFeatureImage, type FeatureImageType } from "../lib/featureImages";
import { optimizeImageForUpload } from "../lib/optimizeImage";
import {
  deleteProductColorImage,
  deleteProductSideImage,
  fetchAdminProductColorImages,
  fetchAdminProductSideImages,
  MAX_PRODUCT_COLOR_IMAGES,
  MAX_PRODUCT_SIDE_IMAGES,
  saveProductColorImage,
  saveProductSideImage,
} from "../lib/productSideImages";
import { defaultGeneralSettings, defaultSocialSettings, defaultMovingNavbarSettings, fetchAdminFeaturedProductIds, fetchAdminGeneralSettings, fetchAdminMovingNavbarSettings, fetchAdminSocialSettings, saveAdminFeaturedProductIds, saveAdminGeneralSettings, saveAdminMovingNavbarSettings, saveAdminSocialSettings, type GeneralSettings, type MovingNavbarSettings, type SocialSettings } from "../lib/storefrontSettings";
import { saveSiteLogo } from "../lib/siteLogo";
import { fetchProductTypeCategories, saveProductTypeCategories as persistProductTypeCategories } from "../lib/productTypeCategories";
import { useSiteLogo } from "../contexts/SiteLogoContext";
import "./admin-dashboard.css";

type Icon = typeof LayoutDashboard;
type AdminProduct = Omit<Product, "category"> & {
  category: string;
  stock: number;
  status: "Active" | "Draft";
  sku: string;
  databaseProduct?: boolean;
  mainCategoryId?: string;
  subcategoryId?: string;
  mainCategory?: string;
  subcategory?: string;
  newArrival?: boolean;
  bestSelling?: boolean;
  discountOfferId?: string;
  colorImageIndexes?: ProductColorImageIndexes;
};
type StoredProduct = {
  id: string;
  _id?: string;
  name: string;
  description: string;
  price: number;
  compareAt: number | null;
  image: string;
  productType?: string;
  stock: number;
  sizes: string[];
  colors: string[];
  colorImageIndexes?: ProductColorImageIndexes;
  status: "Active" | "Draft";
  newArrival?: boolean;
  bestSelling?: boolean;
  discountOfferId?: string;
  mainCategoryId: string;
  subcategoryId: string;
  mainCategory: string;
  subcategory: string;
  createdAt: string;
  updatedAt: string;
};
type OrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
type AdminOrderItem = { id: string; name: string; price: number; image: string; quantity: number; variant?: string; lineTotal: number; customization?: { designFileName: string; specifications: string; hasDesign?: boolean } };
type AdminOrder = { id: string; customer: { name: string; email: string; phone: string }; shippingAddress: { address: string; apartment: string; city: string; state: string; pinCode: string; country: string }; items: AdminOrderItem[]; subtotal: number; shipping: number; discount: number; total: number; payment: { method: string; status: string }; paymentMode?: "test" | "razorpay" | "cod"; razorpayOrderId?: string; razorpayPaymentId?: string; status: OrderStatus; createdAt: string };
type AdminUser = { id: string; name: string; email: string; phone?: string; role: AdminRoleTitle; status: "Active" | "Inactive"; permissions: AdminPermissions; source?: "user-credentials" | "admin-datas" };
type AdminUserRecord = Omit<AdminUser, "email" | "phone"> & { source: "user-credentials" | "admin-datas" };
type AdminUserRecordGroup = { email: string; records: AdminUserRecord[] };
type AdminCustomerRecord = { id: string; name: string; username: string; email: string; mobile: string; isProfileComplete: boolean };
type AdminCustomer = AdminCustomerRecord & { orderCount: number; verifiedSpend: number };
type NavItem = { label: string; icon: Icon; screen: string };
type NavSection = { label: string; items: NavItem[] };

const navigation: NavSection[] = [
  { label: "Dashboard", items: [{ label: "Dashboard", icon: LayoutDashboard, screen: "dashboard" }] },
  { label: "Products", items: [{ label: "All Products", icon: ShoppingBag, screen: "products" }, { label: "Best Selling", icon: BarChart3, screen: "best-selling" }, { label: "New Arrivals", icon: Tag, screen: "new-arrivals" }, { label: "Add Product", icon: Plus, screen: "add-product" }, { label: "Product Variants", icon: Boxes, screen: "variants" }, { label: "Stock Alerts", icon: AlertTriangle, screen: "stock-alerts" }, { label: "Moving Navbar", icon: Megaphone, screen: "moving-navbar" }, { label: "Logo Update", icon: Image, screen: "logo-update" }, { label: "Customize Image", icon: Image, screen: "customize-image" }, { label: "Corporate Image", icon: Image, screen: "corporate-image" }, { label: "Categories", icon: Tag, screen: "categories" }, { label: "Inventory", icon: Box, screen: "inventory" }, { label: "Videos", icon: Video, screen: "videos" }, { label: "Banners", icon: Image, screen: "banners" }] },
  { label: "Orders", items: [{ label: "All Orders", icon: ClipboardList, screen: "orders" }, { label: "Pending Orders", icon: PackageOpen, screen: "orders-pending" }, { label: "Processing Orders", icon: Boxes, screen: "orders-processing" }, { label: "Shipped Orders", icon: Truck, screen: "orders-shipped" }, { label: "Delivered Orders", icon: PackageCheck, screen: "orders-delivered" }, { label: "Cancelled Orders", icon: Archive, screen: "orders-cancelled" }] },
  { label: "Operations", items: [{ label: "Returns & Exchanges", icon: Archive, screen: "returns" }, { label: "Shipping", icon: Truck, screen: "shipping" }, { label: "Payments & Refunds", icon: DollarSign, screen: "payments" }, { label: "Abandoned Carts", icon: ShoppingBag, screen: "abandoned-carts" }, { label: "Suppliers", icon: Users, screen: "suppliers" }, { label: "GST & Tax", icon: Percent, screen: "gst-tax" }, { label: "Bulk Import / Export", icon: Download, screen: "bulk-import-export" }, { label: "Activity Logs", icon: Activity, screen: "activity-logs" }, { label: "Backup & Restore", icon: Archive, screen: "backup-restore" }] },
  { label: "Customers", items: [{ label: "Customers", icon: Users, screen: "customers" }, { label: "Customer Details", icon: UserRound, screen: "customer-details" }] },
  { label: "Marketing", items: [{ label: "Discounts", icon: Percent, screen: "discounts" }, { label: "Coupons", icon: Tag, screen: "coupons" }] },
  { label: "Content", items: [{ label: "Collections", icon: Boxes, screen: "collections" }, { label: "Reviews", icon: Star, screen: "reviews" }, { label: "SEO Management", icon: Globe2, screen: "seo" }, { label: "Notifications", icon: Bell, screen: "notifications" }, { label: "Social Media", icon: Globe2, screen: "social-media" }] },
  { label: "Analytics", items: [{ label: "Analytics", icon: BarChart3, screen: "analytics" }, { label: "Sales Reports", icon: Activity, screen: "sales-reports" }, { label: "Product Reports", icon: FileText, screen: "product-reports" }] },
  { label: "Settings", items: [{ label: "General Settings", icon: Settings, screen: "general-settings" }, { label: "Account Settings", icon: UserRound, screen: "account-settings" }, { label: "Admin Users", icon: Users, screen: "admin-users" }] },
  { label: "Help", items: [{ label: "Help Center", icon: LifeBuoy, screen: "help-center" }] },
];
const adminRoutes: Record<string, string> = {
  dashboard: "/admin26/dashboard",
  products: "/admin26/products",
  "best-selling": "/admin26/products/best-selling",
  "new-arrivals": "/admin26/products/new-arrivals",
  "add-product": "/admin26/products/add",
  "moving-navbar": "/admin26/products/moving-navbar",
  "logo-update": "/admin26/products/logo",
  "customize-image": "/admin26/products/customize-image",
  "corporate-image": "/admin26/products/corporate-image",
  variants: "/admin26/products/variants",
  "stock-alerts": "/admin26/products/stock-alerts",
  categories: "/admin26/products/categories",
  inventory: "/admin26/products/inventory",
  orders: "/admin26/orders",
  "orders-pending": "/admin26/orders/pending",
  "orders-processing": "/admin26/orders/processing",
  "orders-shipped": "/admin26/orders/shipped",
  "orders-delivered": "/admin26/orders/delivered",
  "orders-cancelled": "/admin26/orders/cancelled",
  returns: "/admin26/operations/returns",
  shipping: "/admin26/operations/shipping",
  payments: "/admin26/operations/payments",
  "abandoned-carts": "/admin26/operations/abandoned-carts",
  suppliers: "/admin26/operations/suppliers",
  "gst-tax": "/admin26/operations/gst-tax",
  "bulk-import-export": "/admin26/operations/bulk-import-export",
  "activity-logs": "/admin26/operations/activity-logs",
  "backup-restore": "/admin26/operations/backup-restore",
  customers: "/admin26/customers",
  "customer-details": "/admin26/customers/details",
  discounts: "/admin26/marketing/discounts",
  coupons: "/admin26/marketing/coupons",
  promotions: "/admin26/marketing/promotions",
  banners: "/admin26/products/banners",
  videos: "/admin26/products/videos",
  collections: "/admin26/content/collections",
  reviews: "/admin26/content/reviews",
  seo: "/admin26/content/seo",
  notifications: "/admin26/content/notifications",
  featured: "/admin26/content/featured-products",
  "social-media": "/admin26/content/social-media",
  analytics: "/admin26/analytics",
  "sales-reports": "/admin26/analytics/sales-reports",
  "product-reports": "/admin26/analytics/product-reports",
  "general-settings": "/admin26/settings/general",
  "account-settings": "/admin26/settings/account",
  "admin-users": "/admin26/settings/admin-users",
  "help-center": "/admin26/help",
};

const permissionSections: { key: AdminPermissionSection; label: string }[] = [
  { key: "dashboard", label: "Dashboard" }, { key: "products", label: "Products" }, { key: "orders", label: "Orders" },
  { key: "customers", label: "Customers" }, { key: "marketing", label: "Marketing" }, { key: "content", label: "Content" },
  { key: "analytics", label: "Analytics" }, { key: "settings", label: "Settings" }, { key: "adminUsers", label: "Admin Users" },
];
function summarizeAdminPermissions(permissions: AdminPermissions) {
  return permissionSections
    .filter(({ key }) => permissions[key].view || permissions[key].edit)
    .map(({ key, label }) => `${label} (${permissions[key].edit ? "edit" : "view"})`)
    .join(", ") || "None";
}
type CurrentAdmin = { id?: string; role: AdminRoleTitle; status: "Active" | "Inactive"; permissions: AdminPermissions };

function permissionSectionForScreen(screen: string): AdminPermissionSection {
  if (["products", "best-selling", "new-arrivals", "add-product", "edit-product", "variants", "stock-alerts", "logo-update", "customize-image", "corporate-image", "categories", "inventory", "videos", "banners"].includes(screen)) return "products";
  if (screen.startsWith("orders") || ["returns", "shipping", "payments", "abandoned-carts"].includes(screen)) return "orders";
  if (["customers", "customer-details"].includes(screen)) return "customers";
  if (["discounts", "coupons", "promotions"].includes(screen)) return "marketing";
  if (screen === "notifications") return "orders";
  if (["collections", "featured", "reviews", "seo", "social-media", "moving-navbar"].includes(screen)) return "content";
  if (["analytics", "sales-reports", "product-reports"].includes(screen)) return "analytics";
  if (["suppliers", "gst-tax", "bulk-import-export", "activity-logs", "backup-restore"].includes(screen)) return "settings";
  if (screen === "admin-users") return "adminUsers";
  if (screen === "general-settings") return "settings";
  return "dashboard";
}

function StatusPill({ status }: { status: string }) { return <span className={`admin-status admin-status--${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span>; }
function ReportingRangeControl({ range, onChange }: { range: DashboardRange; onChange: (value: string) => void }) { return <div className="admin-table-filters"><label>Reporting period<select value={range} onChange={(event) => onChange(event.target.value)}><option>Today</option><option>Yesterday</option><option>Last 7 days</option><option>Last 30 days</option></select></label></div>; }
function SectionHeading({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) { return <div className="admin-section-heading"><h2>{title}</h2>{action && <button className="admin-text-button" type="button" onClick={onAction}>{action}<ChevronRight size={15} /></button>}</div>; }
function EmptyState({ title, message, action, onAction }: { title: string; message: string; action?: string; onAction?: () => void }) { return <div className="admin-empty-state"><div className="admin-empty-state__icon"><Box size={20} /></div><strong>{title}</strong><span>{message}</span>{action && <button type="button" className="admin-primary-button" onClick={onAction}>{action}</button>}</div>; }

function ProductTable({ products, onSelect, onEdit, onAdjustStock, onDelete, deletingProductId, alignActionsRight = false }: { products: AdminProduct[]; onSelect?: (product: AdminProduct) => void; onEdit?: (product: AdminProduct) => void; onAdjustStock?: (product: AdminProduct) => void; onDelete?: (product: AdminProduct) => void; deletingProductId?: string | null; alignActionsRight?: boolean }) {
  return <div className="admin-table-scroll"><table className={`admin-table${alignActionsRight ? " admin-products-table" : ""}`}><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th className="admin-table-actions-heading">Actions</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><div className="admin-product-name"><img className="admin-real-product-thumb" src={product.image} alt="" /><strong>{product.name}</strong></div></td><td>{product.mainCategory && product.subcategory ? `${product.mainCategory} · ${product.subcategory}` : product.category}</td><td><strong>₹{product.price.toLocaleString("en-IN")}</strong></td><td>{product.stock}</td><td><StatusPill status={product.stock === 0 ? "Out of stock" : product.stock < 10 ? "Low stock" : product.status} /></td><td className="admin-table-actions"><div>{onSelect && <button className="admin-small-button" type="button" onClick={() => onSelect(product)}>View</button>}{onEdit && <button className="admin-small-button" type="button" onClick={() => onEdit(product)}>Edit</button>}{onAdjustStock && <button className="admin-small-button" type="button" onClick={() => onAdjustStock(product)}>Adjust</button>}{onDelete && <button className="admin-small-button" type="button" disabled={deletingProductId === product.id} onClick={() => onDelete(product)}>{deletingProductId === product.id ? "Deleting..." : "Delete"}</button>}</div></td></tr>)}</tbody></table></div>;
}
function OrderTable({ orders, onSelect }: { orders: AdminOrder[]; onSelect: (order: AdminOrder) => void }) {
  return orders.length ? <div className="admin-table-scroll"><table className="admin-table">
    <thead><tr><th>Order ID</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th /></tr></thead>
    <tbody>{orders.map((order) => <tr key={order.id}>
      <td><strong className="admin-order-id">{order.id}</strong></td>
      <td><strong>{order.customer.name}</strong><br /><span>{order.customer.email}</span></td>
      <td>{new Date(order.createdAt).toLocaleString("en-IN")}</td>
      <td>{order.items.reduce((count, item) => count + item.quantity, 0)}</td>
      <td><strong>₹{order.total.toLocaleString("en-IN")}</strong></td>
      <td>{getCheckoutPaymentLabel(order.payment.method)} ({order.payment.status}){order.paymentMode === "razorpay" && <small className="admin-order-payment-reference">Gateway order: {order.razorpayOrderId || "—"}<br />Payment ID: {order.razorpayPaymentId || "—"}</small>}</td>
      <td><StatusPill status={order.status} /></td>
      <td><button className="admin-more-button" type="button" aria-label={`View order ${order.id}`} onClick={() => onSelect(order)}><MoreHorizontal size={18} /></button></td>
    </tr>)}</tbody>
  </table></div> : <EmptyState title="No orders found." message="Orders will appear here when customers place an order." />;
}
function PaginationControls({ page, totalPages, totalItems, pageSize, onPageChange }: { page: number; totalPages: number; totalItems: number; pageSize: number; onPageChange: (page: number) => void }) {
  const firstItem = totalItems ? (page - 1) * pageSize + 1 : 0;
  const lastItem = Math.min(page * pageSize, totalItems);
  return <div className="admin-pagination" aria-label="Table pagination">
    <span>Showing {firstItem}–{lastItem} of {totalItems}</span>
    <div>
      <button className="admin-secondary-button" type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
      <span>Page {page} of {totalPages}</span>
      <button className="admin-secondary-button" type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</button>
    </div>
  </div>;
}
function InventoryAdjustmentDialog({ product, adjustment, error, saving, onAdjustmentChange, onClose, onSubmit }: { product: AdminProduct; adjustment: string; error: string; saving: boolean; onAdjustmentChange: (value: string) => void; onClose: () => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void }) {
  return <div className="admin-modal-backdrop" onClick={saving ? undefined : onClose}>
    <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-adjustment-title" onClick={(event) => event.stopPropagation()}>
      <button type="button" className="admin-modal-close" aria-label="Close inventory adjustment" disabled={saving} onClick={onClose}><X size={17} /></button>
      <h2 id="inventory-adjustment-title">Adjust inventory</h2>
      <p><strong>{product.name}</strong><br />Current stock: {product.stock} units</p>
      <form className="admin-form" onSubmit={onSubmit}>
        <label><span>Unit adjustment</span><input type="number" step="1" required value={adjustment} onChange={(event) => onAdjustmentChange(event.target.value)} aria-describedby="inventory-adjustment-help" /></label>
        <small id="inventory-adjustment-help">Enter a positive number to add stock or a negative number to remove stock. Stock cannot fall below zero.</small>
        {error && <p className="admin-image-error" role="alert">{error}</p>}
        <div className="admin-form-actions">
          <button className="admin-primary-button" type="submit" disabled={saving}>{saving ? "Updating..." : "Update stock"}</button>
          <button className="admin-secondary-button" type="button" disabled={saving} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </section>
  </div>;
}
type AdminCollection = { id: string; name: string; description: string; productIds: string[]; isVisible: boolean; createdAt: string; updatedAt: string };
type AdminOfferKind = "discount" | "coupon" | "promotion";
type AdminOffer = { id: string; kind: AdminOfferKind; name: string; code?: string; discountType: "percentage" | "fixed"; value: number; minimumOrderAmount: number; startsAt: string | null; endsAt: string | null; isActive: boolean; createdAt: string; updatedAt: string };
let latestDiscountOffers: AdminOffer[] = [];
function CollectionManagement({ products, productsLoading, productsError, onRefreshProducts }: { products: StoredProduct[]; productsLoading: boolean; productsError: string; onRefreshProducts: () => void }) {
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", description: "", productIds: [] as string[], isVisible: true });

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/admin/collections", { cache: "no-store" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Unable to load collections.");
      }
      setCollections(await response.json() as AdminCollection[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load collections.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const reset = () => {
    setForm({ name: "", description: "", productIds: [], isVisible: true });
    setEditingId(null);
    setError("");
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(editingId ? `/api/admin/collections/${encodeURIComponent(editingId)}` : "/api/admin/collections", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Collection could not be saved.");
      }
      const saved = await response.json() as AdminCollection;
      setCollections((current) => editingId ? current.map((collection) => collection.id === saved.id ? saved : collection) : [saved, ...current]);
      toast.success(editingId ? "Collection updated." : "Collection created.");
      reset();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Collection could not be saved.";
      setError(message);
      toast.error("Collection was not saved.", { description: message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (collection: AdminCollection) => {
    if (!window.confirm(`Delete the collection "${collection.name}"? Products will not be deleted.`)) return;
    setError("");
    try {
      const response = await apiFetch(`/api/admin/collections/${encodeURIComponent(collection.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Collection could not be deleted.");
      }
      setCollections((current) => current.filter((item) => item.id !== collection.id));
      toast.success("Collection deleted.");
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : "Collection could not be deleted.";
      setError(message);
      toast.error("Collection was not deleted.", { description: message });
    }
  };

  const toggleProduct = (id: string) => {
    setForm((current) => {
      const productIds = current.productIds.includes(id)
        ? current.productIds.filter((productId) => productId !== id)
        : current.productIds.length < 24 ? [...current.productIds, id] : current.productIds;
      return { ...current, productIds };
    });
  };

  return <AdminPanel title="Collections">
    {error && <p className="admin-image-error" role="alert">{error}</p>}
    <form className="admin-form admin-collection-form" onSubmit={save}>
      <label><span>Collection name</span><input required maxLength={80} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
      <label><span>Description</span><textarea maxLength={500} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></label>
      <label className="admin-toggle-label"><span>Storefront visibility</span><input type="checkbox" checked={form.isVisible} onChange={(event) => setForm((current) => ({ ...current, isVisible: event.target.checked }))} /><strong>{form.isVisible ? "Visible" : "Hidden"}</strong></label>
      <fieldset className="admin-collection-products">
        <legend>Products ({form.productIds.length}/24)</legend>
        {productsLoading ? <p>Loading products...</p> : productsError ? <><p className="admin-image-error" role="alert">{productsError}</p><button type="button" className="admin-secondary-button" onClick={onRefreshProducts}>Retry products</button></> : products.filter((product) => product.status === "Active").map((product) => <label key={product.id}><input type="checkbox" checked={form.productIds.includes(product.id)} disabled={!form.productIds.includes(product.id) && form.productIds.length >= 24} onChange={() => toggleProduct(product.id)} /><span>{product.name}</span></label>)}
      </fieldset>
      <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={saving || productsLoading || Boolean(productsError)}>{saving ? "Saving..." : editingId ? "Save Collection" : "Create Collection"}</button>{editingId && <button className="admin-secondary-button" type="button" disabled={saving} onClick={reset}>Cancel</button>}</div>
    </form>
    <div className="admin-collection-list">
      <SectionHeading title="Saved collections" />
      {loading ? <p>Loading collections...</p> : collections.length ? collections.map((collection) => <div className="admin-management-row" key={collection.id}><div><strong>{collection.name}</strong><span>{collection.productIds.length} products · {collection.isVisible ? "Visible" : "Hidden"}</span>{collection.description && <span>{collection.description}</span>}</div><div className="admin-admin-actions"><button className="admin-small-button" type="button" onClick={() => { setEditingId(collection.id); setForm({ name: collection.name, description: collection.description, productIds: collection.productIds, isVisible: collection.isVisible }); setError(""); }}>Edit</button><button className="admin-small-button" type="button" onClick={() => void remove(collection)}>Delete</button></div></div>) : <p>No collections created yet.</p>}
    </div>
  </AdminPanel>;
}
function OfferManagement({ kind }: { kind: AdminOfferKind }) {
  const [offers, setOffers] = useState<AdminOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", code: "", discountType: "percentage" as "percentage" | "fixed", value: "", minimumOrderAmount: "0", startsAt: "", endsAt: "", isActive: false });
  const heading = kind === "coupon" ? "Coupons" : kind === "discount" ? "Discounts" : "Promotions";

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch(`/api/admin/marketing/${kind}`, { cache: "no-store" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || `Unable to load ${heading.toLowerCase()}.`);
      }
      setOffers(await response.json() as AdminOffer[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : `Unable to load ${heading.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, [kind]);

  const reset = () => {
    setEditingId(null);
    setForm({ name: "", code: "", discountType: "percentage", value: "", minimumOrderAmount: "0", startsAt: "", endsAt: "", isActive: false });
    setError("");
  };

  const edit = (offer: AdminOffer) => {
    setEditingId(offer.id);
    setForm({
      name: offer.name,
      code: offer.code || "",
      discountType: offer.discountType,
      value: String(offer.value),
      minimumOrderAmount: String(offer.minimumOrderAmount),
      startsAt: offer.startsAt ? offer.startsAt.slice(0, 16) : "",
      endsAt: offer.endsAt ? offer.endsAt.slice(0, 16) : "",
      isActive: offer.isActive,
    });
    setError("");
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(form.value);
    const minimumOrderAmount = Number(form.minimumOrderAmount);
    if (!Number.isFinite(value) || !Number.isFinite(minimumOrderAmount)) {
      setError("Enter valid numeric discount and minimum-order values.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(editingId ? `/api/admin/marketing/${kind}/${encodeURIComponent(editingId)}` : `/api/admin/marketing/${kind}`, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          name: form.name,
          ...(kind === "coupon" ? { code: form.code } : {}),
          discountType: form.discountType,
          value,
          minimumOrderAmount,
          startsAt: form.startsAt ? `${form.startsAt}:00Z` : null,
          endsAt: form.endsAt ? `${form.endsAt}:00Z` : null,
          isActive: form.isActive,
        }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || `${heading} could not be saved.`);
      }
      const saved = await response.json() as AdminOffer;
      await refresh();
      toast.success(`${heading.slice(0, -1)} saved.`);
      reset();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : `${heading} could not be saved.`;
      setError(message);
      toast.error(`${heading} were not saved.`, { description: message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (offer: AdminOffer) => {
    if (!window.confirm(`Delete "${offer.name}"? This will not alter existing orders.`)) return;
    setError("");
    try {
      const response = await apiFetch(`/api/admin/marketing/${kind}/${encodeURIComponent(offer.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || `${heading} could not be deleted.`);
      }
      await refresh();
      toast.success(`${heading.slice(0, -1)} deleted.`);
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : `${heading} could not be deleted.`;
      setError(message);
      toast.error(`${heading} were not deleted.`, { description: message });
    }
  };

  return <AdminPanel title={heading}>
    <p className="admin-data-warning">Offers are saved and validated as configuration. They are not applied to checkout or existing orders; checkout remains unavailable for real payments until a verified payment integration is configured.</p>
    {error && <p className="admin-image-error" role="alert">{error}</p>}
    <form className="admin-form" onSubmit={save}>
      <label><span>Name</span><input required maxLength={80} value={form.name} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
      {kind === "coupon" && <label><span>Coupon code</span><input required minLength={3} maxLength={32} value={form.code} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} /></label>}
      <label><span>Discount type</span><select value={form.discountType} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, discountType: event.target.value as "percentage" | "fixed" }))}><option value="percentage">Percentage</option><option value="fixed">Fixed amount (₹)</option></select></label>
      <label><span>{form.discountType === "percentage" ? "Percent off" : "Amount off (₹)"}</span><input required type="number" min="0.01" max={form.discountType === "percentage" ? 100 : undefined} step="0.01" value={form.value} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, value: event.target.value }))} /></label>
      <label><span>Minimum order amount (₹)</span><input required type="number" min="0" step="0.01" value={form.minimumOrderAmount} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, minimumOrderAmount: event.target.value }))} /></label>
      <label><span>Starts at (UTC)</span><input type="datetime-local" value={form.startsAt} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} /></label>
      <label><span>Ends at (UTC)</span><input type="datetime-local" value={form.endsAt} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))} /></label>
      <label className="admin-toggle-label"><span>Configuration status</span><input type="checkbox" checked={form.isActive} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /><strong>{form.isActive ? "Active" : "Inactive"}</strong></label>
      <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? `Save ${heading.slice(0, -1)}` : `Create ${heading.slice(0, -1)}`}</button>{editingId && <button className="admin-secondary-button" type="button" disabled={saving} onClick={reset}>Cancel</button>}</div>
    </form>
    <div className="admin-collection-list"><SectionHeading title={`Saved ${heading.toLowerCase()}`} />{loading ? <p>Loading {heading.toLowerCase()}...</p> : offers.length ? offers.map((offer) => <div className="admin-management-row" key={offer.id}><div><strong>{offer.name}{offer.code ? ` · ${offer.code}` : ""}</strong><span>{offer.discountType === "percentage" ? `${offer.value}% off` : `₹${offer.value.toLocaleString("en-IN")} off`} · minimum ₹{offer.minimumOrderAmount.toLocaleString("en-IN")}</span><span>{offer.isActive ? "Active configuration" : "Inactive"}{offer.startsAt ? ` · Starts ${new Date(offer.startsAt).toLocaleString("en-IN")}` : ""}{offer.endsAt ? ` · Ends ${new Date(offer.endsAt).toLocaleString("en-IN")}` : ""}</span></div><div className="admin-admin-actions"><button className="admin-small-button" type="button" onClick={() => edit(offer)}>Edit</button><button className="admin-small-button" type="button" onClick={() => void remove(offer)}>Delete</button></div></div>) : <p>No {heading.toLowerCase()} configured.</p>}</div>
  </AdminPanel>;
}
type AdminVideo = { id: string; title: string; url: string; mimeType?: string; isActive: boolean; createdAt: string };
type AdminVideoUploadResult = { replaced: boolean; cleanupWarning?: string };
function VideoManagement() {
  const [videos, setVideos] = useState<AdminVideo[]>([]); const [title, setTitle] = useState(""); const [selectedFile, setSelectedFile] = useState<File | null>(null); const [previewUrl, setPreviewUrl] = useState(""); const [editingId, setEditingId] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [uploadProgress, setUploadProgress] = useState(0); const [error, setError] = useState("");
  const refresh = async () => { setLoading(true); try { const response = await apiFetch("/api/admin/videos", { cache: "no-store" }); if (!response.ok) throw new Error("Unable to load videos"); setVideos(await response.json() as AdminVideo[]); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load videos"); } finally { setLoading(false); } };
  useEffect(() => { void refresh(); }, []);
  const reset = () => { setEditingId(null); setTitle(""); setSelectedFile(null); setUploadProgress(0); setPreviewUrl(""); };
  const selectFile = (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0] || null; if (!file) return; if (!["video/mp4", "video/webm", "video/ogg"].includes(file.type)) { setError("Upload an MP4, WebM, or OGG video."); return; } if (file.size > 100 * 1024 * 1024) { setError("Video must be smaller than 100 MB."); return; } setError(""); setSelectedFile(file); setPreviewUrl(URL.createObjectURL(file)); };
  const upload = (file: File, name: string) => new Promise<AdminVideoUploadResult>((resolve, reject) => { const request = new XMLHttpRequest(); request.open("POST", apiUrl("/api/admin/videos/upload")); request.withCredentials = true; request.setRequestHeader("Content-Type", file.type); request.setRequestHeader("X-Video-Name", name); request.upload.onprogress = (event) => { if (event.lengthComputable) setUploadProgress(Math.round((event.loaded / event.total) * 100)); }; request.onload = () => { if (request.status >= 200 && request.status < 300) { try { const result = JSON.parse(request.responseText) as AdminVideoUploadResult; if (typeof result.replaced !== "boolean") throw new Error("The server returned an invalid upload result."); resolve(result); } catch (cause) { reject(cause instanceof Error ? cause : new Error("Unable to read video upload result")); } } else { try { reject(new Error((JSON.parse(request.responseText) as { error?: string }).error || "Unable to upload video")); } catch { reject(new Error("Unable to upload video")); } } }; request.onerror = () => reject(new Error("Unable to upload video")); request.send(file); });
  const save = async (event: React.FormEvent) => { event.preventDefault(); if (!title.trim()) return; if (!editingId && !selectedFile) { setError("Choose a video file to upload."); return; } setSaving(true); setError(""); setUploadProgress(0); try { let uploadResult: AdminVideoUploadResult | undefined; if (editingId) { const response = await apiFetch(`/api/admin/videos/${editingId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) }); if (!response.ok) { const body = await response.json() as { error?: string }; throw new Error(body.error || "Unable to rename video"); } } else { uploadResult = await upload(selectedFile!, title); } await refresh(); reset(); if (uploadResult?.cleanupWarning) toast.warning("Video saved, but old-file cleanup needs attention.", { description: uploadResult.cleanupWarning }); else toast.success(editingId ? "Video name updated." : uploadResult?.replaced ? "Existing video replaced." : "Video uploaded."); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save video"); } finally { setSaving(false); } };
  const remove = async (video: AdminVideo) => { if (!window.confirm(`Delete “${video.title}”?`)) return; setError(""); const response = await apiFetch(`/api/admin/videos/${video.id}`, { method: "DELETE" }); if (!response.ok) { setError("Unable to delete video"); return; } await refresh(); toast.success("Video deleted."); };
  return <AdminPanel title="Videos"><form className="admin-form" onSubmit={save}><label><span>Video Name</span><input required maxLength={120} value={title} disabled={saving} onChange={(event) => setTitle(event.target.value)} /></label>{!editingId && <><p className="admin-data-caption">Uploading with an existing video name replaces that video; a new name adds a video.</p><label><span>Upload Video</span><input required type="file" accept="video/mp4,video/webm,video/ogg,.mp4,.webm,.ogg" disabled={saving} onChange={selectFile} />{selectedFile && <small>{selectedFile.name}</small>}</label></>}{previewUrl && <video controls muted preload="metadata" src={previewUrl} style={{ width: "100%", maxHeight: 220 }} aria-label="Selected video preview" />}{saving && !editingId && <progress value={uploadProgress} max={100} aria-label="Video upload progress">{uploadProgress}%</progress>}<div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={saving}>{saving ? editingId ? "Saving..." : `Uploading ${uploadProgress}%...` : editingId ? "Save Name" : "Upload Video"}</button>{editingId && <button type="button" className="admin-secondary-button" disabled={saving} onClick={reset}>Cancel</button>}</div></form>{error && <p className="admin-image-error" role="alert">{error}</p>}<div className="admin-collection-list"><SectionHeading title="Saved videos" />{loading ? <p>Loading videos...</p> : videos.length ? videos.map((video) => <div className="admin-management-row" key={video.id}><div><strong>{video.title}</strong><video controls preload="metadata" src={video.url} style={{ width: "min(320px, 100%)", maxHeight: 180 }} aria-label={`${video.title} preview`} /></div><div className="admin-admin-actions"><a className="admin-small-button" href={video.url} target="_blank" rel="noreferrer">View</a><button className="admin-small-button" type="button" onClick={() => { setEditingId(video.id); setTitle(video.title); setSelectedFile(null); setPreviewUrl(""); }}>Edit name</button><button className="admin-small-button" type="button" onClick={() => void remove(video)}>Delete</button></div></div>) : <p>No videos saved.</p>}</div></AdminPanel>;
}
function AdminPanel({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) { return <section className="admin-panel admin-workspace-panel"><SectionHeading title={title} action={action} onAction={onAction} />{children}</section>; }

function MovingNavbarManagement({ canEdit }: { canEdit: boolean }) {
  const [settings, setSettings] = useState<MovingNavbarSettings>(defaultMovingNavbarSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void fetchAdminMovingNavbarSettings()
      .then((saved) => {
        if (active) setSettings(saved);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load moving navbar settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [loadVersion]);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      setSettings(await saveAdminMovingNavbarSettings(settings));
      setNotice("Moving navbar saved.");
      toast.success("Moving navbar saved.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Unable to save moving navbar settings.";
      setError(message);
      toast.error("Moving navbar was not saved.", { description: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPanel title="Moving Navbar">
      <p className="admin-data-caption">Set the scrolling announcement text, its underlined link label, and where customers go when they click it.</p>
      {loading ? <p>Loading saved settings...</p> : (
        <form className="admin-form" onSubmit={save}>
          <label>
            <span>Enter words</span>
            <input required maxLength={100} value={settings.message} disabled={Boolean(error) || saving || !canEdit} onChange={(event) => setSettings((current) => ({ ...current, message: event.target.value }))} />
          </label>
          <label>
            <span>Link text (underlined)</span>
            <input required maxLength={40} value={settings.linkText} disabled={Boolean(error) || saving || !canEdit} onChange={(event) => setSettings((current) => ({ ...current, linkText: event.target.value }))} />
          </label>
          <label>
            <span>Link URL (internal path)</span>
            <input required maxLength={512} placeholder="/products" value={settings.linkUrl} disabled={Boolean(error) || saving || !canEdit} onChange={(event) => setSettings((current) => ({ ...current, linkUrl: event.target.value }))} />
          </label>
          <div className="admin-moving-navbar-preview">
            <span>Preview</span>
            <div>{settings.message} <a href={settings.linkUrl || "/products"}>{settings.linkText || "SHOP NOW"}</a> ✦</div>
          </div>
          {error && <><p className="admin-image-error" role="alert">{error}. Reload the saved values before editing.</p><button className="admin-secondary-button" type="button" onClick={() => setLoadVersion((version) => version + 1)}>Retry loading</button></>}
          {canEdit && <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={Boolean(error) || saving}>{saving ? "Saving..." : "Save Moving Navbar"}</button></div>}
          {notice && <p className="admin-form-success" role="status">{notice}</p>}
        </form>
      )}
    </AdminPanel>
  );
}

type ProductFormState = { name: string; description: string; price: string; compareAt: string; category: string; subcategory: string; productType: string; image: string; stock: string; sizes: string; colors: string; colorImageIndexes: ProductColorImageIndexes; status: string; newArrival: boolean; bestSelling: boolean; discountOfferId: string };

function areColorImageIndexesEqual(left: ProductColorImageIndexes, right: ProductColorImageIndexes = {}) {
  const leftEntries = Object.entries(left);
  return leftEntries.length === Object.keys(right).length
    && leftEntries.every(([color, imageIndex]) => right[color] === imageIndex);
}

function ProductSideImagesField({ productId, pendingImages, onPendingImagesChange, disabled }: {
  productId?: string;
  pendingImages: Array<string | null>;
  onPendingImagesChange: React.Dispatch<React.SetStateAction<Array<string | null>>>;
  disabled: boolean;
}) {
  const [savedImages, setSavedImages] = useState<Array<string | null>>(Array(MAX_PRODUCT_SIDE_IMAGES).fill(null));
  const [loading, setLoading] = useState(Boolean(productId));
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!productId) {
      setSavedImages(Array(MAX_PRODUCT_SIDE_IMAGES).fill(null));
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    void fetchAdminProductSideImages(productId)
      .then((images) => { if (active) setSavedImages(images); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Product side images could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId]);

  const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP side image.");
      return;
    }
    setSavingIndex(index);
    try {
      const image = await optimizeImageForUpload(file);
      if (productId) {
        const imageUrl = await saveProductSideImage(productId, index, image);
        setSavedImages((current) => current.map((item, itemIndex) => itemIndex === index ? imageUrl : item));
      } else {
        onPendingImagesChange((current) => current.map((item, itemIndex) => itemIndex === index ? image : item));
      }
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Product side image could not be saved.";
      setError(message);
      toast.error("Product side image was not saved.", { description: message });
    } finally {
      setSavingIndex(null);
    }
  };

  const removeImage = async (index: number) => {
    setError("");
    setSavingIndex(index);
    try {
      if (productId) {
        await deleteProductSideImage(productId, index);
        setSavedImages((current) => current.map((item, itemIndex) => itemIndex === index ? null : item));
      } else {
        onPendingImagesChange((current) => current.map((item, itemIndex) => itemIndex === index ? null : item));
      }
    } catch (removeError) {
      const message = removeError instanceof Error ? removeError.message : "Product side image could not be deleted.";
      setError(message);
      toast.error("Product side image was not deleted.", { description: message });
    } finally {
      setSavingIndex(null);
    }
  };

  const images = productId ? savedImages : pendingImages;
  return <section className="admin-product-side-images" aria-label="Product side images">
    <div><strong>Default product gallery</strong><small>Colors without their own photos use this gallery.</small></div>
    {loading ? <p>Loading saved side images...</p> : <div className="admin-product-side-images__grid">{Array.from({ length: MAX_PRODUCT_SIDE_IMAGES }, (_, index) => {
      const image = images[index] || null;
      return <div className="admin-product-side-images__slot" key={index}>
        {image ? <img src={image} alt={`Product side view ${index + 1}`} /> : <span>Image {index + 1}</span>}
        <label className="admin-secondary-button">{savingIndex === index ? "Saving..." : image ? "Change" : "Upload"}
          <input className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={disabled || savingIndex !== null} onChange={(event) => void uploadImage(event, index)} />
        </label>
        {image && <button className="admin-text-button" type="button" disabled={disabled || savingIndex !== null} onClick={() => void removeImage(index)}>Remove</button>}
      </div>;
    })}</div>}
    {error && <small className="admin-image-error" role="alert">{error}</small>}
  </section>;
}

type PendingProductColorImages = Record<string, Array<string | null>>;

function ProductColorImagesField({ productId, colors, pendingImages, onPendingImagesChange, disabled }: {
  productId?: string;
  colors: string[];
  pendingImages: PendingProductColorImages;
  onPendingImagesChange: React.Dispatch<React.SetStateAction<PendingProductColorImages>>;
  disabled: boolean;
}) {
  const colorOptions = Array.from(new Map(colors.map((color) => [color.trim().toLowerCase(), color.trim()])).entries())
    .map(([key, label]) => ({ key, label }));
  const colorKeySignature = JSON.stringify(colorOptions.map(({ key }) => key));
  const [selectedColorKey, setSelectedColorKey] = useState(colorOptions[0]?.key || "");
  const [savedImages, setSavedImages] = useState<PendingProductColorImages>({});
  const [loading, setLoading] = useState(Boolean(productId));
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!productId) {
      setSavedImages({});
      setLoading(false);
      setError("");
      return;
    }
    let active = true;
    const colorKeys = JSON.parse(colorKeySignature) as string[];
    setLoading(true);
    setError("");
    void Promise.all(colorKeys.map(async (colorKey) => [
      colorKey,
      await fetchAdminProductColorImages(productId, colorKey),
    ] as const))
      .then((entries) => {
        if (active) setSavedImages(Object.fromEntries(entries));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Product color images could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId, colorKeySignature]);

  const activeColorKey = colorOptions.some(({ key }) => key === selectedColorKey)
    ? selectedColorKey
    : colorOptions[0]?.key || "";
  const activeColor = colorOptions.find(({ key }) => key === activeColorKey)?.label || "";
  const images = productId
    ? savedImages[activeColorKey] || Array<string | null>(MAX_PRODUCT_COLOR_IMAGES).fill(null)
    : pendingImages[activeColorKey] || Array<string | null>(MAX_PRODUCT_COLOR_IMAGES).fill(null);

  const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setError("");
    if (!file || !activeColorKey) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP color image.");
      return;
    }
    const slotKey = `${activeColorKey}:${index}`;
    setSavingSlot(slotKey);
    try {
      const image = await optimizeImageForUpload(file);
      if (productId) {
        const imageUrl = await saveProductColorImage(productId, activeColorKey, index, image);
        setSavedImages((current) => ({
          ...current,
          [activeColorKey]: (current[activeColorKey] || Array<string | null>(MAX_PRODUCT_COLOR_IMAGES).fill(null))
            .map((item, itemIndex) => itemIndex === index ? imageUrl : item),
        }));
      } else {
        onPendingImagesChange((current) => ({
          ...current,
          [activeColorKey]: (current[activeColorKey] || Array<string | null>(MAX_PRODUCT_COLOR_IMAGES).fill(null))
            .map((item, itemIndex) => itemIndex === index ? image : item),
        }));
      }
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Product color image could not be saved.";
      setError(message);
      toast.error("Product color image was not saved.", { description: message });
    } finally {
      setSavingSlot(null);
    }
  };

  const removeImage = async (index: number) => {
    if (!activeColorKey) return;
    const slotKey = `${activeColorKey}:${index}`;
    setError("");
    setSavingSlot(slotKey);
    try {
      if (productId) {
        await deleteProductColorImage(productId, activeColorKey, index);
        setSavedImages((current) => ({
          ...current,
          [activeColorKey]: (current[activeColorKey] || Array<string | null>(MAX_PRODUCT_COLOR_IMAGES).fill(null))
            .map((item, itemIndex) => itemIndex === index ? null : item),
        }));
      } else {
        onPendingImagesChange((current) => ({
          ...current,
          [activeColorKey]: (current[activeColorKey] || Array<string | null>(MAX_PRODUCT_COLOR_IMAGES).fill(null))
            .map((item, itemIndex) => itemIndex === index ? null : item),
        }));
      }
    } catch (removeError) {
      const message = removeError instanceof Error ? removeError.message : "Product color image could not be deleted.";
      setError(message);
      toast.error("Product color image was not deleted.", { description: message });
    } finally {
      setSavingSlot(null);
    }
  };

  if (!colorOptions.length) return null;

  return <section className="admin-product-side-images" aria-label="Product photos by color">
    <div>
      <strong>Photos for each color</strong>
      <small>Upload up to five gallery photos for each color. Use the final slot for the image shown at checkout.</small>
    </div>
    <label>
      <span>Choose a color to add its photos</span>
      <select value={activeColorKey} onChange={(event) => setSelectedColorKey(event.currentTarget.value)} disabled={disabled || loading}>
        {colorOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {loading ? <p>Loading saved color photos...</p> : <div className="admin-product-side-images__grid">{Array.from({ length: MAX_PRODUCT_COLOR_IMAGES }, (_, index) => {
      const image = images[index] || null;
      const slotKey = `${activeColorKey}:${index}`;
      const isCheckoutImage = index === MAX_PRODUCT_COLOR_IMAGES - 1;
      return <div className="admin-product-side-images__slot" key={slotKey}>
        {image ? <img src={image} alt={isCheckoutImage ? `${activeColor} checkout image` : `${activeColor} product photo ${index + 1}`} /> : <span>{isCheckoutImage ? "Checkout image" : `Photo ${index + 1}`}</span>}
        <label className="admin-secondary-button">{savingSlot === slotKey ? "Saving..." : image ? isCheckoutImage ? "Change checkout image" : "Change" : isCheckoutImage ? "Upload checkout image" : "Upload"}
          <input className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={disabled || savingSlot !== null} onChange={(event) => void uploadImage(event, index)} />
        </label>
        {image && <button className="admin-text-button" type="button" disabled={disabled || savingSlot !== null} onClick={() => void removeImage(index)}>Remove</button>}
      </div>;
    })}</div>}
    {error && <small className="admin-image-error" role="alert">{error}</small>}
  </section>;
}
const productTypeOptions = [
  { value: "round-neck", label: "Round Neck" },
  { value: "oversized", label: "Oversized" },
  { value: "acid-oversized", label: "Acid Oversized" },
  { value: "hoodie", label: "Hoodie" },
];
function AddProductForm({ productForm, setProductForm, hierarchy, hierarchyLoading, hierarchyError, onRetryHierarchy, onSave, onCancel, imageError, onImageChange, savedNotice, productSaving, discountOffers = latestDiscountOffers, submitLabel = "Save Product", productId, pendingSideImages, onPendingSideImagesChange, pendingColorImages, onPendingColorImagesChange }: { productForm: ProductFormState; setProductForm: React.Dispatch<React.SetStateAction<ProductFormState>>; hierarchy: CategoryHierarchy; hierarchyLoading: boolean; hierarchyError: string; onRetryHierarchy?: () => void; onSave: (event: React.FormEvent<HTMLFormElement>) => void | Promise<void>; onCancel: () => void; imageError: string; onImageChange: (event: React.ChangeEvent<HTMLInputElement>) => void; savedNotice: string; productSaving: boolean; discountOffers?: AdminOffer[]; submitLabel?: string; productId?: string; pendingSideImages: Array<string | null>; onPendingSideImagesChange: React.Dispatch<React.SetStateAction<Array<string | null>>>; pendingColorImages: PendingProductColorImages; onPendingColorImagesChange: React.Dispatch<React.SetStateAction<PendingProductColorImages>> }) {
  const subcategories = hierarchy.subcategories[productForm.category] || [];
  const colors = Array.from(new Map(productForm.colors.split(",").map((color) => color.trim()).filter(Boolean).map((color) => [color.toLowerCase(), color])).values());
  const updateCategory = (category: string) => setProductForm((current) => ({ ...current, category, subcategory: "" }));
  return <form className="admin-form" onSubmit={onSave}>
    <label><span>Product name</span><input required value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} /></label>
    <label><span>Description</span><textarea value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} /></label>
    <label><span>Price</span><input required type="number" min="0" step="any" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} /></label>
    <label><span>Compare-at price</span><input type="number" min="0" step="any" value={productForm.compareAt} onChange={(event) => setProductForm({ ...productForm, compareAt: event.target.value })} /></label>
    <label><span>Discount</span><select value={productForm.discountOfferId} onChange={(event) => setProductForm({ ...productForm, discountOfferId: event.target.value })}><option value="">No Discount</option>{discountOffers.filter((offer) => offer.kind === "discount" && offer.isActive).map((offer) => <option key={offer.id} value={offer.id}>{offer.name} — {offer.discountType === "percentage" ? `${offer.value}% off` : `₹${offer.value.toLocaleString("en-IN")} off`}</option>)}</select></label>
    <label><span>Product type</span><select required={!productId} value={productForm.productType} onChange={(event) => setProductForm({ ...productForm, productType: event.target.value })}><option value="">Select product type</option>{productTypeOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
    <div className="admin-product-image-field"><span>Product image</span>{productForm.image ? <div className="admin-product-image-upload admin-product-image-upload--preview"><img src={productForm.image} alt="Product preview" /><div className="admin-product-image-actions"><label className="admin-secondary-button">Change Image<input className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={onImageChange} /></label><button className="admin-secondary-button" type="button" onClick={() => setProductForm({ ...productForm, image: "" })}>Remove Image</button></div></div> : <div className="admin-product-image-upload"><Image size={22} /><strong>Upload Product Image</strong><label className="admin-primary-button">Choose Image<input className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={onImageChange} /></label><small>JPG, PNG, WEBP supported</small></div>}<label><span>Image URL or data URL</span><input type="text" inputMode="url" value={productForm.image.startsWith("data:") ? "" : productForm.image} onChange={(event) => setProductForm({ ...productForm, image: event.target.value })} placeholder="https://example.com/product.jpg or /products/image.jpg" /></label>{imageError && <small className="admin-image-error">{imageError}</small>}</div>
    <label><span>Colors (optional; comma-separated, e.g. Black, White)</span><input value={productForm.colors} onChange={(event) => setProductForm({ ...productForm, colors: event.target.value })} /></label>
    <ProductSideImagesField
      productId={productId}
      pendingImages={pendingSideImages}
      onPendingImagesChange={onPendingSideImagesChange}
      disabled={productSaving}
    />
    <ProductColorImagesField
      productId={productId}
      colors={colors}
      pendingImages={pendingColorImages}
      onPendingImagesChange={onPendingColorImagesChange}
      disabled={productSaving}
    />
    <label><span>Stock</span><input type="number" min="0" step="1" value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} /></label>
    <label><span>Sizes</span><input required value={productForm.sizes} onChange={(event) => setProductForm({ ...productForm, sizes: event.target.value })} /></label>
    <label className="admin-toggle-label"><span>New Arrival</span><input type="checkbox" checked={productForm.newArrival} onChange={(event) => setProductForm((current) => ({ ...current, newArrival: event.target.checked }))} /><strong>{productForm.newArrival ? "Enabled" : "Disabled"}</strong></label>
    <label className="admin-toggle-label"><span>Best Selling</span><input type="checkbox" checked={productForm.bestSelling} onChange={(event) => setProductForm((current) => ({ ...current, bestSelling: event.target.checked }))} /><strong>{productForm.bestSelling ? "Enabled" : "Disabled"}</strong></label>
    <label><span>Main Category</span><select disabled={hierarchyLoading || Boolean(hierarchyError) || hierarchy.main.length === 0} value={productForm.category} onChange={(event) => updateCategory(event.target.value)}><option value="">Select category (optional)</option>{hierarchy.main.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></label>
    <label><span>Subcategory / Industry</span><select disabled={hierarchyLoading || Boolean(hierarchyError) || !subcategories.length} value={productForm.subcategory} onChange={(event) => setProductForm({ ...productForm, subcategory: event.target.value })}><option value="">Select subcategory (optional)</option>{subcategories.map((subcategory) => <option key={subcategory.value} value={subcategory.value}>{subcategory.label}</option>)}</select></label>
    <label><span>Status</span><select value={productForm.status} onChange={(event) => setProductForm({ ...productForm, status: event.target.value })}><option>Active</option><option>Draft</option></select></label>
    {hierarchyError && <p className="admin-image-error" role="alert">{hierarchyError} {onRetryHierarchy && <button className="admin-text-button" type="button" onClick={onRetryHierarchy}>Retry</button>}</p>}
    <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={productSaving || hierarchyLoading || Boolean(hierarchyError) || hierarchy.main.length === 0}>{productSaving ? "Saving..." : submitLabel}</button><button className="admin-secondary-button" type="button" onClick={onCancel}>Cancel</button></div>{savedNotice && <p className={savedNotice.includes("saved") ? "admin-form-success" : "admin-image-error"} role="status">{savedNotice}</p>}
  </form>;
}

function SiteLogoManagement({ canEdit }: { canEdit: boolean }) {
  const logo = useSiteLogo();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const uploadLogo = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setError("");
    setNotice("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP logo.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError("Logo must be smaller than 6 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setError("The selected logo could not be read.");
    reader.onload = async () => {
      if (typeof reader.result !== "string") {
        setError("The selected logo could not be read.");
        return;
      }
      setSaving(true);
      try {
        await saveSiteLogo(reader.result);
        setNotice("Logo updated across the storefront.");
        toast.success("Store logo updated.");
      } catch (uploadError) {
        const message = uploadError instanceof Error ? uploadError.message : "Unable to update the store logo.";
        setError(message);
        toast.error("Store logo was not updated.", { description: message });
      } finally {
        setSaving(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return <AdminPanel title="Logo Update">
    <div className="admin-logo-management">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "min(100%, 360px)", height: 150, padding: 20, border: "1px solid #dbe3e5", borderRadius: 7, background: "#f8faf9" }}>
        <img src={logo} alt="Current store logo" style={{ display: "block", maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
      </div>
      <p className="admin-data-caption">This logo is used on the home page, product pages, checkout, login, and footer.</p>
      {canEdit ? <label className="admin-primary-button">{saving ? "Uploading..." : "Upload Logo"}<input className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={saving} onChange={uploadLogo} /></label> : <p className="admin-data-caption">You have view-only access to this setting.</p>}
      {error && <p className="admin-image-error" role="alert">{error}</p>}
      {notice && <p className="admin-form-success" role="status">{notice}</p>}
    </div>
  </AdminPanel>;
}

function HomeFeatureImageManagement({ type, canEdit }: { type: FeatureImageType; canEdit: boolean }) {
  const [images, setImages] = useState<Record<FeatureImageType, string | null>>({ customize: null, corporate: null });
  const [drafts, setDrafts] = useState<Record<FeatureImageType, string | null>>({ customize: null, corporate: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<FeatureImageType | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void loadFeatureImages().then((loaded) => {
      if (active) setImages(loaded);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load homepage images");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const selectImage = async (type: FeatureImageType, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setError("");
    setNotice("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError("Image must be smaller than 6 MB.");
      return;
    }
    setOptimizing(true);
    try {
      const optimized = await optimizeImageForUpload(file);
      setDrafts((current) => ({ ...current, [type]: optimized }));
    } catch (imageError) {
      setError(imageError instanceof Error ? imageError.message : "Unable to optimize the selected image.");
    } finally {
      setOptimizing(false);
    }
  };

  const save = async () => {
    const image = drafts[type];
    if (!image) return;
    setSaving(type);
    setError("");
    setNotice("");
    try {
      const saved = await saveFeatureImage(type, image);
      setImages((current) => ({ ...current, [type]: saved.image }));
      setDrafts((current) => ({ ...current, [type]: null }));
      setNotice(`${type === "customize" ? "Customize" : "Corporate"} image saved.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save homepage image");
    } finally {
      setSaving(null);
    }
  };

  const label = type === "customize" ? "Customize" : "Corporate";
  return <AdminPanel title={`${label} Image`}>
    <p className="admin-feature-image-help">Upload the image shown in the {label} section on the homepage. Images are resized and compressed for faster loading.</p>
    {loading ? <p>Loading homepage images...</p> : <div className="admin-feature-image-grid">
      <div className="admin-feature-image-card">
        <strong>{label} image</strong>
        {drafts[type] || images[type] ? <img src={drafts[type] || images[type] || ""} alt={`${label} homepage preview`} /> : <div className="admin-feature-image-empty">No image uploaded</div>}
        <label className="admin-secondary-button">{optimizing ? "Optimizing..." : "Choose File"}<input className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={!canEdit || saving !== null || optimizing} onChange={(event) => selectImage(type, event)} /></label>
        <button className="admin-primary-button" type="button" disabled={!canEdit || !drafts[type] || saving !== null || optimizing} onClick={() => void save()}>{saving === type ? "Uploading..." : "Upload Image"}</button>
      </div>
    </div>}
    {error && <p className="admin-image-error" role="alert">{error}</p>}
    {notice && <p className="admin-form-success" role="status">{notice}</p>}
  </AdminPanel>;
}

function readImage(event: React.ChangeEvent<HTMLInputElement>, onChange: (image: string) => void) { const file = event.target.files?.[0]; if (!file) return; if (!file.type.startsWith("image/")) { event.target.value = ""; return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === "string") onChange(reader.result); }; reader.readAsDataURL(file); event.target.value = ""; }

function readSubcategoryImage(event: React.ChangeEvent<HTMLInputElement>, onChange: (image: string) => void, onError: (message: string) => void, onReadingChange: (reading: boolean) => void) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    onError("Choose a JPG, PNG, or WEBP image.");
    return;
  }

  onError("");
  onReadingChange(true);
  const reader = new FileReader();
  const finish = () => onReadingChange(false);
  reader.onerror = () => {
    onError("Could not read the selected subcategory image.");
    finish();
  };
  reader.onload = () => {
    if (typeof reader.result !== "string") {
      onError("Could not read the selected subcategory image.");
      finish();
      return;
    }
    const image = new window.Image();
    image.onerror = () => {
      onError("The selected subcategory image could not be opened.");
      finish();
    };
    image.onload = () => {
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        onError("Could not prepare the selected subcategory image.");
        finish();
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const compressedImage = canvas.toDataURL("image/webp", 0.82);
      if (compressedImage.length > 1_500_000) {
        onError("The subcategory image is too large after compression.");
        finish();
        return;
      }
      onChange(compressedImage);
      finish();
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function readProductTypeImage(event: React.ChangeEvent<HTMLInputElement>, onChange: (image: string) => void, onError: (message: string) => void) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    onError("Choose a JPG, PNG, or WEBP icon.");
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => onError("Could not read the selected product type image.");
  reader.onload = () => {
    if (typeof reader.result !== "string") {
      onError("Could not read the selected product type image.");
      return;
    }
    const image = new window.Image();
    image.onerror = () => onError("The selected image could not be opened.");
    image.onload = () => {
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        onError("Could not prepare the selected product type image.");
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const compressedImage = canvas.toDataURL("image/webp", 0.82);
      if (compressedImage.length > 1_500_000) {
        onError("Product type icons must be smaller than 1 MB after compression.");
        return;
      }
      onError("");
      onChange(compressedImage);
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function CategoryImage({ image, onChange, onRemove, inputRef, showControls = true }: { image?: string; onChange: (event: React.ChangeEvent<HTMLInputElement>) => void; onRemove: () => void; inputRef?: React.RefObject<HTMLInputElement | null>; showControls?: boolean }) {
  const retryWithAvailablePublicImage = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    const source = img.getAttribute("src") || "";
    const match = source.match(/^(\/products\/.*)\.(png|jpe?g|webp|gif)$/i);
    if (!match) return;

    const extensions = ["png", "jpg", "jpeg", "webp", "gif"];
    const attempted = new Set((img.dataset.attemptedSources || "").split(",").filter(Boolean));
    attempted.add(source);
    img.dataset.attemptedSources = Array.from(attempted).join(",");
    const fallback = extensions
      .map((extension) => `${match[1]}.${extension}`)
      .find((candidate) => !attempted.has(candidate) && candidate !== source);
    if (fallback) img.src = fallback;
  };
  return <div className={`admin-category-image-field ${showControls ? "admin-category-image-field--controls" : ""}`}>{image ? <img className="admin-category-thumb" src={image} alt="" onError={retryWithAvailablePublicImage} /> : <span className="admin-category-thumb admin-category-thumb--empty">No image</span>}{showControls && <><label className="admin-small-button">{image ? "Change" : "Upload"}<input ref={inputRef} className="admin-product-image-input" type="file" accept="image/*" onChange={onChange} /></label>{image && <button type="button" className="admin-small-button" onClick={onRemove}>Remove</button>}</>}</div>;
}

function CategoryVisibilityButton({ isVisible, label, saving, onClick }: { isVisible: boolean; label: string; saving: boolean; onClick: () => void }) {
  return <button type="button" className="admin-small-button" disabled={saving} aria-label={`${isVisible ? "Hide" : "Show"} ${label}`} aria-pressed={isVisible} onClick={onClick}>{saving ? "Saving..." : isVisible ? "Visible" : "Hidden"}</button>;
}

function CategoryManagement({ productCategories, onSaveProductCategories, productCategoriesLoading, productCategoriesError, productCategoriesActionError, onRetryProductCategories, productCategoriesSaving, hierarchy, setHierarchy, hierarchyLoading, hierarchyError, onRetryHierarchy, newCategory, setNewCategory, addCategory }: { productCategories: ProductTypeCategory[]; onSaveProductCategories: (categories: ProductTypeCategory[]) => Promise<void>; productCategoriesLoading: boolean; productCategoriesError: string; productCategoriesActionError: string; onRetryProductCategories: () => void; productCategoriesSaving: boolean; hierarchy: CategoryHierarchy; setHierarchy: React.Dispatch<React.SetStateAction<CategoryHierarchy>>; hierarchyLoading: boolean; hierarchyError: string; onRetryHierarchy: () => void; newCategory: string; setNewCategory: React.Dispatch<React.SetStateAction<string>>; addCategory: (image?: string) => Promise<boolean> }) {
  const [parentCategory, setParentCategory] = useState(hierarchy.main[0]?.value || "");
  const [newMainCategory, setNewMainCategory] = useState("");
  const [newMainImage, setNewMainImage] = useState("");
  const newMainImageInputRef = useRef<HTMLInputElement>(null);
  const [newSubcategory, setNewSubcategory] = useState("");
  const addingSubcategoryRef = useRef(false);
  const [newSubcategoryImage, setNewSubcategoryImage] = useState("");
  const newSubcategoryImageInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!hierarchy.main.some((category) => category.value === parentCategory)) setParentCategory(hierarchy.main[0]?.value || "");
  }, [hierarchy.main, parentCategory]);
  const [editingMain, setEditingMain] = useState<string | null>(null);
  const [editingMainName, setEditingMainName] = useState("");
  const [editingMainImage, setEditingMainImage] = useState("");
  const [editingSubcategory, setEditingSubcategory] = useState<{ parent: string; value: string } | null>(null);
  const [editingSubcategoryName, setEditingSubcategoryName] = useState("");
  const [editingSubcategoryParent, setEditingSubcategoryParent] = useState("");
  const [editingSubcategoryImage, setEditingSubcategoryImage] = useState("");
  const [editingSubcategoryImageReading, setEditingSubcategoryImageReading] = useState(false);
  const [savingSubcategoryEdit, setSavingSubcategoryEdit] = useState(false);
  const [editingProductType, setEditingProductType] = useState<string | null>(null);
  const [editingProductTypeImage, setEditingProductTypeImage] = useState("");
  const [newProductTypeImage, setNewProductTypeImage] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [savingVisibility, setSavingVisibility] = useState<string | null>(null);
  const visibilityRequestRef = useRef(false);
  const refreshHierarchy = async () => {
    const next = await loadCategoryHierarchy();
    setHierarchy(next);
    window.dispatchEvent(new Event("tribull-category-hierarchy-updated"));
    return next;
  };
  const saveHierarchy = async (next: CategoryHierarchy) => { try { if (!await saveCategoryHierarchy(next)) throw new Error("Category save failed"); return await refreshHierarchy(); } catch (error) { setCategoryError(error instanceof Error ? error.message : "Could not save category changes. Please try again."); return undefined; } };
  const addMainCategory = async () => { setCategoryError(""); const label = newMainCategory.trim(); if (!label) { setCategoryError("Category name is required."); return; } if (hierarchy.main.some((item) => item.label.toLowerCase() === label.toLowerCase())) return; const value = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); if (!value || hierarchy.main.some((item) => item.value === value)) return; try { await createCategory({ value, label, image: newMainImage }); await refreshHierarchy(); setNewMainCategory(""); setNewMainImage(""); if (newMainImageInputRef.current) newMainImageInputRef.current.value = ""; setParentCategory(value); } catch (error) { setCategoryError(error instanceof Error ? error.message : "Could not add category. Please try again."); } };
  const deleteMainCategory = async (value: string) => { setCategoryError(""); try { await deleteCategory(value); const next = await refreshHierarchy(); if (parentCategory === value) setParentCategory(next.main[0]?.value || ""); } catch (error) { setCategoryError(error instanceof Error ? error.message : "Could not delete category. Please try again."); } };
  const saveMainEdit = async () => { setCategoryError(""); if (!editingMain) return; const label = editingMainName.trim(); if (!label || hierarchy.main.some((item) => item.value !== editingMain && item.label.toLowerCase() === label.toLowerCase())) return; try { await updateCategory(editingMain, { label, image: editingMainImage }); await refreshHierarchy(); setEditingMain(null); } catch (error) { setCategoryError(error instanceof Error ? error.message : "Could not update category. Please try again."); } };
  const toggleMainVisibility = async (category: CategoryHierarchy["main"][number]) => {
    if (visibilityRequestRef.current) return;
    visibilityRequestRef.current = true;
    setSavingVisibility(`main:${category.value}`);
    setCategoryError("");
    try {
      const isVisible = category.isVisible === false;
      await updateCategoryVisibility(category.value, isVisible);
      const next = {
        ...hierarchy,
        main: hierarchy.main.map((item) => item.value === category.value ? { ...item, isVisible } : item),
      };
      setHierarchy(next);
      publishCategoryHierarchy(next);
      toast.success(`${category.label} visibility updated.`);
    } catch (error) {
      toast.error("Could not update category visibility. Please try again.", {
        description: error instanceof Error ? error.message : "Unknown category update error",
      });
    } finally {
      visibilityRequestRef.current = false;
      setSavingVisibility(null);
    }
  };
  const toggleSubcategoryVisibility = async (parent: string, subcategory: CategoryHierarchy["main"][number]) => {
    if (visibilityRequestRef.current) return;
    visibilityRequestRef.current = true;
    setSavingVisibility(`subcategory:${parent}:${subcategory.value}`);
    setCategoryError("");
    try {
      const isVisible = subcategory.isVisible === false;
      await updateSubcategoryVisibility(parent, subcategory.value, isVisible);
      const next = {
        ...hierarchy,
        subcategories: {
          ...hierarchy.subcategories,
          [parent]: (hierarchy.subcategories[parent] || []).map((item) => item.value === subcategory.value ? { ...item, isVisible } : item),
        },
      };
      setHierarchy(next);
      publishCategoryHierarchy(next);
      toast.success(`${subcategory.label} visibility updated.`);
    } catch (error) {
      toast.error("Could not update subcategory visibility. Please try again.", {
        description: error instanceof Error ? error.message : "Unknown subcategory update error",
      });
    } finally {
      visibilityRequestRef.current = false;
      setSavingVisibility(null);
    }
  };
  const addSubcategory = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (addingSubcategoryRef.current) return;
    setCategoryError("");
    const label = newSubcategory.trim();
    if (!parentCategory) { setCategoryError("Select a parent category."); return; }
    if (!label) { setCategoryError("Subcategory name is required."); return; }
    const value = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const current = hierarchy.subcategories[parentCategory] || [];
    if (!value) { setCategoryError("Subcategory name is required."); return; }
    if (current.some((item) => item.value.toLowerCase() === value || item.label.toLowerCase() === label.toLowerCase())) {
      setCategoryError("Subcategory already exists for this category.");
      return;
    }

    addingSubcategoryRef.current = true;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await createSubcategory(parentCategory, { value, label, image: newSubcategoryImage });
      await refreshHierarchy();
      setNewSubcategory("");
      setNewSubcategoryImage("");
      if (newSubcategoryImageInputRef.current) newSubcategoryImageInputRef.current.value = "";
    } catch (error) {
      setCategoryError(error instanceof Error
        ? (/duplicate/i.test(error.message) ? "Subcategory already exists for this category." : error.message)
        : "Could not add subcategory. Please try again.");
    } finally {
      addingSubcategoryRef.current = false;
      button.disabled = false;
    }
  };
  const deleteSubcategory = async (parent: string, value: string) => {
    setCategoryError("");
    const subcategory = (hierarchy.subcategories[parent] || []).find((item) => item.value === value);
    if (!subcategory || !window.confirm(`Delete ${subcategory.label}? Existing products will not be deleted.`)) return;
    try { await deleteSubcategoryApi(parent, value); await refreshHierarchy(); } catch (error) { setCategoryError(error instanceof Error ? error.message : "Could not delete subcategory. Please try again."); }
  };
  const saveSubcategoryEdit = async () => {
    setCategoryError("");
    if (!editingSubcategory || editingSubcategoryImageReading || savingSubcategoryEdit) return;
    const label = editingSubcategoryName.trim();
    if (!label) { setCategoryError("Subcategory name is required."); return; }
    const targetItems = hierarchy.subcategories[editingSubcategoryParent] || [];
    if (targetItems.some((item) => item.value !== editingSubcategory.value && item.label.toLowerCase() === label.toLowerCase())) {
      setCategoryError("Subcategory already exists for this category.");
      return;
    }
    setSavingSubcategoryEdit(true);
    try {
      if (editingSubcategoryParent === editingSubcategory.parent) {
        await updateSubcategory(editingSubcategory.parent, editingSubcategory.value, { label, image: editingSubcategoryImage });
        await refreshHierarchy();
      } else {
        const withoutCurrent = (hierarchy.subcategories[editingSubcategory.parent] || []).filter((item) => item.value !== editingSubcategory.value);
        const current = hierarchy.subcategories[editingSubcategory.parent]?.find((item) => item.value === editingSubcategory.value);
        if (!await saveHierarchy({ ...hierarchy, subcategories: { ...hierarchy.subcategories, [editingSubcategory.parent]: withoutCurrent, [editingSubcategoryParent]: [...targetItems.filter((item) => item.value !== editingSubcategory.value), { ...(current || { value: editingSubcategory.value }), label, image: editingSubcategoryImage }] } })) return;
      }
      setEditingSubcategory(null);
      setEditingSubcategoryName("");
      setEditingSubcategoryImage("");
      toast.success("Subcategory updated.");
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : "Could not update subcategory. Please try again.");
    } finally {
      setSavingSubcategoryEdit(false);
    }
  };
  const saveProductTypeCategories = async (next: ProductTypeCategory[]) => {
    setCategoryError("");
    try {
      await onSaveProductCategories(next);
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : "Could not save product type categories.");
    }
  };
  const saveProductTypeImage = (id: string, image: string) => {
    void saveProductTypeCategories(productCategories.map((item) => item.id === id ? { ...item, image } : item));
  };
  const toggleProductTypeVisibility = async (category: ProductTypeCategory) => {
    if (productCategoriesSaving || visibilityRequestRef.current) return;
    visibilityRequestRef.current = true;
    setSavingVisibility(`product-type:${category.id}`);
    try {
      await onSaveProductCategories(productCategories.map((item) =>
        item.id === category.id ? { ...item, isVisible: !item.isVisible } : item,
      ));
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : "Could not update product type visibility.");
    } finally {
      visibilityRequestRef.current = false;
      setSavingVisibility(null);
    }
  };
  const deleteProductType = async (category: ProductTypeCategory) => {
    if (productCategoriesSaving || !window.confirm(`Delete ${category.label}? Existing products will not be deleted.`)) return;
    await saveProductTypeCategories(productCategories.filter((item) => item.id !== category.id));
  };
  const mainCategoryForm = <div className="admin-inline-form admin-main-category-form"><input value={newMainCategory} placeholder="New category name" onChange={(event) => setNewMainCategory(event.target.value)} /><CategoryImage image={newMainImage} inputRef={newMainImageInputRef} onChange={(event) => readImage(event, setNewMainImage)} onRemove={() => { setNewMainImage(""); if (newMainImageInputRef.current) newMainImageInputRef.current.value = ""; }} /><button className="admin-primary-button" type="button" onClick={addMainCategory}><Plus size={15} />Add category</button></div>;
  return <>
    {categoryError && <p className="admin-image-error">{categoryError}</p>}
    {mainCategoryForm}
    <section className="admin-category-management">
      <SectionHeading title="Main Categories" />
      <div className="admin-category-list">
        {hierarchyLoading ? <span className="admin-empty-state">Loading categories...</span> : hierarchyError ? <span className="admin-empty-state">Unable to load categories. Please try again. <button className="admin-text-button" type="button" onClick={onRetryHierarchy}>Retry</button></span> : hierarchy.main.length === 0 ? <span className="admin-empty-state">No categories found.</span> : hierarchy.main.map((category) => (
          <div className="admin-management-row" key={category.value}>
            <CategoryImage
              image={editingMain === category.value ? editingMainImage : category.image}
              onChange={(event) => readImage(event, editingMain === category.value ? setEditingMainImage : (image) => saveHierarchy({ ...hierarchy, main: hierarchy.main.map((item) => item.value === category.value ? { ...item, image } : item) }))}
              onRemove={() => editingMain === category.value ? setEditingMainImage("") : saveHierarchy({ ...hierarchy, main: hierarchy.main.map((item) => item.value === category.value ? { ...item, image: "" } : item) })}
            />
            {editingMain === category.value ? <input className="admin-subcategory-edit-input" value={editingMainName} onChange={(event) => setEditingMainName(event.target.value)} /> : <strong>{category.label}</strong>}
            {editingMain === category.value ? <>
              <button type="button" className="admin-small-button" onClick={saveMainEdit}>Save</button>
              <button type="button" className="admin-small-button" onClick={() => setEditingMain(null)}>Cancel</button>
            </> : <>
              <CategoryVisibilityButton
                isVisible={category.isVisible !== false}
                label={category.label}
                saving={savingVisibility === `main:${category.value}`}
                onClick={() => void toggleMainVisibility(category)}
              />
              <button type="button" className="admin-small-button" onClick={() => { setEditingMain(category.value); setEditingMainName(category.label); setEditingMainImage(category.image || ""); }}>Edit</button>
              <button type="button" className="admin-small-button" onClick={() => deleteMainCategory(category.value)}>Delete</button>
            </>}
          </div>
        ))}
      </div>
    </section>
    <section className="admin-category-management">
      <SectionHeading title="Subcategories / Industries" />
      <div className="admin-inline-form admin-category-form">
        <select value={parentCategory} onChange={(event) => setParentCategory(event.target.value)}>{hierarchy.main.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select>
        <input value={newSubcategory} placeholder="New subcategory name" onChange={(event) => setNewSubcategory(event.target.value)} />
        <CategoryImage image={newSubcategoryImage} inputRef={newSubcategoryImageInputRef} onChange={(event) => readImage(event, setNewSubcategoryImage)} onRemove={() => { setNewSubcategoryImage(""); if (newSubcategoryImageInputRef.current) newSubcategoryImageInputRef.current.value = ""; }} />
        <button className="admin-primary-button" type="button" onClick={addSubcategory}><Plus size={15} />Add subcategory</button>
      </div>
      <div className="admin-subcategory-list">
        {hierarchyLoading ? <span className="admin-empty-state">Loading categories...</span> : hierarchyError ? <span className="admin-empty-state">Unable to load categories. Please try again. <button className="admin-text-button" type="button" onClick={onRetryHierarchy}>Retry</button></span> : hierarchy.main.length === 0 ? <span className="admin-empty-state">No categories found.</span> : (hierarchy.subcategories[parentCategory] || []).length === 0 ? <span className="admin-empty-state">No subcategories found.</span> : (hierarchy.subcategories[parentCategory] || []).map((subcategory) => {
          const parent = hierarchy.main.find((category) => category.value === parentCategory);
          const isEditing = editingSubcategory?.parent === parentCategory && editingSubcategory.value === subcategory.value;
          return <div className={`admin-subcategory-row ${isEditing ? "admin-subcategory-row--editing" : ""}`} key={`${parentCategory}-${subcategory.value}`}>
            {isEditing ? <>
              <CategoryImage image={editingSubcategoryImage} onChange={(event) => readSubcategoryImage(event, setEditingSubcategoryImage, setCategoryError, setEditingSubcategoryImageReading)} onRemove={() => setEditingSubcategoryImage("")} showControls={false} />
              <select className="admin-category-edit-select" value={editingSubcategoryParent} onChange={(event) => setEditingSubcategoryParent(event.target.value)}>{hierarchy.main.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select>
              <input className="admin-subcategory-edit-input" value={editingSubcategoryName} onChange={(event) => setEditingSubcategoryName(event.target.value)} />
              <label className="admin-small-button admin-subcategory-upload-button">{editingSubcategoryImageReading ? "Preparing..." : "Upload"}<input className="admin-product-image-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={editingSubcategoryImageReading || savingSubcategoryEdit} onChange={(event) => readSubcategoryImage(event, setEditingSubcategoryImage, setCategoryError, setEditingSubcategoryImageReading)} /></label>
              <button type="button" className="admin-small-button" disabled={editingSubcategoryImageReading || savingSubcategoryEdit} onClick={() => void saveSubcategoryEdit()}>{savingSubcategoryEdit ? "Saving..." : "Save"}</button>
              <button type="button" className="admin-small-button" disabled={editingSubcategoryImageReading || savingSubcategoryEdit} onClick={() => { setEditingSubcategory(null); setCategoryError(""); }}>Cancel</button>
            </> : <>
              <strong>{parent?.label}</strong>
              <CategoryImage
                image={subcategory.image}
                onChange={(event) => readImage(event, (image) => saveHierarchy({ ...hierarchy, subcategories: { ...hierarchy.subcategories, [parentCategory]: (hierarchy.subcategories[parentCategory] || []).map((item) => item.value === subcategory.value ? { ...item, image } : item) } }))}
                onRemove={() => saveHierarchy({ ...hierarchy, subcategories: { ...hierarchy.subcategories, [parentCategory]: (hierarchy.subcategories[parentCategory] || []).map((item) => item.value === subcategory.value ? { ...item, image: "" } : item) } })}
              />
              <span>{subcategory.label}</span>
              <CategoryVisibilityButton
                isVisible={subcategory.isVisible !== false}
                label={subcategory.label}
                saving={savingVisibility === `subcategory:${parentCategory}:${subcategory.value}`}
                onClick={() => void toggleSubcategoryVisibility(parentCategory, subcategory)}
              />
              <button type="button" className="admin-small-button" onClick={() => { setEditingSubcategory({ parent: parentCategory, value: subcategory.value }); setEditingSubcategoryParent(parentCategory); setEditingSubcategoryName(subcategory.label); setEditingSubcategoryImage(subcategory.image || ""); }}>Edit</button>
              <button type="button" className="admin-small-button" onClick={() => deleteSubcategory(parentCategory, subcategory.value)}>Delete</button>
            </>}
          </div>;
        })}
      </div>
    </section>
    <section className="admin-category-management">
      <SectionHeading title="Product Type Categories" />
      <div className="admin-inline-form">
        <input value={newCategory} placeholder="Product type (Round Neck, Oversized, Acid Oversized, Hoodie)" onChange={(event) => setNewCategory(event.target.value)} />
        <CategoryImage image={newProductTypeImage} onChange={(event) => readProductTypeImage(event, setNewProductTypeImage, setCategoryError)} onRemove={() => setNewProductTypeImage("")} />
        <button className="admin-primary-button" type="button" disabled={productCategoriesLoading || Boolean(productCategoriesError) || productCategoriesSaving} onClick={() => { void addCategory(newProductTypeImage).then((saved) => { if (saved) { setNewProductTypeImage(""); setNewCategory(""); } }); }}><Plus size={15} />Add category</button>
      </div>
      {productCategoriesError && <p className="admin-image-error" role="alert">{productCategoriesError} <button className="admin-text-button" type="button" onClick={onRetryProductCategories}>Retry</button></p>}
      {productCategoriesActionError && <p className="admin-image-error" role="alert">{productCategoriesActionError}</p>}
      {productCategoriesLoading ? <p>Loading product type categories...</p> : productCategoriesError ? null : (
        <div className="admin-chip-list">
          {productCategories.map((category) => {
            const isEditing = editingProductType === category.id;
            return <div className={`admin-management-row admin-product-type-row ${isEditing ? "admin-product-type-row--editing" : ""}`} key={category.id}>
              {isEditing ? <>
                <CategoryImage image={editingProductTypeImage} onChange={(event) => readProductTypeImage(event, setEditingProductTypeImage, setCategoryError)} onRemove={() => setEditingProductTypeImage("")} showControls={false} />
                <input className="admin-subcategory-edit-input" value={category.label} readOnly />
                <label className="admin-small-button admin-product-type-upload-button">Upload<input className="admin-product-image-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => readProductTypeImage(event, setEditingProductTypeImage, setCategoryError)} /></label>
                <button type="button" className="admin-small-button" disabled={productCategoriesSaving} onClick={() => { saveProductTypeImage(category.id, editingProductTypeImage); setEditingProductType(null); }}>Save</button>
                <button type="button" className="admin-small-button" onClick={() => setEditingProductType(null)}>Cancel</button>
              </> : <>
                <CategoryImage image={category.image} onChange={(event) => readProductTypeImage(event, (image) => saveProductTypeImage(category.id, image), setCategoryError)} onRemove={() => saveProductTypeImage(category.id, "")} />
                <strong>{category.label}</strong>
                <div className="admin-product-type-actions">
                  <CategoryVisibilityButton isVisible={category.isVisible} label={category.label} saving={savingVisibility === `product-type:${category.id}`} onClick={() => void toggleProductTypeVisibility(category)} />
                  <button type="button" className="admin-small-button" disabled={productCategoriesSaving} onClick={() => { setEditingProductType(category.id); setEditingProductTypeImage(category.image || ""); }}>Edit</button>
                  <button type="button" className="admin-small-button" disabled={productCategoriesSaving} onClick={() => void deleteProductType(category)}>Delete</button>
                </div>
              </>}
            </div>;
          })}
          {productCategories.length === 0 && <p>No product type categories. Add one of the four supported product types.</p>}
        </div>
      )}
    </section>
  </>;
}

function BannerManagement({ categories, categoriesLoading }: { categories: CategoryHierarchy["main"]; categoriesLoading: boolean }) {
  const [banners, setBanners] = useState<CategoryBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [image, setImage] = useState("");
  const [editing, setEditing] = useState<CategoryBanner | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [link, setLink] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setLoading(true);
    setLoadError("");
    try {
      setBanners(await loadBanners());
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Unable to load banners.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    if (categoryId !== "home" && !categories.some((category) => category.value === categoryId)) {
      setCategoryId(categories[0]?.value || "");
    }
  }, [categories, categoryId]);

  const resetForm = () => {
    setEditing(null);
    setImage("");
    setTitle(""); setSubtitle(""); setLink("");
    setCategoryId(categories[0]?.value || "");
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const changeImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP banner image.");
      event.target.value = "";
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError("Banner image must be smaller than 6 MB.");
      event.target.value = "";
      return;
    }
    setReadingImage(true);
    try {
      setImage(await optimizeImageForUpload(file));
      setError("");
    } catch (imageError) {
      setError(imageError instanceof Error ? imageError.message : "Unable to optimize the selected banner image.");
    } finally {
      setReadingImage(false);
    }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current || readingImage) return;
    if (!categoryId) {
      setError(categoriesLoading ? "Categories are still loading." : "Select a main category.");
      return;
    }
    if (!image) {
      setError("Select a banner image.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const fields = { title, subtitle, link };
      if (editing) await updateBanner(editing.id, categoryId, image, fields);
      else await saveBanner(categoryId, image, fields);
      await refresh();
      resetForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save banner.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const edit = (banner: CategoryBanner) => {
    setEditing(banner);
    setCategoryId(banner.categoryId);
    setImage(banner.image);
    setTitle(banner.title || ""); setSubtitle(banner.subtitle || ""); setLink(banner.link || "");
    setError("");
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const remove = async (banner: CategoryBanner) => {
    if (!window.confirm(`Delete the ${banner.categoryName} banner?`)) return;
    setError("");
    try {
      await deleteBanner(banner.id);
      await refresh();
      if (editing?.id === banner.id) resetForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete banner.");
    }
  };

  return <section className="admin-panel admin-banner-management">
    <SectionHeading title="Category Banners" />
    <form className="admin-banner-form" onSubmit={submit}>
      <label><span>Banner placement</span><select required disabled={saving} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="">Select placement</option><option value="home">Home Page Banner</option>{categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></label>
      <label><span>Banner title (optional)</span><input maxLength={120} value={title} disabled={saving} onChange={(event) => setTitle(event.target.value)} /></label>
      <label><span>Banner subtitle (optional)</span><input maxLength={240} value={subtitle} disabled={saving} onChange={(event) => setSubtitle(event.target.value)} /></label>
      <label><span>Banner link (optional)</span><input maxLength={500} placeholder="/products or https://..." value={link} disabled={saving} onChange={(event) => setLink(event.target.value)} /></label>
      <div className="admin-banner-image-control">
        <span>Banner Image · resized and compressed for faster loading</span>
        <div className="admin-banner-image-preview">{image ? <img src={image} alt="Banner preview" /> : <span>No banner selected</span>}</div>
        <label className="admin-primary-button">{readingImage ? "Optimizing Image..." : image ? "Change Image" : "Upload Image"}<input ref={imageInputRef} className="admin-product-image-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={saving || readingImage} onChange={changeImage} /></label>
      </div>
      <div className="admin-banner-form-actions">
        <button className="admin-primary-button" type="submit" disabled={saving || readingImage || categoriesLoading || !categories.length}>{saving ? "Saving..." : "Save Banner"}</button>
        {editing && <button className="admin-secondary-button" type="button" disabled={saving || readingImage} onClick={resetForm}>Cancel</button>}
      </div>
    </form>
    {error && <p className="admin-image-error" role="alert">{error}</p>}
    <div className="admin-banner-list">
      {loading ? <p>Loading banners...</p> : loadError ? <EmptyState title="Unable to load banners" message={loadError} action="Retry" onAction={() => void refresh()} /> : banners.length ? banners.map((banner) => <div className="admin-banner-row" key={banner.id}>
        <div className="admin-banner-row__preview">{banner.image ? <img src={banner.image} alt={`${banner.categoryName} banner`} /> : <span>No image</span>}</div>
        <strong>{banner.categoryName}</strong>
        <button className="admin-small-button" type="button" onClick={() => edit(banner)}>Edit</button>
        <button className="admin-small-button" type="button" onClick={() => void remove(banner)}>Delete</button>
      </div>) : <p>No banners found.</p>}
    </div>
  </section>;
}

export default function AdminDashboard({ initialScreen = "dashboard", productId }: { initialScreen?: string; productId?: string }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signOutLoading, setSignOutLoading] = useState(false);
  const signOutInFlight = useRef(false);
  const [range, setDashboardRange] = useState<DashboardRange>("Today");
  const setRange = (value: string) => {
    if (value === "Today" || value === "Yesterday" || value === "Last 7 days" || value === "Last 30 days") setDashboardRange(value);
  };
  const [adminSearch, setAdminSearch] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("All categories");
  const [productStatusFilter, setProductStatusFilter] = useState("All statuses");
  const [productStockFilter, setProductStockFilter] = useState("All stock");
  const [productSort, setProductSort] = useState("recent");
  const [productPage, setProductPage] = useState(1);
  const [orderDateFilter, setOrderDateFilter] = useState<"All time" | "Last 7 days" | "Last 30 days">("All time");
  const [orderPage, setOrderPage] = useState(1);
  const [screen, setScreen] = useState(initialScreen);
  const [currentAdmin, setCurrentAdmin] = useState<CurrentAdmin | null>(null);
  const [currentAdminName, setCurrentAdminName] = useState("");
  const [currentAdminEmail, setCurrentAdminEmail] = useState("");
  const [identityLoading, setIdentityLoading] = useState(true);
  const [identityError, setIdentityError] = useState("");
  const [unreadOrderNotificationCount, setUnreadOrderNotificationCount] = useState(0);
  const [orderNotificationLoadError, setOrderNotificationLoadError] = useState("");
  const [, setLocation] = useLocation();
  useEffect(() => {
    let active = true;
    void apiFetch("/api/admin/auth/me", { cache: "no-store" }).then(async (response) => {
      const payload = await response.json().catch(() => undefined) as { user?: { id?: string; name?: string; email?: string }; admin?: CurrentAdmin | null; error?: string } | undefined;
      if (!response.ok || !payload?.admin) throw new Error(payload?.error || "Sign in with an authorized admin account.");
      if (payload.admin.status !== "Active") throw new Error("This admin account is inactive.");
      if (active) {
        setCurrentAdmin({ ...payload.admin, id: payload.user?.id });
        setCurrentAdminName(payload.user?.name || "");
        setCurrentAdminEmail(payload.user?.email || "");
      }
    }).catch((error: unknown) => {
      if (active) setIdentityError(error instanceof Error ? error.message : "Unable to verify admin access.");
    }).finally(() => { if (active) setIdentityLoading(false); });
    return () => { active = false; };
  }, []);
  const signOut = async () => {
    if (signOutInFlight.current) return;
    signOutInFlight.current = true;
    setSignOutLoading(true);
    try {
      const response = await apiFetch("/api/admin/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Unable to sign out right now.");
      setProfileOpen(false);
      setCurrentAdmin(null);
      setCurrentAdminName("");
      setCurrentAdminEmail("");
      setUnreadOrderNotificationCount(0);
      setLocation("/admin26");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign out right now.");
    } finally {
      signOutInFlight.current = false;
      setSignOutLoading(false);
    }
  };
  const canView = (section: AdminPermissionSection) => Boolean(currentAdmin && hasAdminPermission(currentAdmin.permissions, section, "view"));
  const canEdit = (section: AdminPermissionSection) => Boolean(currentAdmin && hasAdminPermission(currentAdmin.permissions, section, "edit"));
  useEffect(() => {
    if (!currentAdmin || !hasAdminPermission(currentAdmin.permissions, "orders", "view")) {
      setUnreadOrderNotificationCount(0);
      setOrderNotificationLoadError("");
      return;
    }
    let active = true;
    const refreshNotificationCount = async () => {
      try {
        const response = await apiFetch("/api/admin/order-notifications", { cache: "no-store" });
        const payload = await response.json().catch(() => undefined) as { unreadCount?: number; error?: string } | undefined;
        if (!response.ok || typeof payload?.unreadCount !== "number") {
          throw new Error(payload?.error || "Unable to load order notifications.");
        }
        if (active) {
          setUnreadOrderNotificationCount(payload.unreadCount);
          setOrderNotificationLoadError("");
        }
      } catch (error) {
        if (active) setOrderNotificationLoadError(error instanceof Error ? error.message : "Unable to load order notifications.");
      }
    };
    void refreshNotificationCount();
    const timer = window.setInterval(() => void refreshNotificationCount(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [currentAdmin?.id, currentAdmin?.permissions.orders.view]);
  const canManageAdmins = currentAdmin?.role === "Super Admin" || (canEdit("settings") && canEdit("adminUsers"));
  const grantableRoles = adminRoleTitles.filter((role) => currentAdmin?.role === "Super Admin"
    || (role !== "Super Admin" && canEdit("settings") && canEdit("adminUsers") && adminPermissionSections.every((section) =>
      (!defaultRolePermissions[role][section].view || currentAdmin?.permissions[section].view)
      && (!defaultRolePermissions[role][section].edit || currentAdmin?.permissions[section].edit))));
  const [selectedProduct, setSelectedProduct] = useState<AdminProduct | null>(null);
  const [isProductEditorOpen, setIsProductEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoredProduct | null>(null);
  const [editingProductTarget, setEditingProductTarget] = useState<AdminProduct | null>(null);
  const [editingProductForm, setEditingProductForm] = useState<ProductFormState>({ name: "", description: "", price: "", compareAt: "", category: "", subcategory: "", productType: "", image: "", stock: "", sizes: "", colors: "", colorImageIndexes: {}, status: "Draft", newArrival: false, bestSelling: false, discountOfferId: "" });
  const [editingProductCategory, setEditingProductCategory] = useState("");
  const [editingProductSubcategory, setEditingProductSubcategory] = useState("");
  const [productUpdateError, setProductUpdateError] = useState("");
  const productUpdateInFlight = useRef(false);
  const [databaseProducts, setDatabaseProducts] = useState<StoredProduct[]>([]);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const deletingProductRef = useRef<string | null>(null);
  const [productsError, setProductsError] = useState("");
  const [productsLoading, setProductsLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [analyticsMetrics, setAnalyticsMetrics] = useState<DashboardMetrics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");
  const [analyticsLoadVersion, setAnalyticsLoadVersion] = useState(0);
  const [customerRecords, setCustomerRecords] = useState<AdminCustomerRecord[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customersError, setCustomersError] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const deletingReviewRef = useRef<string | null>(null);
  const [inventoryAdjustmentProduct, setInventoryAdjustmentProduct] = useState<AdminProduct | null>(null);
  const [inventoryAdjustment, setInventoryAdjustment] = useState("");
  const [inventoryAdjustmentError, setInventoryAdjustmentError] = useState("");
  const [inventoryAdjustmentSaving, setInventoryAdjustmentSaving] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [categories, setCategories] = useState<ProductTypeCategory[]>(defaultProductTypeCategories);
  const [productTypeCategoriesLoading, setProductTypeCategoriesLoading] = useState(true);
  const [productTypeCategoriesLoadError, setProductTypeCategoriesLoadError] = useState("");
  const [productTypeCategoriesActionError, setProductTypeCategoriesActionError] = useState("");
  const [productTypeCategoriesLoadVersion, setProductTypeCategoriesLoadVersion] = useState(0);
  const [productTypeCategoriesSaving, setProductTypeCategoriesSaving] = useState(false);
  const [categoryHierarchy, setCategoryHierarchy] = useState<CategoryHierarchy>({ main: [], subcategories: {} });
  const [categoryHierarchyLoading, setCategoryHierarchyLoading] = useState(true);
  const [categoryHierarchyError, setCategoryHierarchyError] = useState("");
  const [categoryHierarchyLoadVersion, setCategoryHierarchyLoadVersion] = useState(0);
  const [featured, setFeatured] = useState<string[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const [featuredSaving, setFeaturedSaving] = useState(false);
  const [featuredError, setFeaturedError] = useState("");
  const [settingsLoadVersion, setSettingsLoadVersion] = useState(0);
  const [generalSettings, setGeneralSettings] = useState<GeneralSettings>({ ...defaultGeneralSettings });
  const [generalSettingsLoading, setGeneralSettingsLoading] = useState(false);
  const [generalSettingsSaving, setGeneralSettingsSaving] = useState(false);
  const [generalSettingsError, setGeneralSettingsError] = useState("");
  const [generalSettingsNotice, setGeneralSettingsNotice] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [productForm, setProductForm] = useState<ProductFormState>({ name: "", description: "", price: "", compareAt: "", category: "", subcategory: "", productType: "round-neck", image: "", stock: "", sizes: "S, M, L, XL", colors: "Black", colorImageIndexes: {}, status: "Active", newArrival: false, bestSelling: false, discountOfferId: "" });
  const [pendingProductSideImages, setPendingProductSideImages] = useState<Array<string | null>>(() => Array(MAX_PRODUCT_SIDE_IMAGES).fill(null));
  const [pendingProductColorImages, setPendingProductColorImages] = useState<PendingProductColorImages>({});
  const [discountOffers, setDiscountOffers] = useState<AdminOffer[]>([]);
  const [editProductLoading, setEditProductLoading] = useState(initialScreen === "edit-product");
  const [editProductError, setEditProductError] = useState("");
  const editProductRequest = useRef<AbortController | null>(null);
  useEffect(() => { setScreen(initialScreen); }, [initialScreen]);
  useEffect(() => {
    let active = true;
    setProductTypeCategoriesLoading(true);
    setProductTypeCategoriesLoadError("");
    void fetchProductTypeCategories()
      .then((savedCategories) => {
        if (active) {
          setCategories(savedCategories);
          setProductTypeCategoriesLoadError("");
        }
      })
      .catch((error: unknown) => {
        if (active) setProductTypeCategoriesLoadError(error instanceof Error ? error.message : "Could not load product type categories.");
      })
      .finally(() => {
        if (active) setProductTypeCategoriesLoading(false);
      });
    return () => { active = false; };
  }, [productTypeCategoriesLoadVersion]);
  useEffect(() => {
    void apiFetch("/api/admin/product-discounts", { cache: "no-store" }).then(async (response) => {
      if (response.ok) { const offers = await response.json() as AdminOffer[]; latestDiscountOffers = offers; setDiscountOffers(offers); }
    }).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!productId) return;
    let active = true;
    setEditProductLoading(true);
    setEditProductError("");
    void apiFetch(`/api/admin/products/${encodeURIComponent(productId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
          throw new Error(details?.error || "Unable to load this product.");
        }
        return await response.json() as StoredProduct;
      })
      .then((product) => {
        if (!active) return;
        setProductForm({
          name: product.name,
          description: product.description,
          price: String(product.price),
          compareAt: product.compareAt === null ? "" : String(product.compareAt),
          category: product.mainCategoryId,
          subcategory: product.subcategoryId,
          image: product.image,
          stock: String(product.stock),
          sizes: product.sizes.join(", "),
          colors: product.colors.join(", "),
          colorImageIndexes: product.colorImageIndexes || {},
          productType: product.productType || "",
          status: product.status,
          newArrival: product.newArrival === true,
          bestSelling: product.bestSelling === true,
          discountOfferId: product.discountOfferId || "",
        });
      })
      .catch((error: unknown) => {
        if (active) setEditProductError(error instanceof Error ? error.message : "Unable to load this product.");
      })
      .finally(() => {
        if (active) setEditProductLoading(false);
      });
    return () => { active = false; };
  }, [productId]);
  useEffect(() => {
    let active = true;
    void (async () => {
      setCategoryHierarchyLoading(true);
      setCategoryHierarchyError("");
      try {
        const next = await loadCategoryHierarchy();
        if (!active) return;
        setCategoryHierarchy(next);
        setProductForm((current) => {
          const category = next.main.some((item) => item.value === current.category) ? current.category : next.main[0]?.value || "";
          const subcategory = (next.subcategories[category] || []).some((item) => item.value === current.subcategory) ? current.subcategory : "";
          return { ...current, category, subcategory };
        });
      } catch {
        if (active) setCategoryHierarchyError("Unable to load categories. Please try again.");
      } finally {
        if (active) setCategoryHierarchyLoading(false);
      }
    })();
    return () => { active = false; };
  }, [categoryHierarchyLoadVersion]);
  const retryCategoryHierarchy = () => setCategoryHierarchyLoadVersion((version) => version + 1);
  const refreshProducts = async () => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const response = await apiFetch("/api/admin/products", { cache: "no-store" });
      if (!response.ok) {
        setProductsError(getAdminProductLoadError(response.status));
        return;
      }
      setDatabaseProducts(await response.json() as StoredProduct[]);
    } catch {
      setProductsError(getAdminProductLoadError());
    } finally {
      setProductsLoading(false);
    }
  };
  const deleteSavedProduct = async (product: AdminProduct) => {
    if (!product.id || deletingProductRef.current) return;
    if (!window.confirm(`Delete "${product.name}"? Historical order items will remain unchanged.`)) return;
    deletingProductRef.current = product.id;
    setDeletingProductId(product.id);
    try {
      const response = await apiFetch(`/api/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Product could not be deleted.");
      }
      setDatabaseProducts((current) => current.filter((item) => item.id !== product.id));
      await refreshProducts();
      window.dispatchEvent(new Event("tribull-products-updated"));
      toast.success(`${product.name} deleted.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Product could not be deleted.";
      toast.error("Product was not deleted.", { description: message });
    } finally {
      deletingProductRef.current = null;
      setDeletingProductId(null);
    }
  };
  useEffect(() => { void refreshProducts(); }, []);
  const refreshOrders = async () => {
    setOrdersLoading(true);
    setOrdersError("");
    try {
      const response = await apiFetch("/api/orders", { cache: "no-store" });
      if (!response.ok) throw new Error("Order request failed");
      setOrders(await response.json() as AdminOrder[]);
    } catch {
      setOrdersError("Unable to load orders. Please try again.");
    } finally {
      setOrdersLoading(false);
    }
  };
  useEffect(() => { void refreshOrders(); }, []);
  useEffect(() => {
    if (!["analytics", "sales-reports", "product-reports"].includes(screen)) return;
    let active = true;
    setAnalyticsLoading(true);
    setAnalyticsError("");
    void apiFetch(`/api/admin/analytics?range=${encodeURIComponent(range)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
          throw new Error(details?.error || "Unable to load analytics.");
        }
        return await response.json() as DashboardMetrics;
      })
      .then((metrics) => { if (active) setAnalyticsMetrics(metrics); })
      .catch((error: unknown) => {
        if (active) setAnalyticsError(error instanceof Error ? error.message : "Unable to load analytics.");
      })
      .finally(() => { if (active) setAnalyticsLoading(false); });
    return () => { active = false; };
  }, [analyticsLoadVersion, range, screen]);
  const refreshCustomers = async () => {
    setCustomersLoading(true);
    setCustomersError("");
    try {
      const response = await apiFetch("/api/admin/customers", { cache: "no-store" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Customer request failed");
      }
      setCustomerRecords(await response.json() as AdminCustomerRecord[]);
    } catch (error) {
      setCustomersError(error instanceof Error ? error.message : "Unable to load customers. Please try again.");
    } finally {
      setCustomersLoading(false);
    }
  };
  useEffect(() => {
    if (screen === "customers" || screen === "customer-details") void refreshCustomers();
  }, [screen]);
  const refreshReviews = async () => {
    setReviewsLoading(true);
    setReviewsError("");
    try {
      setReviews(await fetchAdminReviews());
    } catch (error) {
      setReviewsError(error instanceof Error ? error.message : "Unable to load reviews.");
    } finally {
      setReviewsLoading(false);
    }
  };
  useEffect(() => {
    if (screen === "reviews") void refreshReviews();
  }, [screen]);
  const deleteCustomerReview = async (review: PublicReview) => {
    if (deletingReviewRef.current) return;
    if (!window.confirm(`Delete the review from ${review.customerName}? This cannot be undone.`)) return;
    deletingReviewRef.current = review.id;
    setDeletingReviewId(review.id);
    try {
      await deleteAdminReview(review.id);
      setReviews((current) => current.filter((item) => item.id !== review.id));
      toast.success("Review deleted.");
    } catch (error) {
      toast.error("Review was not deleted.", {
        description: error instanceof Error ? error.message : "Unable to delete review.",
      });
    } finally {
      deletingReviewRef.current = null;
      setDeletingReviewId(null);
    }
  };
  const refreshAdminUsers = async () => {
    setAdminUsersLoading(true);
    setAdminUsersError("");
    try {
      const canViewAllAdminRecords = currentAdmin?.role === "Super Admin";
      const response = await apiFetch(
        canViewAllAdminRecords ? "/api/admin/users/records" : "/api/admin/users",
        { cache: "no-store" },
      );
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Unable to load admin users.");
      }
      if (canViewAllAdminRecords) {
        setAdminUsers(await response.json() as AdminUserRecordGroup[]);
      } else {
        const regularAdmins = await response.json() as AdminUser[];
        setAdminUsers(regularAdmins.map(({ id, name, email, role, status, permissions }) => ({
          email: email.trim().toLowerCase(),
          records: [{ id, name, role, status, permissions, source: "user-credentials" }],
        })));
      }
    } catch (error) {
      setAdminUsersError(error instanceof Error ? error.message : "Unable to load admin users.");
    } finally {
      setAdminUsersLoading(false);
    }
  };
  useEffect(() => {
    if (screen === "admin-users") void refreshAdminUsers();
  }, [screen, currentAdmin?.role]);
  useEffect(() => {
    if (screen !== "social-media") return;
    let active = true;
    setSocialLoading(true);
    setSocialError("");
    void fetchAdminSocialSettings().then((settings) => {
      if (active) setSocialLinks(settings);
    }).catch((error: unknown) => {
      if (active) setSocialError(error instanceof Error ? error.message : "Unable to load social settings.");
    }).finally(() => {
      if (active) setSocialLoading(false);
    });
    return () => { active = false; };
  }, [screen, settingsLoadVersion]);
  useEffect(() => {
    if (screen !== "general-settings") return;
    let active = true;
    setGeneralSettingsLoading(true);
    setGeneralSettingsError("");
    void fetchAdminGeneralSettings().then((settings) => {
      if (active) setGeneralSettings(settings);
    }).catch((error: unknown) => {
      if (active) setGeneralSettingsError(error instanceof Error ? error.message : "Unable to load general settings.");
    }).finally(() => {
      if (active) setGeneralSettingsLoading(false);
    });
    return () => { active = false; };
  }, [screen, settingsLoadVersion]);
  useEffect(() => {
    if (screen !== "featured") return;
    let active = true;
    setFeaturedLoading(true);
    setFeaturedError("");
    void fetchAdminFeaturedProductIds().then((ids) => {
      if (active) setFeatured(ids);
    }).catch((error: unknown) => {
      if (active) setFeaturedError(error instanceof Error ? error.message : "Unable to load featured products.");
    }).finally(() => {
      if (active) setFeaturedLoading(false);
    });
    return () => { active = false; };
  }, [screen, settingsLoadVersion]);
  const [savedNotice, setSavedNotice] = useState("");
  const [productSaving, setProductSaving] = useState(false);
  const [imageError, setImageError] = useState("");
  const [adminUsers, setAdminUsers] = useState<AdminUserRecordGroup[]>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState("");
  const [adminUserSaving, setAdminUserSaving] = useState(false);
  const [deleteAdminTarget, setDeleteAdminTarget] = useState<(AdminUserRecord & { email: string }) | null>(null);
  const [deleteAdminError, setDeleteAdminError] = useState("");
  const [adminModal, setAdminModal] = useState<"add" | "create-dedicated" | "view-permissions" | "edit-permissions" | null>(null);
  const [selectedAdmin, setSelectedAdmin] = useState<AdminUser | null>(null);
  const [adminForm, setAdminForm] = useState({ email: "", role: "Admin" as AdminRoleTitle, status: "Active" as "Active" | "Inactive" });
  const [dedicatedAdminForm, setDedicatedAdminForm] = useState({ name: "", email: "", password: "", role: "Admin" as AdminRoleTitle, status: "Active" as "Active" | "Inactive" });
  const [showDedicatedAdminPassword, setShowDedicatedAdminPassword] = useState(false);
  const [dedicatedAdminPassword, setDedicatedAdminPassword] = useState("");
  const dedicatedAdminRolePermissions = getEffectiveAdminPermissions(dedicatedAdminForm.role);
  const [permissionDraft, setPermissionDraft] = useState<AdminPermissions>(defaultRolePermissions.Admin);
  const [adminEditRole, setAdminEditRole] = useState<AdminUser["role"]>("Admin");
  const [adminEditStatus, setAdminEditStatus] = useState<AdminUser["status"]>("Active");
  const [socialLinks, setSocialLinks] = useState<SocialSettings>({ ...defaultSocialSettings });
  const [socialNotice, setSocialNotice] = useState("");
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialSaving, setSocialSaving] = useState(false);
  const [socialError, setSocialError] = useState("");
  const adminProducts = useMemo<AdminProduct[]>(() => databaseProducts.map((product) => ({
      id: product.id,
      name: product.name,
      category: product.productType || `${product.mainCategory} / ${product.subcategory}`,
      price: product.price,
      image: product.image,
      created: Date.parse(product.createdAt) || Date.now(),
      sold: 0,
      stock: product.stock,
      status: product.status,
      sku: product.id.slice(0, 8).toUpperCase(),
      databaseProduct: true,
      mainCategoryId: product.mainCategoryId,
      subcategoryId: product.subcategoryId,
      mainCategory: product.mainCategory,
      subcategory: product.subcategory,
      newArrival: product.newArrival === true,
      bestSelling: product.bestSelling === true,
      discountOfferId: product.discountOfferId,
    })), [databaseProducts]);
    const dashboardMetrics = useMemo(() => getDashboardMetrics(orders, range), [orders, range]);
    const customers = useMemo(() => {
      const orderStats = new Map<string, { orders: number; spent: number }>();
      for (const order of orders) {
        const key = order.customer.email.trim().toLowerCase();
        if (!key) continue;
        const stats = orderStats.get(key) || { orders: 0, spent: 0 };
        stats.orders += 1;
        if (order.paymentMode !== "test" && order.status !== "Cancelled" && order.payment.status.trim().toLowerCase() === "paid") stats.spent += order.total;
        orderStats.set(key, stats);
      }
      return customerRecords.map((customer) => ({
        ...customer,
        orderCount: orderStats.get(customer.email.toLowerCase())?.orders || 0,
        verifiedSpend: orderStats.get(customer.email.toLowerCase())?.spent || 0,
      }));
    }, [orders, customerRecords]);
    const matchingCustomers = useMemo(() => {
      const query = adminSearch.trim().toLowerCase();
      return customers.filter((customer) => !query || [customer.name, customer.email, customer.mobile].some((value) => value.toLowerCase().includes(query)));
    }, [customers, adminSearch]);
    const pagedCustomers = useMemo(() => paginate(matchingCustomers, customerPage, 10), [matchingCustomers, customerPage]);
    const matchingProducts = useMemo(() => {
      const query = adminSearch.trim().toLowerCase();
      const filtered = adminProducts.filter((product) => {
        const matchesSearch = !query || [product.id, product.name, product.category, product.mainCategory, product.subcategory, product.sku].some((value) => value?.toLowerCase().includes(query));
        const matchesCategory = screen === "inventory" || productCategoryFilter === "All categories" || product.category === productCategoryFilter || `${product.mainCategory} / ${product.subcategory}` === productCategoryFilter;
        const matchesStatus = screen === "inventory" || productStatusFilter === "All statuses" || product.status === productStatusFilter;
        const matchesStock = productStockFilter === "All stock"
          || (productStockFilter === "Out of stock" && product.stock === 0)
          || (productStockFilter === "Low stock" && product.stock > 0 && product.stock < 10)
          || (productStockFilter === "In stock" && product.stock >= 10);
        const matchesSection = screen === "best-selling" ? product.bestSelling === true : screen === "new-arrivals" ? product.newArrival === true : true;
        return matchesSearch && matchesCategory && matchesStatus && matchesStock && matchesSection;
      });
      return filtered.sort((left, right) => {
        if (productSort === "name") return left.name.localeCompare(right.name);
        if (productSort === "price-ascending") return left.price - right.price;
        if (productSort === "price-descending") return right.price - left.price;
        if (productSort === "stock-ascending") return left.stock - right.stock;
        return right.created - left.created;
      });
    }, [adminProducts, adminSearch, productCategoryFilter, productStatusFilter, productStockFilter, productSort, screen]);
    const pagedProducts = useMemo(() => paginate(matchingProducts, productPage, 10), [matchingProducts, productPage]);
    const filteredOrders = useMemo(() => {
      const routeStatus = screen.startsWith("orders-") ? screen.slice("orders-".length) : "";
      return filterOrders(orders, adminSearch, routeStatus, orderDateFilter);
    }, [orders, screen, adminSearch, orderDateFilter]);
    const pagedOrders = useMemo(() => paginate(filteredOrders, orderPage, 10), [filteredOrders, orderPage]);
    const activeNav = navigation.flatMap((section) => section.items).find((item) => item.screen === screen) || (screen === "edit-product" ? navigation.flatMap((section) => section.items).find((item) => item.screen === "products") : undefined);
  const updateOrder = async (id: string, status: OrderStatus) => {
    try {
      const response = await apiFetch(`/api/orders/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Order update failed.");
      }
      const updated = await response.json() as AdminOrder;
      setOrders((current) => current.map((order) => order.id === id ? updated : order));
      setSelectedOrder(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update order. Please try again.";
      setOrdersError(message);
      toast.error("Order status was not updated.", { description: message });
    }
  };
  const adjustInventory = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inventoryAdjustmentProduct) return;
    const adjustment = Number(inventoryAdjustment);
    if (!Number.isSafeInteger(adjustment) || adjustment === 0) {
      setInventoryAdjustmentError("Enter a non-zero whole number of units.");
      return;
    }
    setInventoryAdjustmentSaving(true);
    setInventoryAdjustmentError("");
    try {
      const response = await apiFetch(`/api/products/${encodeURIComponent(inventoryAdjustmentProduct.id)}/inventory`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adjustment }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Inventory could not be adjusted.");
      }
      const updated = await response.json() as StoredProduct;
      setDatabaseProducts((current) => current.map((product) => product.id === updated.id ? updated : product));
      setInventoryAdjustmentProduct(null);
      setInventoryAdjustment("");
      toast.success(`${updated.name} inventory updated to ${updated.stock} units.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Inventory could not be adjusted.";
      setInventoryAdjustmentError(message);
      toast.error("Inventory adjustment failed", { description: message });
    } finally {
      setInventoryAdjustmentSaving(false);
    }
  };
  const navigate = (nextScreen: string) => { setScreen(nextScreen); setProfileOpen(false); setLocation(adminRoutes[nextScreen] || "/admin26"); setMobileOpen(false); setSelectedProduct(null); setSelectedOrder(null); };
  const saveProduct = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sizes = productForm.sizes.split(",").map((size) => size.trim()).filter(Boolean);
    if (!sizes.length) {
      setSavedNotice("At least one product size is required.");
      return;
    }
    const price = Number(productForm.price);
    if (!productForm.price.trim() || !Number.isFinite(price) || price < 0) {
      setSavedNotice("Price must be a valid number greater than or equal to 0.");
      return;
    }
    productUpdateInFlight.current = true;
    setProductSaving(true);
    setSavedNotice("");
    try {
      const response = await apiFetch(productId ? `/api/products/${encodeURIComponent(productId)}` : "/api/products", {
        method: productId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productForm.name,
          description: productForm.description,
          price,
          compareAt: productForm.compareAt ? Number(productForm.compareAt) : null,
          image: productForm.image,
          ...(productForm.productType ? { productType: productForm.productType } : {}),
          stock: productForm.stock ? Number(productForm.stock) : 0,
          sizes,
          colors: productForm.colors.split(",").map((color) => color.trim()).filter(Boolean),
          colorImageIndexes: productForm.colorImageIndexes,
          status: productForm.status,
          newArrival: productForm.newArrival,
          bestSelling: productForm.bestSelling,
          ...(screen === "edit-product" ? { discountOfferId: productForm.discountOfferId || null } : productForm.discountOfferId ? { discountOfferId: productForm.discountOfferId } : {}),
          mainCategoryId: productForm.category,
          subcategoryId: productForm.subcategory,
        }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Product could not be saved.");
      }
      const savedProduct = await response.json() as StoredProduct;
      if (productId) {
        setDatabaseProducts((current) => current.some((product) => product.id === savedProduct.id)
          ? current.map((product) => product.id === savedProduct.id ? savedProduct : product)
          : [...current, savedProduct]);
        navigate("products");
      } else {
        let failedSideImageCount = 0;
        let failedColorImageCount = 0;
        for (let index = 0; index < pendingProductSideImages.length; index += 1) {
          const image = pendingProductSideImages[index];
          if (!image) continue;
          try {
            await saveProductSideImage(savedProduct.id, index, image);
          } catch (sideImageError) {
            failedSideImageCount += 1;
            console.error("Product side image upload failed after product creation.", sideImageError);
          }
        }
        const savedColorKeys = new Set(savedProduct.colors.map((color) => color.trim().toLowerCase()));
        for (const [color, images] of Object.entries(pendingProductColorImages)) {
          if (!savedColorKeys.has(color)) continue;
          for (let index = 0; index < images.length; index += 1) {
            const image = images[index];
            if (!image) continue;
            try {
              await saveProductColorImage(savedProduct.id, color, index, image);
            } catch (colorImageError) {
              failedColorImageCount += 1;
              console.error("Product color image upload failed after product creation.", colorImageError);
            }
          }
        }
        await refreshProducts();
        const failedImageCount = failedSideImageCount + failedColorImageCount;
        setSavedNotice(failedImageCount
          ? `Product saved, but ${failedImageCount} image${failedImageCount === 1 ? "" : "s"} could not be uploaded. Edit the product to retry.`
          : "Product saved successfully.");
        setPendingProductSideImages(Array(MAX_PRODUCT_SIDE_IMAGES).fill(null));
        setPendingProductColorImages({});
        setProductForm((current) => ({ ...current, name: "", description: "", price: "", compareAt: "", productType: "round-neck", image: "", stock: "", sizes: "S, M, L, XL", colors: "Black", colorImageIndexes: {}, status: "Active", newArrival: false, bestSelling: false, discountOfferId: "" }));
        if (failedImageCount) toast.error("Some product images could not be uploaded. Edit the product to retry.");
        else toast.success("Product added successfully!");
        window.setTimeout(() => setSavedNotice(""), 2500);
      }
      setImageError("");
    } catch (error) {
      setSavedNotice(error instanceof Error ? error.message : "Unable to save product. Please try again.");
      toast.error("Failed to save product. Please try again.");
    } finally {
      productUpdateInFlight.current = false;
      setProductSaving(false);
    }
  };
  const openProduct = (product: AdminProduct) => {
    setSelectedProduct(product);
    setEditingProductCategory(product.mainCategoryId || "");
    setEditingProductSubcategory(product.subcategoryId || "");
    setProductUpdateError("");
  };
  const editProduct = async (product: AdminProduct) => {
    const storedProduct = product.databaseProduct
      ? databaseProducts.find((item) => (item.id || item._id) === product.id)
      : undefined;
    const productId = storedProduct?.id || storedProduct?._id;
    if (!storedProduct || !productId) {
      toast.error("This catalog product is not saved in the database and cannot be edited.");
      return;
    }
    editProductRequest.current?.abort();
    const request = new AbortController();
    editProductRequest.current = request;
    setSelectedProduct(null);
    setIsProductEditorOpen(true);
    setEditingProductTarget(product);
    setEditingProduct(null);
    setEditProductLoading(true);
    setEditProductError("");
    const url = `/api/admin/products/${encodeURIComponent(productId)}`;
    try {
      let response: Response;
      try {
        response = await apiFetch(url, { cache: "no-store", signal: request.signal });
      } catch (error) {
        if (request.signal.aborted) return;
        console.error("Edit product request:", {
          productId,
          url: new URL(url, window.location.origin).toString(),
          error: error instanceof Error ? error.message : String(error),
        });
        throw new Error("Unable to load product details. Please try again.");
      }
      const responseBody = await response.text();
      if (!response.ok) {
        console.error("Edit product request:", {
          productId,
          url: response.url || new URL(url, window.location.origin).toString(),
          status: response.status,
          response: responseBody,
        });
        throw new Error("Unable to load product details. Please try again.");
      }
      let payload: unknown;
      try {
        payload = JSON.parse(responseBody) as unknown;
      } catch {
        console.error("Edit product request:", {
          productId,
          url: response.url || new URL(url, window.location.origin).toString(),
          status: response.status,
          response: responseBody,
        });
        throw new Error("Unable to load product details. Please try again.");
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        console.error("Edit product request:", {
          productId,
          url: response.url || new URL(url, window.location.origin).toString(),
          status: response.status,
          response: responseBody,
        });
        throw new Error("Unable to load product details. Please try again.");
      }
      const savedProduct = payload as StoredProduct;
      if (savedProduct.id !== productId) {
        console.error("Edit product request:", {
          productId,
          url: response.url || new URL(url, window.location.origin).toString(),
          status: response.status,
          response: responseBody,
        });
        throw new Error("Unable to load product details. Please try again.");
      }
      if (request.signal.aborted) return;
      setEditingProduct(savedProduct);
      setEditingProductForm({
        name: savedProduct.name,
        description: savedProduct.description,
        price: String(savedProduct.price),
        compareAt: savedProduct.compareAt === null ? "" : String(savedProduct.compareAt),
        category: savedProduct.mainCategoryId,
        subcategory: savedProduct.subcategoryId,
        productType: savedProduct.productType || "",
        image: savedProduct.image,
        stock: String(savedProduct.stock),
        sizes: savedProduct.sizes.join(", "),
        colors: savedProduct.colors.join(", "),
        colorImageIndexes: savedProduct.colorImageIndexes || {},
        status: savedProduct.status,
        newArrival: savedProduct.newArrival === true,
        bestSelling: savedProduct.bestSelling === true,
        discountOfferId: savedProduct.discountOfferId || "",
      });
    } catch (error) {
      if (!request.signal.aborted) setEditProductError(error instanceof Error && error.message === "Unable to load product details. Please try again."
        ? error.message
        : "Unable to load product details. Please try again.");
    } finally {
      if (!request.signal.aborted) setEditProductLoading(false);
    }
  };
  const closeProductEditor = (forceOrEvent: boolean | React.MouseEvent<HTMLElement> = false) => {
    const force = forceOrEvent === true;
    if (productSaving && !force) return;
    const hasUnsavedChanges = editingProduct && (
      editingProductForm.name !== editingProduct.name
      || editingProductForm.description !== editingProduct.description
      || editingProductForm.price !== String(editingProduct.price)
      || editingProductForm.compareAt !== (editingProduct.compareAt === null ? "" : String(editingProduct.compareAt))
      || editingProductForm.category !== editingProduct.mainCategoryId
      || editingProductForm.subcategory !== editingProduct.subcategoryId
      || editingProductForm.productType !== (editingProduct.productType || "")
      || editingProductForm.image !== editingProduct.image
      || editingProductForm.stock !== String(editingProduct.stock)
      || editingProductForm.sizes !== editingProduct.sizes.join(", ")
      || editingProductForm.colors !== editingProduct.colors.join(", ")
      || editingProductForm.status !== editingProduct.status
      || editingProductForm.newArrival !== (editingProduct.newArrival === true)
      || editingProductForm.bestSelling !== (editingProduct.bestSelling === true)
      || editingProductForm.discountOfferId !== (editingProduct.discountOfferId || "")
      || !areColorImageIndexesEqual(editingProductForm.colorImageIndexes, editingProduct.colorImageIndexes || {})
    );
    if (!force && hasUnsavedChanges && !window.confirm("Discard your unsaved changes?")) return;
    editProductRequest.current?.abort();
    editProductRequest.current = null;
    setIsProductEditorOpen(false);
    setEditingProduct(null);
    setEditingProductTarget(null);
    setEditProductError("");
    setImageError("");
  };
  const saveEditedProduct = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingProduct || productUpdateInFlight.current) return;
    const sizes = editingProductForm.sizes.split(",").map((size) => size.trim()).filter(Boolean);
    if (!sizes.length) {
      setEditProductError("At least one product size is required.");
      return;
    }
    const price = Number(editingProductForm.price);
    const stock = Number(editingProductForm.stock);
    const compareAt = editingProductForm.compareAt.trim() ? Number(editingProductForm.compareAt) : null;
    if (!editingProductForm.name.trim()) {
      setEditProductError("Product name is required.");
      return;
    }
    if (!editingProductForm.price.trim() || !Number.isFinite(price) || price < 0) {
      setEditProductError("Price must be a valid number greater than or equal to 0.");
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setEditProductError("Stock must be a valid number greater than or equal to 0.");
      return;
    }
    if (compareAt !== null && (!Number.isFinite(compareAt) || compareAt < 0)) {
      setEditProductError("Compare-at price must be a valid number greater than or equal to 0.");
      return;
    }
    setProductSaving(true);
    productUpdateInFlight.current = true;
    setEditProductError("");
    try {
      const response = await apiFetch(`/api/products/${encodeURIComponent(editingProduct.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingProductForm.name,
          description: editingProductForm.description,
          price,
          compareAt,
          image: editingProductForm.image,
          ...(editingProductForm.productType ? { productType: editingProductForm.productType } : {}),
          stock,
          sizes,
          colors: editingProductForm.colors.split(",").map((color) => color.trim()).filter(Boolean),
          colorImageIndexes: editingProductForm.colorImageIndexes,
          status: editingProductForm.status,
          newArrival: editingProductForm.newArrival,
          bestSelling: editingProductForm.bestSelling,
          discountOfferId: editingProductForm.discountOfferId || null,
          mainCategoryId: editingProductForm.category,
          subcategoryId: editingProductForm.subcategory,
        }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Product could not be updated.");
      }
      const responseBody: unknown = await response.json();
      if (!responseBody || typeof responseBody !== "object" || !("id" in responseBody)
        || responseBody.id !== editingProduct.id) {
        throw new Error("The server returned an invalid product update response.");
      }
      const updatedProduct = responseBody as StoredProduct;
      setDatabaseProducts((current) => current.map((item) => item.id === updatedProduct.id ? updatedProduct : item));
      await refreshProducts();
      window.dispatchEvent(new Event("tribull-products-updated"));
      toast.success("Product updated successfully!");
      closeProductEditor(true);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to update product. Please try again.";
      setEditProductError(detail);
      toast.error("Failed to update product. Please try again.", { description: detail });
    } finally {
      productUpdateInFlight.current = false;
      setProductSaving(false);
    }
  };
  const saveProductCategory = async () => {
    if (!selectedProduct?.mainCategoryId) return;
    setProductUpdateError("");
    try {
      const response = await apiFetch(`/api/products/${encodeURIComponent(selectedProduct.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mainCategoryId: editingProductCategory, subcategoryId: editingProductSubcategory }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Product category could not be updated.");
      }
      const updated = await response.json() as StoredProduct;
      setDatabaseProducts((current) => current.map((product) => product.id === updated.id ? updated : product));
      setSelectedProduct({
        ...selectedProduct,
        category: `${updated.mainCategory} / ${updated.subcategory}`,
        mainCategoryId: updated.mainCategoryId,
        subcategoryId: updated.subcategoryId,
        mainCategory: updated.mainCategory,
        subcategory: updated.subcategory,
      });
    } catch (error) {
      setProductUpdateError(error instanceof Error ? error.message : "Unable to update product category. Please try again.");
    }
  };
  const handleProductImageChange = async (event: React.ChangeEvent<HTMLInputElement>, updateForm: React.Dispatch<React.SetStateAction<ProductFormState>> = setProductForm) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageError("Please choose a JPG, PNG, or WEBP image.");
      return;
    }
    try {
      const image = await optimizeImageForUpload(file);
      updateForm((current) => ({ ...current, image }));
      setImageError("");
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "The selected image could not be optimized.");
    }
  };
  const persistProductTypeCategoryList = async (nextCategories: ProductTypeCategory[]) => {
    if (productTypeCategoriesSaving) throw new Error("Product type categories are already being saved.");
    setProductTypeCategoriesSaving(true);
    setProductTypeCategoriesActionError("");
    try {
      const savedCategories = await persistProductTypeCategories(nextCategories);
      setCategories(savedCategories);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save product type categories.";
      setProductTypeCategoriesActionError(message);
      toast.error("Product type categories were not saved.", { description: message });
      throw error;
    } finally {
      setProductTypeCategoriesSaving(false);
    }
  };
  const addCategory = async (image = "") => {
    const label = newCategory.trim();
    if (!label) {
      setProductTypeCategoriesActionError("Enter a product type name.");
      return false;
    }
    const normalizedLabel = label.toLowerCase().replace(/[^a-z0-9]/g, "");
    const candidate = defaultProductTypeCategories.find((category) =>
      category.label.toLowerCase().replace(/[^a-z0-9]/g, "") === normalizedLabel
      || (category.id === "acid-oversized" && normalizedLabel === "acidwash"),
    );
    if (!candidate) {
      setProductTypeCategoriesActionError("Use one of the supported types: Round Neck, Oversized, Acid Oversized, or Hoodie.");
      return false;
    }
    if (categories.some((category) => category.id === candidate.id)) {
      setProductTypeCategoriesActionError(`${candidate.label} is already in the list.`);
      return false;
    }
    try {
      await persistProductTypeCategoryList([...categories, { ...candidate, image: image || candidate.image, isVisible: true }]);
      return true;
    } catch {
      return false;
    }
  };
  const toggleFeatured = async (id: string) => {
    if (featuredSaving) return;
    const next = featured.includes(id) ? featured.filter((item) => item !== id) : [...featured, id];
    setFeaturedSaving(true);
    setFeaturedError("");
    try {
      const saved = await saveAdminFeaturedProductIds(next);
      setFeatured(saved);
      window.dispatchEvent(new Event("tribull-featured-products-updated"));
      toast.success("Featured products saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save featured products.";
      setFeaturedError(message);
      toast.error("Featured products were not saved.", { description: message });
    } finally {
      setFeaturedSaving(false);
    }
  };
  const openPermissions = (admin: AdminUser, mode: "view-permissions" | "edit-permissions") => {
    setSelectedAdmin(admin);
    setDedicatedAdminPassword("");
    setPermissionDraft(admin.permissions);
    setAdminEditRole(admin.role);
    setAdminEditStatus(admin.status);
    setAdminModal(mode);
    setAdminUsersError("");
  };
  const saveAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAdminUserSaving(true);
    setAdminUsersError("");
    try {
      const saved = await saveAdminUserAndRefresh(async () => {
        const response = await apiFetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: adminForm.email,
            role: adminForm.role,
            status: adminForm.status,
            permissions: defaultRolePermissions[adminForm.role],
          }),
        });
        if (!response.ok) {
          const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
          throw new Error(details?.error || "Admin access could not be granted.");
        }
        return await response.json() as AdminUser;
      }, refreshAdminUsers);
      setAdminForm({ email: "", role: "Admin", status: "Active" });
      setAdminModal(null);
      toast.success("Admin access granted to existing customer.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Admin access could not be granted.";
      setAdminUsersError(message);
      toast.error("Admin access was not saved.", { description: message });
    } finally {
      setAdminUserSaving(false);
    }
  };
  const saveDedicatedAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (currentAdmin?.role !== "Super Admin" || adminUserSaving) return;
    if (new TextEncoder().encode(dedicatedAdminForm.password).length < 12
      || new TextEncoder().encode(dedicatedAdminForm.password).length > 72) {
      setAdminUsersError("Password must be between 12 and 72 UTF-8 bytes.");
      return;
    }
    setAdminUserSaving(true);
    setAdminUsersError("");
    try {
      const response = await apiFetch("/api/admin/users/dedicated", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...dedicatedAdminForm,
          permissions: permissionDraft,
        }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Dedicated admin account could not be created.");
      }
      await response.json() as AdminUser;
      setDedicatedAdminForm({ name: "", email: "", password: "", role: "Admin", status: "Active" });
      setShowDedicatedAdminPassword(false);
      setAdminModal(null);
      await refreshAdminUsers();
      toast.success("Dedicated admin account created.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Dedicated admin account could not be created.";
      setAdminUsersError(message);
      toast.error("Admin account was not created.", { description: message });
    } finally {
      setAdminUserSaving(false);
    }
  };
  const closeAdminModal = () => {
    if (adminUserSaving) return;
    setAdminModal(null);
    setDedicatedAdminForm({ name: "", email: "", password: "", role: "Admin", status: "Active" });
    setDedicatedAdminPassword("");
    setShowDedicatedAdminPassword(false);
  };
  const savePermissions = async () => {
    if (!selectedAdmin || adminUserSaving) return;
    setAdminUserSaving(true);
    setAdminUsersError("");
    try {
      const dedicated = selectedAdmin.source === "admin-datas";
      const response = await apiFetch(dedicated
        ? `/api/admin/users/dedicated/${encodeURIComponent(selectedAdmin.id)}`
        : `/api/admin/users/${encodeURIComponent(selectedAdmin.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(dedicated ? { name: selectedAdmin.name, email: selectedAdmin.email } : {}),
          ...(dedicatedAdminPassword ? { password: dedicatedAdminPassword } : {}),
          role: adminEditRole,
          status: adminEditStatus,
          permissions: permissionDraft,
        }),
      });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Admin permissions could not be saved.");
      }
      const saved = await response.json() as AdminUser;
      const requiresReauthentication = dedicated && selectedAdmin.id === currentAdmin?.id
        && (Boolean(dedicatedAdminPassword) || selectedAdmin.email.trim().toLowerCase() !== currentAdminEmail.trim().toLowerCase());
      if (selectedAdmin.id === currentAdmin?.id) {
        setCurrentAdminName(saved.name);
        setCurrentAdminEmail(saved.email);
      }
      if (requiresReauthentication) {
        setDedicatedAdminPassword("");
        setAdminModal(null);
        toast.success("Admin account updated. Sign in again to continue.");
        await signOut();
        return;
      }
      await refreshAdminUsers();
      setSelectedAdmin({ ...saved, source: selectedAdmin.source });
      setDedicatedAdminPassword("");
      setAdminModal("view-permissions");
      toast.success("Admin access updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Admin permissions could not be saved.";
      setAdminUsersError(message);
      toast.error("Admin access was not updated.", { description: message });
    } finally {
      setAdminUserSaving(false);
    }
  };
  const deactivateDedicatedAdmin = async (admin: AdminUser) => {
    if (admin.source !== "admin-datas" || currentAdmin?.role !== "Super Admin" || adminUserSaving) return;
    if (admin.id === currentAdmin.id) {
      setAdminUsersError("You cannot deactivate the currently signed-in Super Admin.");
      return;
    }
    if (!window.confirm(`Deactivate ${admin.name} (${admin.email})?\nAccount ID: ${admin.id}\nThey will lose admin access and their current sessions will be invalidated.`)) return;
    setAdminUserSaving(true);
    setAdminUsersError("");
    try {
      const response = await apiFetch(`/api/admin/users/dedicated/${encodeURIComponent(admin.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(details?.error || "Dedicated admin account could not be deactivated.");
      }
      await refreshAdminUsers();
      toast.success("Dedicated admin account deactivated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Dedicated admin account could not be deactivated.";
      setAdminUsersError(message);
      toast.error("Admin account was not deactivated.", { description: message });
    } finally {
      setAdminUserSaving(false);
    }
  };
  const confirmDeleteAdmin = async () => {
    const target = deleteAdminTarget;
    if (!target || currentAdmin?.role !== "Super Admin" || target.role === "Super Admin"
      || target.id === currentAdmin.id || adminUserSaving) return;
    setAdminUserSaving(true);
    setDeleteAdminError("");
    try {
      await deleteAdminUserAndRefresh(true, async () => {
        const response = await apiFetch(
          `/api/admin/user-accounts/${encodeURIComponent(target.source)}/${encodeURIComponent(target.id)}`,
          { method: "DELETE" },
        );
        if (!response.ok) {
          const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
          throw new Error(details?.error || "Admin account could not be deleted.");
        }
      }, refreshAdminUsers);
      setDeleteAdminTarget(null);
      toast.success(target.source === "user-credentials"
        ? "Admin access removed. The customer account and its data were retained."
        : "Admin account deleted.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Admin account could not be deleted.";
      setDeleteAdminError(message);
      toast.error("Admin account was not deleted.", { description: message });
    } finally {
      setAdminUserSaving(false);
    }
  };
  const saveSocialLinks = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSocialSaving(true);
    setSocialError("");
    setSocialNotice("");
    try {
      setSocialLinks(await saveAdminSocialSettings(socialLinks));
      window.dispatchEvent(new Event("tribull-social-settings-updated"));
      setSocialNotice("Social links saved.");
      toast.success("Social links saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save social links.";
      setSocialError(message);
      toast.error("Social links were not saved.", { description: message });
    } finally {
      setSocialSaving(false);
    }
  };
  const saveGeneralSettingsForm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGeneralSettingsSaving(true);
    setGeneralSettingsError("");
    setGeneralSettingsNotice("");
    try {
      setGeneralSettings(await saveAdminGeneralSettings(generalSettings));
      setGeneralSettingsNotice("General settings saved.");
      toast.success("General settings saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save general settings.";
      setGeneralSettingsError(message);
      toast.error("General settings were not saved.", { description: message });
    } finally {
      setGeneralSettingsSaving(false);
    }
  };

  const renderScreen = () => {
    const section = permissionSectionForScreen(screen);
    if (!["account-settings", "help-center"].includes(screen) && !canView(section)) return <AdminPanel title="Access denied"><p role="alert">Your account does not have permission to view this section.</p></AdminPanel>;
    if (screen === "account-settings") return <AdminPanel title="Account Settings"><AdminAccountSettings name={currentAdminName} email={currentAdminEmail} onProfileUpdated={setCurrentAdminName} /></AdminPanel>;
    if (screen === "help-center") return <AdminPanel title="Help Center"><AdminHelpCenter /></AdminPanel>;
    if (["add-product", "edit-product"].includes(screen) && !canEdit("products")) return <AdminPanel title="Read-only access"><p role="alert">Your role can view products but cannot make changes.</p></AdminPanel>;
    if (screen === "dashboard") {
      const stats: { label: string; value: string; note: string; icon: Icon }[] = [
        { label: "Verified Sales", value: ordersError || ordersLoading ? "—" : `₹${dashboardMetrics.verifiedSales.toLocaleString("en-IN")}`, note: "Paid, non-test orders only", icon: DollarSign },
        { label: "Orders", value: ordersError || ordersLoading ? "—" : String(dashboardMetrics.orderCount), note: range, icon: ClipboardList },
        { label: "Products", value: productsError || productsLoading ? "—" : String(adminProducts.length), note: "Store catalog", icon: ShoppingBag },
        { label: "Customers with orders", value: ordersError || ordersLoading ? "—" : String(dashboardMetrics.customerCount), note: "Distinct order email addresses", icon: Users },
        { label: "Pending Orders", value: ordersError || ordersLoading ? "—" : String(dashboardMetrics.pendingOrders), note: "In selected period", icon: PackageOpen },
        { label: "Low Stock Products", value: productsError || productsLoading ? "—" : String(adminProducts.filter((product) => product.stock < 10).length), note: "Fewer than 10 units", icon: AlertTriangle },
      ];
      const bestSellerProducts = dashboardMetrics.bestSellers
        .map((seller) => adminProducts.find((product) => product.id === seller.id))
        .filter((product): product is AdminProduct => Boolean(product));
      return <>
        {(ordersError || productsError) && <p className="admin-data-warning" role="alert">{ordersError || productsError} Some dashboard values are unavailable until the data loads successfully.</p>}
        <section className="admin-stats-grid">{stats.map(({ label, value, note, icon: StatIcon }) => <div className="admin-stat-card" key={label}><div className="admin-stat-icon admin-stat-icon--teal"><StatIcon size={19} /></div><div className="admin-stat-label">{label}</div><strong>{value}</strong><span>{note}</span></div>)}</section>
        <section className="admin-panel">
          <SectionHeading title="Sales overview" />
          <p className="admin-data-caption">Revenue includes only paid orders and excludes test-mode and cancelled orders.</p>
          <div className="admin-sales-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboardMetrics.salesByDay} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <defs><linearGradient id="admin-sales-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#176b68" stopOpacity={0.2} /><stop offset="95%" stopColor="#176b68" stopOpacity={0.01} /></linearGradient></defs>
                <CartesianGrid stroke="#edf1f2" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: "#89989d", fontSize: 10 }} />
                <YAxis tickLine={false} axisLine={false} width={58} tick={{ fill: "#89989d", fontSize: 10 }} tickFormatter={(value: number) => `₹${value.toLocaleString("en-IN")}`} />
                <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Verified sales"]} />
                <Area type="monotone" dataKey="revenue" stroke="#176b68" strokeWidth={2} fill="url(#admin-sales-fill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="admin-panel"><SectionHeading title="Recent Orders" action="View all orders" onAction={() => navigate("orders")} />{ordersError ? <EmptyState title="Orders unavailable" message={ordersError} action="Retry" onAction={() => void refreshOrders()} /> : ordersLoading ? <p>Loading orders...</p> : <OrderTable orders={orders.slice(0, 5)} onSelect={setSelectedOrder} />}</section>
        <div className="admin-two-column">
          <section className="admin-panel"><SectionHeading title="Best Selling Products" action="View products" onAction={() => navigate("products")} />{bestSellerProducts.length ? <ProductTable products={bestSellerProducts} onSelect={openProduct} /> : <p className="admin-data-caption">No paid, non-test product sales are available for this period.</p>}</section>
          <section className="admin-panel"><SectionHeading title="Low Stock Products" action="View inventory" onAction={() => navigate("inventory")} />{productsError ? <p className="admin-data-caption">Inventory is unavailable until products load.</p> : adminProducts.filter((product) => product.stock < 10).map((product) => <div className="admin-low-stock-row" key={product.id}><img className="admin-real-product-thumb" src={product.image} alt="" /><div><strong>{product.name}</strong><span>{product.sku}</span></div><div className="admin-stock-count"><strong>{product.stock}</strong><span>units left</span></div></div>)}</section>
        </div>
      </>;
    }
    if (screen === "products") return <AdminPanel title="All Products" action={canEdit("products") ? "Add Product" : undefined} onAction={canEdit("products") ? () => navigate("add-product") : undefined}>
      {productsError ? <EmptyState title="Unable to load saved products" message={productsError} action="Retry" onAction={() => void refreshProducts()} /> : productsLoading ? <p>Loading saved products...</p> : <>
        <div className="admin-table-filters">
          <label>Category<select value={productCategoryFilter} onChange={(event) => { setProductCategoryFilter(event.target.value); setProductPage(1); }}><option>All categories</option>{Array.from(new Set(adminProducts.map((product) => product.mainCategory && product.subcategory ? `${product.mainCategory} / ${product.subcategory}` : product.category))).map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>Status<select value={productStatusFilter} onChange={(event) => { setProductStatusFilter(event.target.value); setProductPage(1); }}><option>All statuses</option><option>Active</option><option>Draft</option></select></label>
          <label>Stock<select value={productStockFilter} onChange={(event) => { setProductStockFilter(event.target.value); setProductPage(1); }}><option>All stock</option><option>In stock</option><option>Low stock</option><option>Out of stock</option></select></label>
          <label>Sort by<select value={productSort} onChange={(event) => { setProductSort(event.target.value); setProductPage(1); }}><option value="recent">Recently added</option><option value="name">Name</option><option value="price-ascending">Price: low to high</option><option value="price-descending">Price: high to low</option><option value="stock-ascending">Lowest stock</option></select></label>
        </div>
        {pagedProducts.totalItems ? <><ProductTable products={pagedProducts.items} onSelect={openProduct} onEdit={canEdit("products") ? editProduct : undefined} onDelete={canEdit("products") ? deleteSavedProduct : undefined} deletingProductId={deletingProductId} alignActionsRight /><PaginationControls page={pagedProducts.page} totalPages={pagedProducts.totalPages} totalItems={pagedProducts.totalItems} pageSize={10} onPageChange={setProductPage} /></> : <EmptyState title="No products match these filters." message="Try changing the search or product filters." />}
      </>}
    </AdminPanel>;
    if (screen === "best-selling" || screen === "new-arrivals") return <AdminPanel title={screen === "best-selling" ? "Best Selling" : "New Arrivals"}>
      {productsError ? <EmptyState title="Unable to load saved products" message={productsError} action="Retry" onAction={() => void refreshProducts()} /> : productsLoading ? <p>Loading saved products...</p> : <>
        <div className="admin-table-filters"><label>Search<input value={adminSearch} placeholder="Search products" onChange={(event) => { setAdminSearch(event.target.value); setProductPage(1); }} /></label><label>Sort by<select value={productSort} onChange={(event) => { setProductSort(event.target.value); setProductPage(1); }}><option value="recent">Recently added</option><option value="name">Name</option><option value="price-ascending">Price: low to high</option><option value="price-descending">Price: high to low</option></select></label></div>
        {pagedProducts.totalItems ? <><ProductTable products={pagedProducts.items} onSelect={openProduct} onEdit={canEdit("products") ? editProduct : undefined} onDelete={canEdit("products") ? deleteSavedProduct : undefined} deletingProductId={deletingProductId} alignActionsRight /><PaginationControls page={pagedProducts.page} totalPages={pagedProducts.totalPages} totalItems={pagedProducts.totalItems} pageSize={10} onPageChange={setProductPage} /></> : <EmptyState title={screen === "best-selling" ? "No best selling products found." : "No new arrival products found."} message="Edit a product to add it to this section." />}
      </>}
    </AdminPanel>;
    if (screen === "banners") return <BannerManagement categories={categoryHierarchy.main} categoriesLoading={categoryHierarchyLoading} />;
    if (screen === "videos") return <VideoManagement />;
    if (screen === "reviews") return <AdminPanel title="Customer Reviews" action="Refresh" onAction={() => void refreshReviews()}>
      <p className="admin-data-caption">Submitted reviews are stored in the database and shown on the storefront.</p>
      {reviewsError ? <EmptyState title="Unable to load reviews" message={reviewsError} action="Retry" onAction={() => void refreshReviews()} /> : reviewsLoading ? <p>Loading saved reviews...</p> : reviews.length ? (
        <div className="admin-review-list">
          {reviews.map((review) => (
            <article className="admin-review-item" key={review.id}>
              {review.photoUrl && <img className="admin-review-item__photo" src={apiUrl(review.photoUrl)} alt={`${review.productName} review`} loading="lazy" decoding="async" />}
              <div className="admin-review-item__body">
                <div className="admin-review-item__heading">
                  <strong>{review.customerName}</strong>
                  <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleString("en-IN")}</time>
                </div>
                <p className="admin-review-item__product">{review.productName} · {review.rating} / 5 stars</p>
                <p className="admin-review-item__comment">{review.comment}</p>
              </div>
              {canEdit("content") && <button className="admin-small-button" type="button" disabled={deletingReviewId === review.id} onClick={() => void deleteCustomerReview(review)}>{deletingReviewId === review.id ? "Deleting..." : "Delete"}</button>}
            </article>
          ))}
        </div>
      ) : <EmptyState title="No customer reviews yet." message="Reviews will appear here after customers submit them." />}
    </AdminPanel>;
    if (screen === "variants" || screen === "stock-alerts") {
      return <AdminOperations module={screen as OperationModule} canEdit={canEdit("products")} />;
    }
    if (screen === "returns" || screen === "shipping" || screen === "payments" || screen === "abandoned-carts") {
      return <AdminOperations module={screen as OperationModule} canEdit={canEdit("orders")} />;
    }
    if (["suppliers", "gst-tax", "activity-logs", "bulk-import-export", "backup-restore"].includes(screen)) {
      return <AdminOperations module={screen as OperationModule} canEdit={canEdit("settings")} />;
    }
    if (screen === "seo" || screen === "notifications") {
      return <AdminOperations module={screen as OperationModule} canEdit={canEdit("content")} />;
    }
    if (screen === "logo-update") return <SiteLogoManagement canEdit={canEdit("products")} />;
    if (screen === "add-product") return <AdminPanel title="Add Product"><AddProductForm productForm={productForm} setProductForm={setProductForm} hierarchy={categoryHierarchy} hierarchyLoading={categoryHierarchyLoading} hierarchyError={categoryHierarchyError} onRetryHierarchy={retryCategoryHierarchy} onSave={saveProduct} onCancel={() => { setPendingProductSideImages(Array(MAX_PRODUCT_SIDE_IMAGES).fill(null)); setPendingProductColorImages({}); navigate("products"); }} imageError={imageError} onImageChange={handleProductImageChange} savedNotice={savedNotice} productSaving={productSaving} discountOffers={discountOffers} pendingSideImages={pendingProductSideImages} onPendingSideImagesChange={setPendingProductSideImages} pendingColorImages={pendingProductColorImages} onPendingColorImagesChange={setPendingProductColorImages} /></AdminPanel>;
    if (screen === "customize-image") return <HomeFeatureImageManagement type="customize" canEdit={canEdit("products")} />;
    if (screen === "corporate-image") return <HomeFeatureImageManagement type="corporate" canEdit={canEdit("products")} />;
    if (screen === "edit-product") return <AdminPanel title="Edit Product">{editProductLoading ? <p>Loading product...</p> : editProductError ? <><p className="admin-image-error" role="alert">{editProductError}</p><button className="admin-secondary-button" type="button" onClick={() => navigate("products")}>Back to Products</button></> : <AddProductForm productForm={productForm} setProductForm={setProductForm} hierarchy={categoryHierarchy} hierarchyLoading={categoryHierarchyLoading} hierarchyError={categoryHierarchyError} onRetryHierarchy={retryCategoryHierarchy} onSave={saveProduct} onCancel={() => navigate("products")} imageError={imageError} onImageChange={handleProductImageChange} savedNotice={savedNotice} productSaving={productSaving} discountOffers={discountOffers} submitLabel="Save Changes" productId={productId} pendingSideImages={pendingProductSideImages} onPendingSideImagesChange={setPendingProductSideImages} pendingColorImages={pendingProductColorImages} onPendingColorImagesChange={setPendingProductColorImages} />}</AdminPanel>;
    if (screen === "categories") return <AdminPanel title="Categories"><CategoryManagement productCategories={categories} onSaveProductCategories={persistProductTypeCategoryList} productCategoriesLoading={productTypeCategoriesLoading} productCategoriesError={productTypeCategoriesLoadError} productCategoriesActionError={productTypeCategoriesActionError} onRetryProductCategories={() => setProductTypeCategoriesLoadVersion((version) => version + 1)} productCategoriesSaving={productTypeCategoriesSaving} hierarchy={categoryHierarchy} setHierarchy={setCategoryHierarchy} hierarchyLoading={categoryHierarchyLoading} hierarchyError={categoryHierarchyError} onRetryHierarchy={retryCategoryHierarchy} newCategory={newCategory} setNewCategory={setNewCategory} addCategory={addCategory} /></AdminPanel>;
    if (screen === "categories") return <AdminPanel title="Categories"><div className="admin-inline-form"><input value={newCategory} placeholder="New category name" onChange={(event) => setNewCategory(event.target.value)} /><button className="admin-primary-button" type="button" onClick={() => addCategory()}><Plus size={15} />Add category</button></div><div className="admin-chip-list">{categories.map((category) => <div className="admin-management-row" key={category.label}><strong>{category.label}</strong><button type="button" className="admin-small-button" onClick={() => setCategories((current) => current.filter((item) => item.label !== category.label))}>Delete</button></div>)}</div></AdminPanel>;
    if (screen === "inventory") return <AdminPanel title="Inventory">
      {productsError ? <EmptyState title="Inventory unavailable" message={productsError} action="Retry" onAction={() => void refreshProducts()} /> : productsLoading ? <p>Loading inventory...</p> : <>
        <div className="admin-table-filters">
          <label>Stock status<select value={productStockFilter} onChange={(event) => { setProductStockFilter(event.target.value); setProductPage(1); }}><option>All stock</option><option>In stock</option><option>Low stock</option><option>Out of stock</option></select></label>
          <label>Sort by<select value={productSort} onChange={(event) => { setProductSort(event.target.value); setProductPage(1); }}><option value="recent">Recently added</option><option value="name">Name</option><option value="stock-ascending">Lowest stock</option><option value="price-ascending">Price: low to high</option><option value="price-descending">Price: high to low</option></select></label>
        </div>
        {pagedProducts.totalItems ? <><ProductTable products={pagedProducts.items} onSelect={openProduct} onEdit={canEdit("products") ? editProduct : undefined} onAdjustStock={canEdit("products") ? (product) => { setInventoryAdjustmentProduct(product); setInventoryAdjustment(""); setInventoryAdjustmentError(""); } : undefined} alignActionsRight /><PaginationControls page={pagedProducts.page} totalPages={pagedProducts.totalPages} totalItems={pagedProducts.totalItems} pageSize={10} onPageChange={setProductPage} /></> : <EmptyState title="No inventory matches these filters." message="Try changing the search or stock filter." />}
        {inventoryAdjustmentProduct && <InventoryAdjustmentDialog product={inventoryAdjustmentProduct} adjustment={inventoryAdjustment} error={inventoryAdjustmentError} saving={inventoryAdjustmentSaving} onAdjustmentChange={setInventoryAdjustment} onClose={() => setInventoryAdjustmentProduct(null)} onSubmit={adjustInventory} />}
      </>}
    </AdminPanel>;
    if (screen.startsWith("orders")) return <AdminPanel title={activeNav?.label || "Orders"}>
      <div className="admin-table-filters">
        <label>Status<select value={screen === "orders" ? "All statuses" : screen.slice("orders-".length)} onChange={(event) => navigate(event.target.value === "All statuses" ? "orders" : `orders-${event.target.value}`)}><option>All statuses</option>{(["Pending", "Processing", "Shipped", "Delivered", "Cancelled"] as OrderStatus[]).map((status) => <option key={status} value={status.toLowerCase()}>{status}</option>)}</select></label>
        <label>Date placed<select value={orderDateFilter} onChange={(event) => { const value = event.target.value; if (value === "All time" || value === "Last 7 days" || value === "Last 30 days") { setOrderDateFilter(value); setOrderPage(1); } }}><option>All time</option><option>Last 7 days</option><option>Last 30 days</option></select></label>
      </div>
      {ordersLoading ? <p>Loading orders...</p> : ordersError ? <EmptyState title="Unable to load orders" message={ordersError} action="Retry" onAction={() => void refreshOrders()} /> : pagedOrders.totalItems ? <><OrderTable orders={pagedOrders.items} onSelect={setSelectedOrder} /><PaginationControls page={pagedOrders.page} totalPages={pagedOrders.totalPages} totalItems={pagedOrders.totalItems} pageSize={10} onPageChange={setOrderPage} /></> : <EmptyState title="No orders match these filters." message="Try changing the search, status or date range." />}
    </AdminPanel>;
    if (screen === "customers" || screen === "customer-details") return <AdminPanel title={screen === "customers" ? "Customers" : "Customer Details"}>
      {customersError ? <EmptyState title="Unable to load customers" message={customersError} action="Retry" onAction={() => void refreshCustomers()} /> : customersLoading ? <p>Loading customer records...</p> : selectedCustomer ? (() => {
        const customer = customers.find((item) => item.id === selectedCustomer);
        if (!customer) return <EmptyState title="Customer not found" message="This customer is not present in the current customer records." action="Back to customers" onAction={() => setSelectedCustomer(null)} />;
        const customerOrders = orders.filter((order) => order.customer.email.toLowerCase() === customer.email.toLowerCase());
        return <div className="admin-detail-card"><button type="button" className="admin-text-button" onClick={() => setSelectedCustomer(null)}>← All customers</button><div className="admin-detail-avatar">{customer.name.split(/\s+/).map((part) => part[0]).join("")}</div><h3>{customer.name}</h3><p>{customer.email} · {customer.mobile || "Phone not provided"}</p><p>{customer.orderCount} order{customer.orderCount === 1 ? "" : "s"} · Verified paid spend ₹{customer.verifiedSpend.toLocaleString("en-IN")}</p>{ordersError ? <p className="admin-image-error" role="alert">Order history is unavailable: {ordersError}</p> : ordersLoading ? <p>Loading order history...</p> : <OrderTable orders={customerOrders} onSelect={setSelectedOrder} />}</div>;
      })() : customers.length ? <><p className="admin-data-caption">Registered customer profiles from the protected customer collection. Order totals include only loaded orders; spend counts paid, non-test, non-cancelled orders.</p><div className="admin-table-scroll admin-customers-table-scroll"><table className="admin-table admin-customers-table"><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Orders</th><th>Verified Spend</th><th>Profile</th><th>Details</th></tr></thead><tbody>{pagedCustomers.items.map((customer) => <tr key={customer.id}><td><div className="admin-customer-name"><span className="admin-customer-list-avatar" aria-hidden="true">{customer.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2)}</span><strong>{customer.name}</strong></div></td><td>{customer.mobile || "—"}</td><td>{customer.email}</td><td>{customer.orderCount}</td><td><strong>₹{customer.verifiedSpend.toLocaleString("en-IN")}</strong></td><td>{customer.isProfileComplete ? "Complete" : "Incomplete"}</td><td><button className="admin-small-button" type="button" onClick={() => setSelectedCustomer(customer.id)}>View</button></td></tr>)}</tbody></table></div><PaginationControls page={pagedCustomers.page} totalPages={pagedCustomers.totalPages} totalItems={pagedCustomers.totalItems} pageSize={10} onPageChange={setCustomerPage} /></> : <EmptyState title="No customer records found" message="Registered customers will appear here after they create an account." />}
    </AdminPanel>;
    if (screen === "collections") return <CollectionManagement products={databaseProducts} productsLoading={productsLoading} productsError={productsError} onRefreshProducts={() => void refreshProducts()} />;
    if (screen === "moving-navbar") return <MovingNavbarManagement canEdit={canEdit("content")} />;
    if (screen === "discounts") return <OfferManagement kind="discount" />;
    if (screen === "coupons") return <OfferManagement kind="coupon" />;
    if (screen === "promotions") return <OfferManagement kind="promotion" />;
    if (screen === "social-media") return <AdminPanel title="Social Media">
      {socialLoading ? <p>Loading saved social links...</p> : <form className="admin-form admin-social-form" onSubmit={saveSocialLinks}>
        {(["facebook", "instagram", "pinterest", "whatsapp", "linkedin"] as const).map((key) => <label key={key}><span>{key.charAt(0).toUpperCase() + key.slice(1)} URL</span><input type="url" placeholder="https://" value={socialLinks[key]} disabled={Boolean(socialError) || socialSaving} onChange={(event) => setSocialLinks((current) => ({ ...current, [key]: event.target.value }))} /></label>)}
        {socialError && <><p className="admin-image-error" role="alert">{socialError}. Reload the saved values before editing.</p><button className="admin-secondary-button" type="button" onClick={() => setSettingsLoadVersion((version) => version + 1)}>Retry loading</button></>}
        <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={Boolean(socialError) || socialSaving}>{socialSaving ? "Saving..." : "Save Social Links"}</button></div>
        {socialNotice && <p className="admin-form-success" role="status">{socialNotice}</p>}
      </form>}
    </AdminPanel>;
    if (screen === "featured") return <AdminPanel title="Featured Products">
      {featuredLoading ? <p>Loading featured product selection...</p> : featuredError ? <><p className="admin-image-error" role="alert">{featuredError}</p><button className="admin-secondary-button" type="button" onClick={() => setSettingsLoadVersion((version) => version + 1)}>Retry loading</button></> : productsError ? <EmptyState title="Products unavailable" message={productsError} action="Retry" onAction={() => void refreshProducts()} /> : productsLoading ? <p>Loading products...</p> : <>
        <p className="admin-data-caption">Selected active products are shown in the storefront New Arrivals section in this order. Choose up to 24.</p>
        <div className="admin-featured-grid">{adminProducts.filter((product) => product.status === "Active").map((product) => <button type="button" disabled={featuredSaving || (!featured.includes(product.id) && featured.length >= 24)} className={`admin-featured-card ${featured.includes(product.id) ? "is-featured" : ""}`} key={product.id} onClick={() => void toggleFeatured(product.id)}><img src={product.image} alt="" /><strong>{product.name}</strong><span>{featured.includes(product.id) ? "Featured" : "Add to featured"}</span></button>)}</div>
        {featuredSaving && <p aria-live="polite">Saving featured selection...</p>}
      </>}
    </AdminPanel>;
    if (["analytics", "sales-reports", "product-reports"].includes(screen)) {
      if (analyticsLoading) return <AdminPanel title={activeNav?.label || "Analytics"}><p>Loading database-backed analytics...</p></AdminPanel>;
      if (analyticsError || !analyticsMetrics) return <AdminPanel title={activeNav?.label || "Analytics"}><EmptyState title="Analytics unavailable" message={analyticsError || "No analytics response was returned."} action="Retry" onAction={() => setAnalyticsLoadVersion((version) => version + 1)} /></AdminPanel>;
      if (screen === "sales-reports") return <AdminPanel title="Sales Reports">
        <ReportingRangeControl range={range} onChange={setRange} />
        <div className="admin-report-summary"><div><span>Verified sales</span><strong>₹{analyticsMetrics.verifiedSales.toLocaleString("en-IN")}</strong></div><div><span>Orders</span><strong>{analyticsMetrics.orderCount}</strong></div><div><span>Pending</span><strong>{analyticsMetrics.pendingOrders}</strong></div></div>
        <p className="admin-data-caption">Only paid, non-test, non-cancelled orders are included in verified sales. Reporting period: {range}.</p>
        <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Date</th><th>Orders</th><th>Verified sales</th></tr></thead><tbody>{analyticsMetrics.salesByDay.map((day) => <tr key={day.date}><td>{day.label}</td><td>{day.orders}</td><td><strong>₹{day.revenue.toLocaleString("en-IN")}</strong></td></tr>)}</tbody></table></div>
      </AdminPanel>;
      if (screen === "product-reports") return <AdminPanel title="Product Reports">
        <ReportingRangeControl range={range} onChange={setRange} />
        <p className="admin-data-caption">Best sellers are calculated from paid, non-test, non-cancelled order line items for {range}.</p>
        {analyticsMetrics.bestSellers.length ? <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Units sold</th><th>Verified revenue</th><th>Current stock</th></tr></thead><tbody>{analyticsMetrics.bestSellers.map((seller) => {
          const product = adminProducts.find((item) => item.id === seller.id);
          return <tr key={seller.id}><td><strong>{seller.name}</strong></td><td>{seller.quantity}</td><td><strong>₹{seller.revenue.toLocaleString("en-IN")}</strong></td><td>{product ? product.stock : "Product no longer in catalog"}</td></tr>;
        })}</tbody></table></div> : <EmptyState title="No verified product sales" message={`No paid product orders were recorded for ${range}.`} />}
      </AdminPanel>;
      return <AdminPanel title="Analytics">
          <ReportingRangeControl range={range} onChange={setRange} />
          <p className="admin-data-caption">Live order data · {range} · verified revenue excludes test and cancelled orders.</p>
        <section className="admin-stats-grid admin-report-stats"><div className="admin-stat-card"><div className="admin-stat-label">Verified sales</div><strong>₹{analyticsMetrics.verifiedSales.toLocaleString("en-IN")}</strong></div><div className="admin-stat-card"><div className="admin-stat-label">Orders</div><strong>{analyticsMetrics.orderCount}</strong></div><div className="admin-stat-card"><div className="admin-stat-label">Unique customers</div><strong>{analyticsMetrics.customerCount}</strong></div><div className="admin-stat-card"><div className="admin-stat-label">Pending orders</div><strong>{analyticsMetrics.pendingOrders}</strong></div></section>
        <SectionHeading title="Verified sales by day" />
        <div className="admin-sales-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={analyticsMetrics.salesByDay} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}><defs><linearGradient id="admin-report-sales-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#176b68" stopOpacity={0.2} /><stop offset="95%" stopColor="#176b68" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#edf1f2" vertical={false} /><XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: "#89989d", fontSize: 10 }} /><YAxis tickLine={false} axisLine={false} width={58} tick={{ fill: "#89989d", fontSize: 10 }} tickFormatter={(value: number) => `₹${value.toLocaleString("en-IN")}`} /><Tooltip formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Verified sales"]} /><Area type="monotone" dataKey="revenue" stroke="#176b68" strokeWidth={2} fill="url(#admin-report-sales-fill)" /></AreaChart></ResponsiveContainer></div>
      </AdminPanel>;
    }
    if (screen === "general-settings") return <AdminPanel title="General Settings">
      {generalSettingsLoading ? <p>Loading saved settings...</p> : <form className="admin-form" onSubmit={saveGeneralSettingsForm}>
        <label><span>Store name</span><input required maxLength={80} value={generalSettings.storeName} disabled={Boolean(generalSettingsError) || generalSettingsSaving} onChange={(event) => setGeneralSettings((current) => ({ ...current, storeName: event.target.value }))} /></label>
        <label><span>Store email</span><input type="email" maxLength={254} placeholder="Not configured" value={generalSettings.email} disabled={Boolean(generalSettingsError) || generalSettingsSaving} onChange={(event) => setGeneralSettings((current) => ({ ...current, email: event.target.value }))} /></label>
        <label><span>Store phone</span><input type="tel" maxLength={30} placeholder="Not configured" value={generalSettings.phone} disabled={Boolean(generalSettingsError) || generalSettingsSaving} onChange={(event) => setGeneralSettings((current) => ({ ...current, phone: event.target.value }))} /></label>
        <label><span>Currency</span><select value={generalSettings.currency} disabled><option value="INR">INR (₹)</option></select></label>
        {generalSettingsError && <><p className="admin-image-error" role="alert">{generalSettingsError}. Reload the saved values before editing.</p><button className="admin-secondary-button" type="button" onClick={() => setSettingsLoadVersion((version) => version + 1)}>Retry loading</button></>}
        <button className="admin-primary-button" type="submit" disabled={Boolean(generalSettingsError) || generalSettingsSaving}>{generalSettingsSaving ? "Saving..." : "Save Settings"}</button>
        {generalSettingsNotice && <p className="admin-form-success" role="status">{generalSettingsNotice}</p>}
      </form>}
    </AdminPanel>;
    if (screen === "admin-users") return <AdminPanel title="Admin Users" action={canManageAdmins && grantableRoles.length ? "+ Grant Customer Admin Access" : undefined} onAction={canManageAdmins && grantableRoles.length ? () => { setAdminUsersError(""); setAdminModal("add"); } : undefined}>
      <p className="admin-data-caption">{currentAdmin?.role === "Super Admin" ? "Admin records from customer accounts and the dedicated Super Admin account collection." : "Admin access is managed through existing customer accounts."} Credentials remain managed by authentication.</p>
      {currentAdmin?.role === "Super Admin" && <button className="admin-primary-button" type="button" disabled={adminUserSaving} onClick={() => {
        setAdminUsersError("");
        setPermissionDraft(defaultRolePermissions.Admin);
        setShowDedicatedAdminPassword(false);
        setAdminModal("create-dedicated");
      }}>Create Admin Account</button>}
      {adminUsersError && <><p className="admin-image-error" role="alert">{adminUsersError}</p><button className="admin-secondary-button" type="button" disabled={adminUsersLoading} onClick={() => void refreshAdminUsers()}>Retry loading admins</button></>}
      {adminUsersLoading ? <p role="status">Loading admin users...</p> : adminUsers.length ? <div className="admin-admin-list">{adminUsers.map((group) => <section className="admin-management-row" key={group.email}>
        <div><strong>{group.email}</strong>{group.records.length > 1 && <span role="status">Email appears in both account collections. Records are shown separately; no account was changed.</span>}{group.records.map((admin) => <div key={`${admin.source}:${admin.id}`}><span>{admin.name} · {admin.role}</span><span>{admin.source === "admin-datas" ? "Dedicated admin collection" : "Customer account admin"}</span><span>Account ID: {admin.id}</span><span>Permissions: {summarizeAdminPermissions(admin.permissions)}</span></div>)}</div>
        <div className="admin-admin-actions">{group.records.map((admin) => <div key={`${admin.source}:${admin.id}`}>
          <StatusPill status={admin.status} />
          <button className="admin-small-button" type="button" onClick={() => openPermissions({ ...admin, email: group.email }, "view-permissions")}>View {admin.source === "admin-datas" ? "Dedicated Admin" : "Admin"} Permissions</button>
          {admin.source === "user-credentials" && canManageAdmins && (currentAdmin?.role === "Super Admin" || (admin.role !== "Super Admin" && admin.id !== currentAdmin?.id)) && <button className="admin-small-button" type="button" onClick={() => openPermissions({ ...admin, email: group.email }, "edit-permissions")}>Manage Access</button>}
          {admin.source === "admin-datas" && currentAdmin?.role === "Super Admin" && <><button className="admin-small-button" type="button" disabled={adminUserSaving} onClick={() => openPermissions({ ...admin, email: group.email }, "edit-permissions")}>Edit Dedicated Admin</button>{admin.id !== currentAdmin.id && admin.status !== "Inactive" && <button className="admin-small-button" type="button" disabled={adminUserSaving} onClick={() => void deactivateDedicatedAdmin({ ...admin, email: group.email })}>Deactivate</button>}</>}
          {currentAdmin?.role === "Super Admin" && admin.role !== "Super Admin" && admin.id !== currentAdmin.id && <button className="admin-small-button" type="button" disabled={adminUserSaving} onClick={() => { setDeleteAdminError(""); setDeleteAdminTarget({ ...admin, email: group.email }); }}>Delete</button>}
        </div>)}</div>
      </section>)}</div> : !adminUsersError && <EmptyState title="No admin users found." message="Grant access to an existing customer account or create a dedicated admin account." />}
      {adminModal && <div className="admin-modal-backdrop" onClick={closeAdminModal}><div className="admin-modal admin-admin-modal" onClick={(event) => event.stopPropagation()}><button type="button" className="admin-modal-close" disabled={adminUserSaving} onClick={closeAdminModal}><X size={17} /></button>{adminUsersError && <p className="admin-image-error" role="alert">{adminUsersError}</p>}
        {adminModal === "add" ? <><h2>Grant Admin Access</h2><form className="admin-form admin-admin-form" onSubmit={saveAdmin}>
          <label><span>Existing customer email</span><input required type="email" maxLength={254} value={adminForm.email} disabled={adminUserSaving} onChange={(event) => setAdminForm({ ...adminForm, email: event.target.value })} /></label>
          <label><span>Role</span><select value={adminForm.role} disabled={adminUserSaving} onChange={(event) => setAdminForm({ ...adminForm, role: event.target.value as AdminRoleTitle })}>{grantableRoles.map((role) => <option key={role}>{role}</option>)}</select></label>
          <label><span>Status</span><select value={adminForm.status} disabled={adminUserSaving} onChange={(event) => setAdminForm({ ...adminForm, status: event.target.value as "Active" | "Inactive" })}><option>Active</option><option>Inactive</option></select></label>
          <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={adminUserSaving}>{adminUserSaving ? "Saving..." : "Grant Access"}</button><button className="admin-secondary-button" type="button" disabled={adminUserSaving} onClick={() => setAdminModal(null)}>Cancel</button></div>
        </form></> : adminModal === "create-dedicated" ? <><h2>Create Admin Account</h2><p className="admin-data-caption">Creates a separate password-based account in the dedicated admin collection. Email must not belong to an existing customer or admin.</p><form className="admin-form admin-admin-form" onSubmit={saveDedicatedAdmin}>
          <label><span>Full name</span><input required minLength={2} maxLength={80} autoComplete="name" value={dedicatedAdminForm.name} disabled={adminUserSaving} onChange={(event) => setDedicatedAdminForm({ ...dedicatedAdminForm, name: event.target.value })} /></label>
          <label><span>Email</span><input required type="email" maxLength={254} autoComplete="email" value={dedicatedAdminForm.email} disabled={adminUserSaving} onChange={(event) => setDedicatedAdminForm({ ...dedicatedAdminForm, email: event.target.value })} /></label>
          <label><span>Password (12–72 UTF-8 bytes)</span><div className="admin-password-wrap"><input required type={showDedicatedAdminPassword ? "text" : "password"} minLength={12} maxLength={72} autoComplete="new-password" value={dedicatedAdminForm.password} disabled={adminUserSaving} onChange={(event) => setDedicatedAdminForm({ ...dedicatedAdminForm, password: event.target.value })} /><button type="button" disabled={adminUserSaving} aria-label={showDedicatedAdminPassword ? "Hide password" : "Show password"} onClick={() => setShowDedicatedAdminPassword((shown) => !shown)}>{showDedicatedAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
          <label><span>Role</span><select required value={dedicatedAdminForm.role} disabled={adminUserSaving} onChange={(event) => { const role = event.target.value as AdminRoleTitle; setDedicatedAdminForm({ ...dedicatedAdminForm, role }); setPermissionDraft(defaultRolePermissions[role]); }}>{grantableRoles.map((role) => <option key={role}>{role}</option>)}</select></label>
          <label><span>Status</span><select required value={dedicatedAdminForm.status} disabled={adminUserSaving} onChange={(event) => setDedicatedAdminForm({ ...dedicatedAdminForm, status: event.target.value as "Active" | "Inactive" })}><option>Active</option><option>Inactive</option></select></label>
          <div><strong>Permissions</strong>{dedicatedAdminForm.role === "Super Admin" && <p className="admin-data-caption">Super Admin accounts always have full permissions.</p>}<div className="admin-permission-table"><div className="admin-permission-row admin-permission-row--header"><strong>Permission</strong><strong>View</strong><strong>Edit</strong></div>{permissionSections.map(({ key, label }) => <div className="admin-permission-row" key={`dedicated-${key}`}><span>{label}</span><input aria-label={`${label} view permission`} type="checkbox" checked={permissionDraft[key].view} disabled={adminUserSaving || !dedicatedAdminRolePermissions[key].view || dedicatedAdminForm.role === "Super Admin"} onChange={(event) => setPermissionDraft((current) => ({ ...current, [key]: { view: event.target.checked, edit: event.target.checked && current[key].edit } }))} /><input aria-label={`${label} edit permission`} type="checkbox" checked={permissionDraft[key].edit} disabled={adminUserSaving || !dedicatedAdminRolePermissions[key].edit || dedicatedAdminForm.role === "Super Admin"} onChange={(event) => setPermissionDraft((current) => ({ ...current, [key]: { view: current[key].view || event.target.checked, edit: event.target.checked } }))} /></div>)}</div></div>
          <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled={adminUserSaving}>{adminUserSaving ? "Creating..." : "Create Account"}</button><button className="admin-secondary-button" type="button" disabled={adminUserSaving} onClick={closeAdminModal}>Cancel</button></div>
        </form></> : selectedAdmin && <><h2>{adminModal === "view-permissions" ? "Admin Permissions" : "Manage Admin Access"}</h2><p className="admin-permission-owner">{selectedAdmin.name} · {selectedAdmin.email}</p>
          {adminModal === "edit-permissions" && <div className="admin-form admin-admin-form">{selectedAdmin.source === "admin-datas" && <><label><span>Full name</span><input required minLength={2} maxLength={80} value={selectedAdmin.name} disabled={adminUserSaving} onChange={(event) => setSelectedAdmin({ ...selectedAdmin, name: event.target.value })} /></label><label><span>Email</span><input required type="email" maxLength={254} value={selectedAdmin.email} disabled={adminUserSaving} onChange={(event) => setSelectedAdmin({ ...selectedAdmin, email: event.target.value })} /></label><label><span>New password (optional, 12–72 UTF-8 bytes)</span><input type="password" autoComplete="new-password" placeholder="Leave blank to keep current password" value={dedicatedAdminPassword} disabled={adminUserSaving} onChange={(event) => setDedicatedAdminPassword(event.target.value)} /></label></>}<label><span>Role</span><select value={adminEditRole} disabled={adminUserSaving || (selectedAdmin.source === "admin-datas" && selectedAdmin.id === currentAdmin?.id)} onChange={(event) => { const role = event.target.value as AdminRoleTitle; setAdminEditRole(role); setPermissionDraft(defaultRolePermissions[role]); }}>{grantableRoles.includes(adminEditRole) ? grantableRoles.map((role) => <option key={role}>{role}</option>) : <option>{adminEditRole}</option>}</select></label><label><span>Status</span><select value={adminEditStatus} disabled={adminUserSaving || (selectedAdmin.source === "admin-datas" && selectedAdmin.id === currentAdmin?.id)} onChange={(event) => setAdminEditStatus(event.target.value as AdminUser["status"])}><option>Active</option><option>Inactive</option></select></label></div>}
          <div className="admin-permission-table"><div className="admin-permission-row admin-permission-row--header"><strong>Permission</strong><strong>View</strong><strong>Edit</strong></div>{permissionSections.map(({ key, label }) => <div className="admin-permission-row" key={key}><span>{label}</span><input aria-label={`${label} view permission`} type="checkbox" checked={permissionDraft[key].view} disabled={adminModal === "view-permissions" || adminUserSaving || (selectedAdmin.source === "admin-datas" && selectedAdmin.id === currentAdmin?.id)} onChange={(event) => setPermissionDraft((current) => ({ ...current, [key]: { view: event.target.checked, edit: event.target.checked && current[key].edit } }))} /><input aria-label={`${label} edit permission`} type="checkbox" checked={permissionDraft[key].edit} disabled={adminModal === "view-permissions" || adminUserSaving || (selectedAdmin.source === "admin-datas" && selectedAdmin.id === currentAdmin?.id)} onChange={(event) => setPermissionDraft((current) => ({ ...current, [key]: { view: current[key].view || event.target.checked, edit: event.target.checked } }))} /></div>)}</div>
          {adminModal === "edit-permissions" && <div className="admin-form-actions"><button className="admin-primary-button" type="button" disabled={adminUserSaving} onClick={() => void savePermissions()}>{adminUserSaving ? "Saving..." : "Save Access"}</button><button className="admin-secondary-button" type="button" disabled={adminUserSaving} onClick={closeAdminModal}>Cancel</button></div>}
        </>}
      </div></div>}
      {deleteAdminTarget && <div className="admin-modal-backdrop" onClick={() => { if (!adminUserSaving) { setDeleteAdminTarget(null); setDeleteAdminError(""); } }}>
        <div className="admin-modal admin-admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-admin-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="admin-modal-close" aria-label="Close delete confirmation" disabled={adminUserSaving} onClick={() => { setDeleteAdminTarget(null); setDeleteAdminError(""); }}><X size={17} /></button>
          <h2 id="delete-admin-title">Delete Admin Account?</h2>
          <p className="admin-permission-owner">{deleteAdminTarget.name} · {deleteAdminTarget.email}</p>
          <p>This action is permanent and may affect account-related records. Orders, customer profiles, and other related records will not be deleted.</p>
          {deleteAdminTarget.source === "user-credentials" && <p className="admin-data-caption">This account also belongs to a customer. Only its admin access and sessions will be removed; customer sign-in and data will remain.</p>}
          {deleteAdminError && <p className="admin-image-error" role="alert">{deleteAdminError}</p>}
          <div className="admin-form-actions">
            <button className="admin-secondary-button" type="button" disabled={adminUserSaving} onClick={() => { setDeleteAdminTarget(null); setDeleteAdminError(""); }}>Cancel</button>
            <button className="admin-primary-button" type="button" disabled={adminUserSaving} onClick={() => void confirmDeleteAdmin()}>{adminUserSaving ? "Deleting..." : "Delete Account"}</button>
          </div>
        </div>
      </div>}
    </AdminPanel>;
    return null;
  };

  if (identityLoading) return <main className="admin-content" aria-live="polite"><p>Checking admin access...</p></main>;
  if (!currentAdmin || identityError) return <main className="admin-content"><AdminPanel title="Admin access required"><p className="admin-image-error" role="alert">{identityError || "Sign in with an authorized admin account."}</p></AdminPanel></main>;

  return <div className={`admin-shell ${collapsed ? "admin-shell--collapsed" : ""} ${!canEdit(permissionSectionForScreen(screen)) && !["admin-users", "account-settings", "help-center"].includes(screen) ? "admin-shell--read-only" : ""}`}>
    <aside className={`admin-sidebar ${mobileOpen ? "admin-sidebar--open" : ""}`}>
      <div className="admin-brand"><div className="admin-brand-mark">T</div><div className="admin-brand-copy"><strong>TRIBULL</strong><span>Admin</span></div><button className="admin-icon-button admin-sidebar-close" type="button" aria-label="Close menu" onClick={() => setMobileOpen(false)}><X size={18} /></button></div>
      <div className="admin-store-switcher"><div className="admin-store-icon"><Store size={17} /></div><div><strong>Tribull Store</strong><span>Online store</span></div><ChevronDown size={15} /></div>
      <nav className="admin-navigation" aria-label="Admin navigation">{navigation.map((section) => {
        const items = section.items.filter(({ screen: itemScreen }) => (["account-settings", "help-center"].includes(itemScreen) || canView(permissionSectionForScreen(itemScreen))) && (!["add-product", "customize-image", "corporate-image"].includes(itemScreen) || canEdit("products")));
        return items.length ? <div className="admin-nav-section" key={section.label}><p>{section.label}</p>{items.map(({ label, icon: NavIcon, screen: itemScreen }) => <button className={`admin-nav-item ${screen === itemScreen ? "admin-nav-item--active" : ""}`} type="button" key={`${section.label}-${label}`} onClick={() => navigate(itemScreen)} title={collapsed ? label : undefined}><NavIcon size={17} /><span>{label}</span></button>)}</div> : null;
      })}</nav>
      <button className="admin-sidebar-help" type="button" onClick={() => navigate("help-center")}><LifeBuoy size={18} /><div><strong>Need a hand?</strong><span>Visit help center</span></div><ChevronRight size={14} /></button><button className="admin-collapse-button" type="button" onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}<span>{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span></button>
    </aside>
    {mobileOpen && <button className="admin-drawer-overlay" type="button" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
    <div className="admin-main-wrap">
      <header className="admin-topbar"><button className="admin-icon-button admin-mobile-menu" type="button" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu size={21} /></button><div className="admin-topbar-context"><span>{currentAdmin.role}</span><ChevronRight size={14} /><strong>{activeNav?.label || "Dashboard"}</strong></div><label className="admin-search"><Search size={17} /><input aria-label="Search dashboard" placeholder="Search orders and products..." value={adminSearch} onChange={(event) => { setAdminSearch(event.target.value); setProductPage(1); setOrderPage(1); }} /><kbd>⌘ K</kbd></label><div className="admin-topbar-actions"><button className="admin-icon-button admin-notification-button" type="button" aria-label={`Notifications${unreadOrderNotificationCount ? `, ${unreadOrderNotificationCount} unread` : ""}`} title={orderNotificationLoadError || "Order notifications"} onClick={() => navigate("notifications")}><Bell size={19} />{unreadOrderNotificationCount > 0 && <span className="admin-notification-count">{unreadOrderNotificationCount > 99 ? "99+" : unreadOrderNotificationCount}</span>}</button><div className="admin-profile-wrap"><button className="admin-profile-button" type="button" onClick={() => setProfileOpen(!profileOpen)}><span className="admin-avatar">{currentAdminName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><span className="admin-profile-name">{currentAdminName}</span><ChevronDown size={15} /></button>{profileOpen && <div className="admin-profile-menu"><strong>{currentAdminName}</strong><span>{currentAdminEmail}</span><span>{currentAdmin.role}</span><button type="button" onClick={() => navigate("account-settings")}><UserRound size={15} /> Account settings</button><button type="button" onClick={() => navigate("help-center")}><LifeBuoy size={15} /> Help center</button><button type="button" disabled={signOutLoading} onClick={() => void signOut()}>{signOutLoading ? "Signing out..." : "Sign out"}</button></div>}</div></div></header>
      <main className="admin-content">
        <div className="admin-page-intro">
          <div><p className="admin-eyebrow">Tribull Store Admin</p><h1>{activeNav?.label || "Dashboard"}</h1><p>Manage your store, catalog, orders, and customers.</p></div>
          {screen === "dashboard" && <div className="admin-range-control"><SlidersHorizontal size={16} /><select value={range} onChange={(event) => setRange(event.target.value)} aria-label="Dashboard date range"><option>Today</option><option>Yesterday</option><option>Last 7 days</option><option>Last 30 days</option></select><ChevronDown size={15} /></div>}
        </div>
        {renderScreen()}
        {screen === "products" && isProductEditorOpen && <div className="admin-modal-backdrop admin-product-edit-backdrop" onClick={closeProductEditor}>
          <section className="admin-modal admin-product-edit-modal" role="dialog" aria-modal="true" aria-labelledby="admin-product-edit-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="admin-modal-close" aria-label="Close editor" onClick={closeProductEditor}><X size={17} /></button>
            <h2 id="admin-product-edit-title">Edit Product</h2>
            {editProductLoading ? <p>Loading product...</p> : editProductError && !editingProduct ? <>
              <p className="admin-image-error" role="alert">Unable to load product details. Please try again.</p>
              <div className="admin-form-actions">{editingProductTarget && <button className="admin-primary-button" type="button" onClick={() => void editProduct(editingProductTarget)}>Retry</button>}<button className="admin-secondary-button" type="button" onClick={closeProductEditor}>Close</button></div>
            </> : editingProduct && <AddProductForm productForm={editingProductForm} setProductForm={setEditingProductForm} hierarchy={categoryHierarchy} hierarchyLoading={categoryHierarchyLoading} hierarchyError={categoryHierarchyError} onSave={saveEditedProduct} onCancel={closeProductEditor} imageError={imageError} onImageChange={(event) => handleProductImageChange(event, setEditingProductForm)} savedNotice={editProductError} productSaving={productSaving} submitLabel="Save Changes" productId={editingProduct.id} pendingSideImages={pendingProductSideImages} onPendingSideImagesChange={setPendingProductSideImages} pendingColorImages={pendingProductColorImages} onPendingColorImagesChange={setPendingProductColorImages} />}
          </section>
        </div>}
        {selectedProduct && <div className="admin-modal-backdrop" onClick={() => setSelectedProduct(null)}>
          <div className="admin-modal" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="admin-modal-close" onClick={() => setSelectedProduct(null)}><X size={17} /></button>
            <img src={selectedProduct.image} alt={selectedProduct.name} /><h2>{selectedProduct.name}</h2>
            <p>{selectedProduct.mainCategory && selectedProduct.subcategory ? `${selectedProduct.mainCategory} · ${selectedProduct.subcategory}` : selectedProduct.category} · ₹{selectedProduct.price.toLocaleString("en-IN")}</p>
            <StatusPill status={selectedProduct.stock < 10 ? "Low stock" : selectedProduct.status} />
            {selectedProduct.mainCategoryId && <div className="admin-form">
              <label><span>Main Category</span><select disabled={categoryHierarchyLoading || Boolean(categoryHierarchyError)} value={editingProductCategory} onChange={(event) => { const value = event.target.value; setEditingProductCategory(value); setEditingProductSubcategory(categoryHierarchy.subcategories[value]?.[0]?.value || ""); }}>{categoryHierarchy.main.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></label>
              <label><span>Subcategory / Industry</span><select disabled={categoryHierarchyLoading || Boolean(categoryHierarchyError)} value={editingProductSubcategory} onChange={(event) => setEditingProductSubcategory(event.target.value)}>{(categoryHierarchy.subcategories[editingProductCategory] || []).map((subcategory) => <option key={subcategory.value} value={subcategory.value}>{subcategory.label}</option>)}</select></label>
              {(productUpdateError || categoryHierarchyError) && <p className="admin-image-error" role="alert">{productUpdateError || categoryHierarchyError}</p>}
              <div className="admin-form-actions"><button type="button" className="admin-primary-button" disabled={categoryHierarchyLoading || Boolean(categoryHierarchyError)} onClick={() => void saveProductCategory()}>Save Category</button></div>
            </div>}
          </div>
        </div>}
        {selectedOrder && <div className="admin-modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="admin-modal admin-order-detail-modal" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="admin-modal-close" onClick={() => setSelectedOrder(null)}><X size={17} /></button>
            <h2>{selectedOrder.id}</h2>
            <p><strong>{selectedOrder.customer.name}</strong><br />{selectedOrder.customer.email} · {selectedOrder.customer.phone}</p>
            <p>{selectedOrder.shippingAddress.address}, {selectedOrder.shippingAddress.apartment}, {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state} {selectedOrder.shippingAddress.pinCode}, {selectedOrder.shippingAddress.country}</p>
            <div className="admin-order-detail-items">
              {selectedOrder.items.map((item, index) => {
                const designUrl = item.customization?.hasDesign
                  ? `/api/orders/${encodeURIComponent(selectedOrder.id)}/custom-designs/${index}`
                  : undefined;
                return (
                  <div key={`${item.id}-${index}`} className="admin-order-detail-item">
                    <img src={item.image} alt={item.name} />
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.variant || "Standard"} · {item.quantity} × ₹{item.price.toLocaleString("en-IN")}</small>
                      {item.customization && (
                        <>
                          <small>{item.customization.specifications || `Artwork: ${item.customization.designFileName}`}</small>
                          {designUrl && (
                            <>
                              <a className="admin-order-design-preview" href={designUrl} target="_blank" rel="noopener noreferrer">
                                <img src={designUrl} alt={`Uploaded design: ${item.customization.designFileName}`} loading="lazy" />
                                <span>View uploaded design</span>
                              </a>
                              <a className="admin-small-button admin-order-design-download" href={`${designUrl}?download=1`} download={item.customization.designFileName}>
                                <Download size={13} /> Download design
                              </a>
                            </>
                          )}
                        </>
                      )}
                    </span>
                    <strong>₹{item.lineTotal.toLocaleString("en-IN")}</strong>
                  </div>
                );
              })}
            </div>
            <p>Subtotal: ₹{selectedOrder.subtotal.toLocaleString("en-IN")}<br />Shipping: ₹{selectedOrder.shipping.toLocaleString("en-IN")}<br />Discount: ₹{selectedOrder.discount.toLocaleString("en-IN")}<br /><strong>Total: ₹{selectedOrder.total.toLocaleString("en-IN")}</strong></p>
            <p>Payment: {getCheckoutPaymentLabel(selectedOrder.payment.method)} ({selectedOrder.payment.status})</p>
            <label>Order status<select value={selectedOrder.status} onChange={(event) => void updateOrder(selectedOrder.id, event.target.value as OrderStatus)}><option>Pending</option><option>Processing</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option></select></label>
            <StatusPill status={selectedOrder.status} /><p>{new Date(selectedOrder.createdAt).toLocaleString("en-IN")}</p>
          </div>
        </div>}
        <footer className="admin-footer"><span><strong>TRIBULL</strong> <em>© 2026 Tribull Store</em></span><div><a href="#admin-help">Help</a><a href="#admin-privacy">Privacy</a><span>Admin Dashboard · v1.0.0</span></div></footer>
      </main>
    </div>
  </div>;
}
