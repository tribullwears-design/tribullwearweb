import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Barcode, Bell, Download, PackageCheck, Plus, RefreshCw, Truck } from "lucide-react";
import { apiFetch } from "../lib/api";

export type OperationModule =
  | "variants"
  | "stock-alerts"
  | "returns"
  | "shipping"
  | "payments"
  | "abandoned-carts"
  | "seo"
  | "notifications"
  | "suppliers"
  | "gst-tax"
  | "activity-logs"
  | "bulk-import-export"
  | "backup-restore";

type OperationRecord = {
  id: string;
  module: OperationModule;
  title: string;
  reference: string;
  status: string;
  details: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
  updatedAt: string;
};

type TrackedCart = {
  id: string;
  items: Array<{ productId: string; name?: string; quantity: number; variant?: string }>;
  customer?: { name: string; email: string };
  createdAt: string;
  lastActivityAt: string;
};

type OrderNotification = {
  id: string;
  orderId: string;
  customerName: string;
  total: number;
  paymentMethod: string;
  createdAt: string;
  isRead: boolean;
};

type CatalogProduct = {
  id: string;
  name: string;
  image: string;
  price: number;
  stock: number;
  sizes: string[];
  colors: string[];
  status: "Active" | "Draft";
};

type StoredProduct = CatalogProduct & {
  description: string;
  compareAt: number | null;
  mainCategoryId: string;
  subcategoryId: string;
};

type AdminOrder = {
  id: string;
  customer: { name: string; email: string; phone: string };
  items: Array<{ name: string; quantity: number; variant?: string }>;
  total: number;
  shipping: number;
  payment: { method: string; status: string };
  status: string;
  createdAt: string;
};

type FieldDefinition = { key: string; label: string; required?: boolean; input?: "product" | "order" | "number" | "url"; options?: string[] };

const moduleLabels: Record<OperationModule, { title: string; subtitle: string; statuses: string[]; fields: FieldDefinition[]; noun: string }> = {
  variants: {
    title: "Product Variants",
    subtitle: "Use catalog sizes and colors to assign a SKU and barcode to each variant.",
    statuses: ["Active", "Draft", "Out of stock"],
    fields: [
      { key: "productId", label: "Product", required: true, input: "product" },
      { key: "sku", label: "SKU", required: true },
      { key: "barcode", label: "Barcode" },
    ],
    noun: "variant",
  },
  "stock-alerts": {
    title: "Stock Alerts",
    subtitle: "Live alerts from the product inventory. Out of stock is 0; low stock is fewer than 10 units.",
    statuses: [],
    fields: [],
    noun: "alert",
  },
  returns: {
    title: "Returns & Exchanges",
    subtitle: "Log customer requests against an existing order and track their resolution.",
    statuses: ["Requested", "Approved", "Rejected", "Received", "Refunded", "Exchanged"],
    fields: [
      { key: "orderId", label: "Order", required: true, input: "order" },
      { key: "customer", label: "Customer", required: true },
      { key: "type", label: "Request type", required: true, options: ["Return", "Size exchange"] },
      { key: "requestedSize", label: "Requested exchange size" },
      { key: "reason", label: "Reason", required: true },
    ],
    noun: "return request",
  },
  shipping: {
    title: "Shipping Management",
    subtitle: "View real orders and maintain courier, tracking and shipping-charge records.",
    statuses: ["Pending", "Packed", "Dispatched", "In transit", "Delivered", "Returned"],
    fields: [
      { key: "orderId", label: "Order", required: true, input: "order" },
      { key: "courier", label: "Courier", required: true },
      { key: "trackingId", label: "Tracking ID", required: true },
      { key: "shippingCharge", label: "Shipping charge (₹)", input: "number" },
    ],
    noun: "shipment record",
  },
  payments: {
    title: "Payments & Refunds",
    subtitle: "Payment status is read from orders. Log refund requests here; this does not issue a gateway refund.",
    statuses: ["Refund requested", "Refund approved", "Refunded", "Rejected"],
    fields: [
      { key: "orderId", label: "Order", required: true, input: "order" },
      { key: "paymentId", label: "Payment ID" },
      { key: "method", label: "Payment method" },
      { key: "refundAmount", label: "Refund amount (₹)", required: true, input: "number" },
      { key: "reason", label: "Refund reason", required: true },
    ],
    noun: "refund request",
  },
  "abandoned-carts": {
    title: "Abandoned Carts",
    subtitle: "Carts appear here after one hour without activity and are automatically deleted after 30 days.",
    statuses: [],
    fields: [],
    noun: "cart",
  },
  seo: {
    title: "SEO Management",
    subtitle: "Save SEO metadata against products in the catalog.",
    statuses: ["Draft", "Published", "Needs review"],
    fields: [
      { key: "productId", label: "Product", required: true, input: "product" },
      { key: "metaTitle", label: "Meta title", required: true },
      { key: "metaDescription", label: "Meta description", required: true },
      { key: "canonicalUrl", label: "Canonical URL", input: "url" },
    ],
    noun: "SEO record",
  },
  notifications: {
    title: "Notification Management",
    subtitle: "New paid orders appear here as in-app admin alerts.",
    statuses: [],
    fields: [],
    noun: "order notification",
  },
  suppliers: {
    title: "Supplier Management",
    subtitle: "Maintain supplier contacts, GST details, addresses and payment terms.",
    statuses: ["Active", "Inactive", "On hold"],
    fields: [
      { key: "contactName", label: "Supplier name", required: true },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone", required: true },
      { key: "gstNumber", label: "GSTIN" },
      { key: "address", label: "Address" },
      { key: "paymentTerms", label: "Payment terms" },
    ],
    noun: "supplier",
  },
  "gst-tax": {
    title: "GST & Tax Management",
    subtitle: "Configure tax names, rates, HSN codes and effective dates.",
    statuses: ["Active", "Inactive"],
    fields: [
      { key: "taxName", label: "Tax name", required: true },
      { key: "taxRate", label: "Tax rate (%)", required: true, input: "number" },
      { key: "hsnCode", label: "HSN / SAC code" },
      { key: "gstIn", label: "GSTIN" },
      { key: "state", label: "State" },
      { key: "effectiveFrom", label: "Effective from" },
    ],
    noun: "tax rule",
  },
  "activity-logs": {
    title: "Activity Logs",
    subtitle: "Review administrator actions recorded in the admin operation log.",
    statuses: ["Created", "Updated", "Deleted", "Signed in", "Exported"],
    fields: [],
    noun: "activity",
  },
  "bulk-import-export": {
    title: "Bulk Import / Export",
    subtitle: "Move product catalog records in and out of the store using CSV files.",
    statuses: ["Completed", "Failed", "Pending"],
    fields: [],
    noun: "import",
  },
  "backup-restore": {
    title: "Backup & Restore",
    subtitle: "Download a MongoDB collection snapshot or restore an approved backup file.",
    statuses: ["Completed", "Failed", "Scheduled"],
    fields: [],
    noun: "backup",
  },
};

function getErrorMessage(payload: unknown, fallback: string) {
  return payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
    ? payload.error
    : fallback;
}

function formatCurrency(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"' && quoted && text[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value);
      if (row.some((item) => item !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  row.push(value);
  if (row.some((item) => item !== "")) rows.push(row);
  if (!rows.length) return [];
  const headers = rows[0].map((header) => header.trim());
  return rows.slice(1).map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index]?.trim() || ""])));
}

function getRecordTitle(module: OperationModule, metadata: Record<string, string | number | boolean>) {
  switch (module) {
    case "variants": return `${metadata.productName || metadata.productId} · ${metadata.size} / ${metadata.color}`;
    case "returns": return `Return · ${metadata.orderId}`;
    case "shipping": return `Shipment · ${metadata.orderId}`;
    case "payments": return `Refund · ${metadata.orderId}`;
    case "seo": return `SEO · ${metadata.productName || metadata.productId}`;
    case "notifications": return String(metadata.template || "Notification");
    default: return "Record";
  }
}

export default function AdminOperations({ module, canEdit }: { module: OperationModule; canEdit: boolean }) {
  const config = moduleLabels[module];
  const [records, setRecords] = useState<OperationRecord[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<TrackedCart[]>([]);
  const [orderNotifications, setOrderNotifications] = useState<OrderNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OperationRecord | null>(null);
  const [status, setStatus] = useState(config.statuses[0] || "");
  const [details, setDetails] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});

  const resetForm = () => {
    setEditing(null);
    setStatus(moduleLabels[module].statuses[0] || "");
    setDetails("");
    setValues({});
    setFormOpen(false);
  };

  const load = async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const requests: Promise<Response>[] = [];
      if (module === "notifications") {
        requests.push(apiFetch("/api/admin/order-notifications", { cache: "no-store" }));
      } else if (module === "abandoned-carts") {
        requests.push(apiFetch("/api/admin/abandoned-carts", { cache: "no-store" }, 60_000));
      } else if (module !== "stock-alerts") {
        requests.push(apiFetch(`/api/admin/operations/${module}`, { cache: "no-store" }));
      }
      if (["variants", "stock-alerts", "seo", "abandoned-carts"].includes(module)) {
        const productEndpoint = module === "abandoned-carts" ? "/api/products" : "/api/admin/products";
        requests.push(apiFetch(productEndpoint, { cache: "no-store" }, module === "abandoned-carts" ? 60_000 : undefined));
      }
      if (["returns", "shipping", "payments"].includes(module)) {
        requests.push(apiFetch("/api/orders", { cache: "no-store" }));
      }
      const responses = await Promise.all(requests);
      const payloads = await Promise.all(responses.map(async (response) => ({
        response,
        payload: await response.json().catch(() => undefined) as unknown,
      })));
      const failed = payloads.find(({ response }) => !response.ok);
      if (failed) throw new Error(getErrorMessage(failed.payload, "Unable to load admin data."));

      if (module === "notifications") {
        const data = payloads[0].payload as { notifications: OrderNotification[]; unreadCount: number };
        setOrderNotifications(data.notifications);
        setUnreadNotificationCount(data.unreadCount);
        setRecords([]);
        setProducts([]);
        setOrders([]);
        setAbandonedCarts([]);
        return;
      }

      if (module === "abandoned-carts") {
        setAbandonedCarts(payloads[0].payload as TrackedCart[]);
        setProducts(payloads[1].payload as CatalogProduct[]);
        setRecords([]);
        setOrders([]);
        return;
      }

      let index = 0;
      if (module !== "stock-alerts") {
        setRecords(payloads[index].payload as OperationRecord[]);
        index += 1;
      } else {
        setRecords([]);
      }
      if (["variants", "stock-alerts", "seo"].includes(module)) {
        setProducts(payloads[index].payload as CatalogProduct[]);
        index += 1;
      } else {
        setProducts([]);
      }
      if (["returns", "shipping", "payments"].includes(module)) {
        setOrders(payloads[index].payload as AdminOrder[]);
      } else {
        setOrders([]);
      }
      setAbandonedCarts([]);
      setOrderNotifications([]);
      setUnreadNotificationCount(0);
    } catch (cause) {
      const message = cause instanceof Error && cause.name === "AbortError"
        ? "Loading took too long. Check your connection and refresh the cart list."
        : cause instanceof Error ? cause.message : "Unable to load admin data.";
      setError(message);
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  useEffect(() => {
    resetForm();
    void load();
    if (module !== "notifications") return;
    const timer = window.setInterval(() => void load(true), 15_000);
    return () => window.clearInterval(timer);
  }, [module]);

  const variantRecords = useMemo(() => new Map(
    records.map((record) => [`${record.reference}|${record.metadata.size}|${record.metadata.color}`, record]),
  ), [records]);
  const lowStockProducts = products.filter((product) => product.status === "Active" && product.stock < 10);
  const selectedOrder = orders.find((order) => order.id === values.orderId);
  const selectedProduct = products.find((product) => product.id === values.productId);
  const orderOptions = orders.filter((order) => (
    module !== "shipping" || !["Delivered", "Cancelled"].includes(order.status)
  ));

  const startCreate = () => {
    setEditing(null);
    setStatus(config.statuses[0] || "");
    setDetails("");
    setValues({});
    setFormOpen(true);
  };

  const startEdit = (record: OperationRecord) => {
    setEditing(record);
    setStatus(record.status);
    setDetails(record.details);
    setValues(Object.fromEntries(Object.entries(record.metadata || {}).map(([key, value]) => [key, String(value)])));
    setFormOpen(true);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setError("");
    try {
      const metadata: Record<string, string | number | boolean> = {};
      for (const field of config.fields) {
        const value = values[field.key]?.trim() || "";
        if (field.input === "number" && value) {
          const number = Number(value);
          if (!Number.isFinite(number) || number < 0) throw new Error(`${field.label} must be a non-negative number.`);
          metadata[field.key] = number;
        } else if (value) {
          metadata[field.key] = value;
        }
      }
      if (selectedOrder && values.orderId) metadata.customerName = selectedOrder.customer.name;
      if (selectedProduct && values.productId) metadata.productName = selectedProduct.name;
      const title = getRecordTitle(module, metadata);
      const reference = String(metadata.orderId || metadata.productId || "");
      const response = await apiFetch(`/api/admin/operations/${module}${editing ? `/${encodeURIComponent(editing.id)}` : ""}`, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, reference, status, details, metadata }),
      });
      const payload = await response.json().catch(() => undefined);
      if (!response.ok) throw new Error(getErrorMessage(payload, `Unable to save ${config.noun}.`));
      resetForm();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Unable to save ${config.noun}.`);
    } finally {
      setSaving(false);
    }
  };

  const changeRecordStatus = async (record: OperationRecord, nextStatus: string) => {
    if (!canEdit) return;
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(`/api/admin/operations/${module}/${encodeURIComponent(record.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...record, status: nextStatus }),
      });
      const payload = await response.json().catch(() => undefined);
      if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to update status."));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update status.");
    } finally {
      setSaving(false);
    }
  };

  const adjustStock = async (product: CatalogProduct) => {
    if (!canEdit) return;
    const raw = window.prompt(`Add units to ${product.name} (current stock: ${product.stock})`, "10");
    if (raw === null) return;
    const adjustment = Number(raw);
    if (!Number.isSafeInteger(adjustment) || adjustment <= 0) {
      setError("Enter a positive whole number of units to restock.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(`/api/products/${encodeURIComponent(product.id)}/inventory`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adjustment }),
      });
      const payload = await response.json().catch(() => undefined);
      if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to update inventory."));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update inventory.");
    } finally {
      setSaving(false);
    }
  };

  const exportProductsCsv = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch("/api/admin/products", { cache: "no-store" });
      const payload = await response.json().catch(() => []);
      if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to export products."));
      const productsToExport = payload as StoredProduct[];
      const headers = ["name", "description", "price", "compareAt", "image", "stock", "sizes", "colors", "status", "mainCategoryId", "subcategoryId"];
      const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
      const lines = [
        headers.join(","),
        ...productsToExport.map((product) => headers.map((header) => {
          const value = header === "sizes" || header === "colors"
            ? (product as unknown as Record<string, unknown>)[header] instanceof Array
              ? ((product as unknown as Record<string, unknown>)[header] as string[]).join("|")
              : ""
            : (product as unknown as Record<string, unknown>)[header];
          return escape(value);
        }).join(",")),
      ];
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `tribull-products-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to export products.");
    } finally {
      setSaving(false);
    }
  };

  const importProductsCsv = async (file: File | undefined) => {
    if (!file) return;
    setSaving(true);
    setError("");
    try {
      const rows = parseCsv(await file.text());
      if (!rows.length) throw new Error("The CSV file contains no product rows.");
      let imported = 0;
      for (const row of rows) {
        const price = Number(row.price);
        const stock = Number(row.stock);
        const compareAt = row.compareAt ? Number(row.compareAt) : null;
        if (!row.name || !row.image || !row.mainCategoryId || !row.subcategoryId || !Number.isFinite(price) || !Number.isFinite(stock)) {
          throw new Error(`Row "${row.name || "unnamed"}" is missing required product fields.`);
        }
        const response = await apiFetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: row.name,
            description: row.description || "",
            price,
            compareAt,
            image: row.image,
            stock,
            sizes: (row.sizes || "").split("|").map((item) => item.trim()).filter(Boolean),
            colors: (row.colors || "").split("|").map((item) => item.trim()).filter(Boolean),
            status: row.status === "Draft" ? "Draft" : "Active",
            mainCategoryId: row.mainCategoryId,
            subcategoryId: row.subcategoryId,
          }),
        });
        const payload = await response.json().catch(() => undefined);
        if (!response.ok) throw new Error(getErrorMessage(payload, `Unable to import "${row.name}".`));
        imported += 1;
      }
      await load();
      setError("");
      window.alert(`${imported} product${imported === 1 ? "" : "s"} imported.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to import products.");
    } finally {
      setSaving(false);
    }
  };

  const exportBackup = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch("/api/admin/backup/export", { cache: "no-store" });
      if (!response.ok) throw new Error(getErrorMessage(await response.json().catch(() => undefined), "Unable to export backup."));
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `tribull-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to export backup.");
    } finally {
      setSaving(false);
    }
  };

  const restoreBackup = async (file: File | undefined) => {
    if (!file) return;
    if (!window.confirm("Restore this backup? Existing data in the allowed backup collections will be replaced.")) return;
    setSaving(true);
    setError("");
    try {
      const payload = JSON.parse(await file.text()) as unknown;
      const response = await apiFetch("/api/admin/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => undefined);
      if (!response.ok) throw new Error(getErrorMessage(result, "Unable to restore backup."));
      const restored = result as { collectionCount: number; recordCount: number };
      await load();
      window.alert(`Backup restored: ${restored.collectionCount} collections, ${restored.recordCount} records.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to restore backup.");
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (record: OperationRecord) => {
    if (!canEdit || !window.confirm(`Delete "${record.title}"?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(`/api/admin/operations/${module}/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      const payload = await response.json().catch(() => undefined);
      if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to delete record."));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete record.");
    } finally {
      setSaving(false);
    }
  };

  const markNotificationRead = async (id?: string) => {
    setSaving(true);
    setError("");
    try {
      const endpoint = id
        ? `/api/admin/order-notifications/${encodeURIComponent(id)}/read`
        : "/api/admin/order-notifications/read-all";
      const response = await apiFetch(endpoint, { method: "POST" });
      const payload = await response.json().catch(() => undefined);
      if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to mark notifications as read."));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to mark notifications as read.");
    } finally {
      setSaving(false);
    }
  };

  const renderForm = () => (
    <form className="admin-operation-form" onSubmit={(event) => void save(event)}>
      {config.fields.map((field) => (
        <label key={field.key}>
          {field.label}
          {field.input === "product" ? (
            <select required={field.required} value={values[field.key] || ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value, size: "", color: "" }))}>
              <option value="">Select a product</option>
              {products.map((product) => <option value={product.id} key={product.id}>{product.name}</option>)}
            </select>
          ) : field.input === "order" ? (
            <select required={field.required} value={values[field.key] || ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}>
              <option value="">Select an order</option>
              {orderOptions.map((order) => <option value={order.id} key={order.id}>{order.id} · {order.customer.name} · {formatCurrency(order.total)}</option>)}
            </select>
          ) : field.options ? (
            <select required={field.required} value={values[field.key] || ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}>
              <option value="">Select {field.label.toLowerCase()}</option>
              {field.options.map((option) => <option key={option}>{option}</option>)}
            </select>
          ) : (
            <input
              type={field.input === "number" ? "number" : field.input === "url" ? "url" : "text"}
              min={field.input === "number" ? "0" : undefined}
              maxLength={field.key === "metaTitle" ? 70 : field.key === "metaDescription" ? 180 : undefined}
              required={field.required}
              value={values[field.key] || ""}
              onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
            />
          )}
        </label>
      ))}
      {module === "variants" && selectedProduct && (
        <>
          <label>Available size<select required value={values.size || ""} onChange={(event) => setValues((current) => ({ ...current, size: event.target.value }))}><option value="">Select size</option>{selectedProduct.sizes.map((size) => <option key={size}>{size}</option>)}</select></label>
          <label>Available color<select required value={values.color || ""} onChange={(event) => setValues((current) => ({ ...current, color: event.target.value }))}><option value="">Select color</option>{selectedProduct.colors.map((color) => <option key={color}>{color}</option>)}</select></label>
        </>
      )}
      {module === "variants" && (
        <label>Variant state<select value={status} onChange={(event) => setStatus(event.target.value)}>{config.statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      )}
      {module !== "variants" && (
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>{config.statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      )}
      {module === "returns" && (
        <label className="admin-operation-form__details">Staff notes<textarea rows={3} value={details} onChange={(event) => setDetails(event.target.value)} /></label>
      )}
      {module === "notifications" && (
        <label className="admin-operation-form__details">Template content<textarea rows={5} required value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Write the message template. Use {customerName} or {orderId} for placeholders." /></label>
      )}
      {module === "seo" && (
        <label className="admin-operation-form__details">Internal notes<textarea rows={2} value={details} onChange={(event) => setDetails(event.target.value)} /></label>
      )}
      {module === "shipping" && (
        <label className="admin-operation-form__details">Shipping notes<textarea rows={2} value={details} onChange={(event) => setDetails(event.target.value)} /></label>
      )}
      {module === "payments" && (
        <label className="admin-operation-form__details">Internal refund notes<textarea rows={2} value={details} onChange={(event) => setDetails(event.target.value)} /></label>
      )}
      <div className="admin-operation-form__actions">
        <button type="submit" className="admin-primary-button" disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : `Save ${config.noun}`}</button>
        <button type="button" className="admin-secondary-button" onClick={resetForm} disabled={saving}>Cancel</button>
      </div>
    </form>
  );

  const renderRecordActions = (record: OperationRecord) => canEdit && (
    <div className="admin-operation-record__actions">
      {module !== "variants" && module !== "seo" && module !== "notifications" && (
        <select aria-label={`Update status for ${record.title}`} value={record.status} disabled={saving} onChange={(event) => void changeRecordStatus(record, event.target.value)}>
          {config.statuses.map((item) => <option key={item}>{item}</option>)}
        </select>
      )}
      <button type="button" className="admin-small-button" onClick={() => startEdit(record)}>Edit</button>
      <button type="button" className="admin-small-button" disabled={saving} onClick={() => void deleteRecord(record)}>Delete</button>
    </div>
  );

  const renderRecordList = () => records.length ? (
    <div className="admin-operation-list">
      {records.map((record) => (
        <article className="admin-operation-record" key={record.id}>
          <div className="admin-operation-record__heading">
            <div><strong>{record.title}</strong>{record.reference && <span>{record.reference}</span>}</div>
            <span className={`admin-status admin-status--${record.status.toLowerCase().replaceAll(" ", "-")}`}>{record.status}</span>
          </div>
          {module === "variants" && (
            <div className="admin-operation-variant-codes">
              <span><Barcode size={14} /> SKU <strong>{String(record.metadata.sku || "—")}</strong></span>
              <span>Barcode <strong>{String(record.metadata.barcode || "—")}</strong></span>
            </div>
          )}
          {module === "shipping" && (
            <div className="admin-operation-variant-codes">
              <span><Truck size={14} /> {String(record.metadata.courier || "Courier not set")}</span>
              <span>Tracking <strong>{String(record.metadata.trackingId || "—")}</strong></span>
              <span>Charge <strong>{formatCurrency(Number(record.metadata.shippingCharge || 0))}</strong></span>
            </div>
          )}
          {module === "payments" && (
            <div className="admin-operation-variant-codes">
              <span>Refund amount <strong>{formatCurrency(Number(record.metadata.refundAmount || 0))}</strong></span>
              {record.metadata.paymentId && <span>Payment ID <strong>{String(record.metadata.paymentId)}</strong></span>}
            </div>
          )}
          {module === "seo" && (
            <div className="admin-operation-seo">
              <strong>{String(record.metadata.metaTitle || "")}</strong>
              <p>{String(record.metadata.metaDescription || "")}</p>
              {record.metadata.canonicalUrl && <a href={String(record.metadata.canonicalUrl)} target="_blank" rel="noreferrer">{String(record.metadata.canonicalUrl)}</a>}
            </div>
          )}
          {module === "notifications" && record.details && <p className="admin-operation-message-preview">{record.details}</p>}
          {module === "returns" && (
            <div className="admin-operation-variant-codes">
              <span>{String(record.metadata.customerName || record.metadata.customer || "")}</span>
              <span>{String(record.metadata.type || "Return")} {record.metadata.requestedSize ? `· Exchange to ${record.metadata.requestedSize}` : ""}</span>
              <span>{String(record.metadata.reason || "")}</span>
            </div>
          )}
          {record.details && !["notifications", "seo", "returns"].includes(module) && <p>{record.details}</p>}
          <div className="admin-operation-record__footer">
            <time dateTime={record.updatedAt}>Updated {new Date(record.updatedAt).toLocaleString("en-IN")}</time>
            {renderRecordActions(record)}
          </div>
        </article>
      ))}
    </div>
  ) : (
    <div className="admin-empty-state"><strong>No {config.noun}s yet.</strong><span>Add one to start tracking {config.title.toLowerCase()}.</span></div>
  );

  const renderModuleContent = () => {
    if (module === "bulk-import-export") {
      return (
        <div className="admin-operation-list">
          <article className="admin-operation-record">
            <div className="admin-operation-record__heading"><div><strong>Export product catalog</strong><span>Download all saved catalog records as CSV.</span></div></div>
            <div className="admin-operation-record__footer"><span>CSV template includes category IDs, sizes and colors.</span><button type="button" className="admin-primary-button" disabled={saving} onClick={() => void exportProductsCsv()}><Download size={14} />Export CSV</button></div>
          </article>
          <article className="admin-operation-record">
            <div className="admin-operation-record__heading"><div><strong>Import product catalog</strong><span>Create products from a CSV file. Existing products are not updated.</span></div></div>
            <label className="admin-operation-form">CSV file<input type="file" accept=".csv,text/csv" disabled={saving} onChange={(event) => void importProductsCsv(event.target.files?.[0])} /></label>
            <p>Required columns: name, description, price, compareAt, image, stock, sizes, colors, status, mainCategoryId, subcategoryId.</p>
          </article>
        </div>
      );
    }

    if (module === "backup-restore") {
      return (
        <div className="admin-operation-list">
          <article className="admin-operation-record">
            <div className="admin-operation-record__heading"><div><strong>Create backup</strong><span>Download approved application collections as a JSON snapshot.</span></div></div>
            <div className="admin-operation-record__footer"><span>Passwords and account session collections are excluded.</span><button type="button" className="admin-primary-button" disabled={saving} onClick={() => void exportBackup()}><Download size={14} />Download backup</button></div>
          </article>
          <article className="admin-operation-record">
            <div className="admin-operation-record__heading"><div><strong>Restore backup</strong><span>Replace matching collection data with a previously downloaded snapshot.</span></div></div>
            <label className="admin-operation-form">Backup JSON<input type="file" accept=".json,application/json" disabled={saving} onChange={(event) => void restoreBackup(event.target.files?.[0])} /></label>
          </article>
        </div>
      );
    }

    if (module === "stock-alerts") {
      return (
        <>
          <div className="admin-stock-alert-summary">
            <div><AlertTriangle size={17} /><strong>{lowStockProducts.filter((product) => product.stock > 0).length}</strong><span>Low stock</span></div>
            <div><PackageCheck size={17} /><strong>{lowStockProducts.filter((product) => product.stock === 0).length}</strong><span>Out of stock</span></div>
          </div>
          {products.length === 0 ? <div className="admin-empty-state"><strong>No catalog products found.</strong><span>Add products before monitoring stock.</span></div> : lowStockProducts.length ? (
            <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>SKU</th><th>Available</th><th>Alert</th><th>Action</th></tr></thead><tbody>
              {lowStockProducts.map((product) => <tr key={product.id}><td><div className="admin-product-name"><img className="admin-real-product-thumb" src={product.image} alt="" /><strong>{product.name}</strong></div></td><td>{product.id}</td><td>{product.stock}</td><td><span className={`admin-status ${product.stock === 0 ? "admin-status--out-of-stock" : "admin-status--low-stock"}`}>{product.stock === 0 ? "Out of stock" : "Low stock"}</span></td><td>{canEdit && <button className="admin-small-button" type="button" disabled={saving} onClick={() => void adjustStock(product)}>Restock</button>}</td></tr>)}
            </tbody></table></div>
          ) : <div className="admin-empty-state"><strong>Inventory is healthy.</strong><span>All active products have at least 10 units.</span></div>}
        </>
      );
    }

    if (module === "variants") {
      const existing = records;
      return (
        <>
          <div className="admin-data-caption">Variant combinations use the product’s saved sizes and colors. SKU/barcode values are stored per product, size and color.</div>
          {products.length === 0 ? <div className="admin-empty-state"><strong>No products found.</strong><span>Create products with sizes and colors to manage their variants.</span></div> : (
            <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Size</th><th>Color</th><th>SKU</th><th>Barcode</th><th>State</th></tr></thead><tbody>
              {products.flatMap((product) => product.sizes.flatMap((size) => product.colors.map((color) => {
                const record = variantRecords.get(`${product.id}|${size}|${color}`);
                return <tr key={`${product.id}-${size}-${color}`}><td>{product.name}</td><td>{size}</td><td>{color}</td><td>{String(record?.metadata.sku || "Not set")}</td><td>{String(record?.metadata.barcode || "Not set")}</td><td>{record ? <span className="admin-status admin-status--active">{record.status}</span> : <span className="admin-status admin-status--pending">Needs SKU</span>}</td></tr>;
              })))}
            </tbody></table></div>
          )}
          {existing.length > 0 && <div className="admin-operation-record-list">{existing.map((record) => <div key={record.id}><span>{record.title}</span>{renderRecordActions(record)}</div>)}</div>}
        </>
      );
    }

    if (module === "shipping") {
      return (
        <>
          <h3 className="admin-operation-subheading">Recent orders</h3>
          {orders.length ? <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Order status</th><th>Shipping charge</th></tr></thead><tbody>
            {orders.slice(0, 25).map((order) => <tr key={order.id}><td><strong className="admin-order-id">{order.id}</strong></td><td>{order.customer.name}</td><td>{new Date(order.createdAt).toLocaleDateString("en-IN")}</td><td><span className={`admin-status admin-status--${order.status.toLowerCase()}`}>{order.status}</span></td><td>{formatCurrency(order.shipping)}</td></tr>)}
          </tbody></table></div> : <div className="admin-empty-state"><strong>No orders available.</strong><span>Shipment records can be added after an order is placed.</span></div>}
          <h3 className="admin-operation-subheading">Courier & tracking records</h3>
          {renderRecordList()}
        </>
      );
    }

    if (module === "payments") {
      return (
        <>
          <div className="admin-operation-notice">Refund requests are only recorded here. A refund is not sent to Razorpay or another payment provider from this screen.</div>
          <h3 className="admin-operation-subheading">Order payment status</h3>
          {orders.length ? <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Payment method</th><th>Payment status</th><th>Total</th></tr></thead><tbody>
            {orders.slice(0, 25).map((order) => <tr key={order.id}><td><strong className="admin-order-id">{order.id}</strong></td><td>{order.customer.name}</td><td>{order.payment.method}</td><td>{order.payment.status}</td><td>{formatCurrency(order.total)}</td></tr>)}
          </tbody></table></div> : <div className="admin-empty-state"><strong>No payments available.</strong><span>Payment information appears after customers place orders.</span></div>}
          <h3 className="admin-operation-subheading">Refund request log</h3>
          {renderRecordList()}
        </>
      );
    }

    if (module === "returns") {
      return (
        <>
          <div className="admin-operation-notice">Track return and exchange requests here. This log does not automatically change an order’s payment or inventory.</div>
          {renderRecordList()}
        </>
      );
    }

    if (module === "seo") {
      return (
        <>
          <div className="admin-operation-notice">SEO fields are saved in this admin module and linked to product IDs; storefront meta tags are not yet wired to these records.</div>
          <h3 className="admin-operation-subheading">Product catalog</h3>
          {products.length ? <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Catalog status</th><th>SEO metadata</th><th>Meta title</th></tr></thead><tbody>
            {products.map((product) => {
              const record = records.find((item) => item.reference === product.id);
              return <tr key={product.id}><td>{product.name}</td><td>{product.status}</td><td>{record ? record.status : "Not configured"}</td><td>{String(record?.metadata.metaTitle || "—")}</td></tr>;
            })}
          </tbody></table></div> : <div className="admin-empty-state"><strong>No products found.</strong><span>SEO metadata can be added after a product exists.</span></div>}
          {records.length > 0 && <><h3 className="admin-operation-subheading">Saved metadata</h3>{renderRecordList()}</>}
        </>
      );
    }

    if (module === "notifications") {
      return (
        <>
          <div className="admin-operation-notice"><Bell size={15} />Only successfully paid orders create in-app alerts. Notifications appear here and in the dashboard bell.</div>
          <div className="admin-notification-summary">
            <strong>{unreadNotificationCount}</strong><span>unread order alerts</span>
            {unreadNotificationCount > 0 && <button className="admin-secondary-button" type="button" disabled={saving} onClick={() => void markNotificationRead()}>Mark all read</button>}
          </div>
          {orderNotifications.length ? (
            <div className="admin-operation-list">
              {orderNotifications.map((notification) => (
                <article className={`admin-operation-record${notification.isRead ? "" : " admin-operation-record--unread"}`} key={notification.id}>
                  <div className="admin-operation-record__heading">
                    <div><strong>Paid order · {notification.orderId}</strong><span>{notification.customerName} · {new Date(notification.createdAt).toLocaleString("en-IN")}</span></div>
                    <strong>{formatCurrency(notification.total)}</strong>
                  </div>
                  <div className="admin-operation-record__footer">
                    <span>{notification.paymentMethod} · {notification.isRead ? "Read" : "Unread"}</span>
                    <div className="admin-operation-record__actions">
                      {!notification.isRead && <button type="button" className="admin-small-button" disabled={saving} onClick={() => void markNotificationRead(notification.id)}>Mark read</button>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : <div className="admin-empty-state"><strong>No paid order notifications yet.</strong><span>New alerts will appear here after a customer’s payment is confirmed.</span></div>}
        </>
      );
    }

    if (module === "suppliers" || module === "gst-tax" || module === "activity-logs") {
      return renderRecordList();
    }

    const productById = new Map(products.map((product) => [product.id, product]));
    return abandonedCarts.length ? (
      <div className="admin-abandoned-cart-list">
        {abandonedCarts.map((cart) => {
          const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
          const knownItems = cart.items.map((item) => ({
            ...item,
            product: productById.get(item.productId),
          }));
          const cartValue = knownItems.reduce((sum, item) => sum + (item.product?.price || 0) * item.quantity, 0);
          return (
            <article className="admin-abandoned-cart" key={cart.id}>
              <div className="admin-operation-record__heading">
                <div>
                  <strong>{cart.customer?.name || "Guest customer"}</strong>
                  <span>{cart.customer?.email || "Anonymous cart"} · Last active {new Date(cart.lastActivityAt).toLocaleString("en-IN")}</span>
                </div>
                <span className="admin-status admin-status--pending">Abandoned</span>
              </div>
              <div className="admin-abandoned-cart__items">
                {knownItems.map((item, index) => (
                  <div key={`${item.productId}-${index}`}>
                    {item.product?.image && <img src={item.product.image} alt="" />}
                    <span><strong>{item.product?.name || item.name || item.productId}</strong>{item.variant && <small>{item.variant}</small>}</span>
                    <span>× {item.quantity}</span>
                  </div>
                ))}
              </div>
              <div className="admin-operation-record__footer">
                <span>{itemCount} item{itemCount === 1 ? "" : "s"} · Estimated total {cartValue ? formatCurrency(cartValue) : "—"}</span>
                {cart.customer?.email && <a className="admin-small-button" href={`mailto:${encodeURIComponent(cart.customer.email)}?subject=${encodeURIComponent("Your Tribull cart")}`}>Email customer</a>}
              </div>
            </article>
          );
        })}
      </div>
    ) : (
      <div className="admin-empty-state"><strong>No abandoned carts yet.</strong><span>Cart snapshots appear here after one hour without activity.</span></div>
    );
  };

  const showAddButton = canEdit && config.fields.length > 0;
  const actionLabel = module === "variants" ? "Add SKU / barcode" : module === "shipping" ? "Add tracking" : module === "payments" ? "Log refund request" : `New ${config.noun}`;

  return (
    <section className="admin-panel admin-workspace-panel">
      <div className="admin-section-heading">
        <div>
          <h2>{config.title}</h2>
          <p className="admin-data-caption">{config.subtitle}</p>
        </div>
        <div className="admin-operation-actions">
          <button type="button" className="admin-secondary-button" onClick={() => void load()} disabled={loading}><RefreshCw size={14} />Refresh</button>
          {showAddButton && !formOpen && <button type="button" className="admin-primary-button" onClick={startCreate}><Plus size={14} />{actionLabel}</button>}
        </div>
      </div>
      {error && <p className="admin-image-error" role="alert">{error}</p>}
      {loading ? <p role="status">Loading {config.title.toLowerCase()}...</p> : (
        <>
          {formOpen && canEdit && renderForm()}
          {renderModuleContent()}
        </>
      )}
    </section>
  );
}
