import { useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { apiFetch } from "../lib/api";

export type OperationModule =
  | "variants"
  | "stock-alerts"
  | "returns"
  | "shipping"
  | "payments"
  | "abandoned-carts"
  | "seo"
  | "notifications";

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

const moduleLabels: Record<OperationModule, { title: string; subtitle: string; statuses: string[]; fields: string[] }> = {
  variants: {
    title: "Product Variants",
    subtitle: "Manage size, color, SKU, barcode and variant availability.",
    statuses: ["Active", "Draft", "Out of stock"],
    fields: ["Size", "Color", "SKU", "Barcode"],
  },
  "stock-alerts": {
    title: "Stock Alerts",
    subtitle: "Track low-stock and out-of-stock alerts.",
    statuses: ["Active", "Resolved", "Critical"],
    fields: ["Product", "Current stock", "Alert threshold"],
  },
  returns: {
    title: "Returns & Exchanges",
    subtitle: "Process return requests and size exchanges.",
    statuses: ["Requested", "Approved", "Rejected", "Received", "Refunded", "Exchanged"],
    fields: ["Order ID", "Customer", "Type", "Requested size"],
  },
  shipping: {
    title: "Shipping Management",
    subtitle: "Manage courier assignments, tracking and shipping charges.",
    statuses: ["Pending", "Packed", "Dispatched", "In transit", "Delivered", "Returned"],
    fields: ["Order ID", "Courier", "Tracking ID", "Shipping charge"],
  },
  payments: {
    title: "Payment Management",
    subtitle: "Review payment state and process refunds.",
    statuses: ["Pending", "Paid", "Failed", "Refund requested", "Refunded", "Partially refunded"],
    fields: ["Order ID", "Payment ID", "Method", "Refund amount"],
  },
  "abandoned-carts": {
    title: "Abandoned Carts",
    subtitle: "Follow up with customers who left items in their cart.",
    statuses: ["New", "Contacted", "Recovered", "Closed"],
    fields: ["Customer", "Email", "Phone", "Cart value", "Products"],
  },
  seo: {
    title: "SEO Management",
    subtitle: "Maintain product SEO titles and meta descriptions.",
    statuses: ["Draft", "Published", "Needs review"],
    fields: ["Product ID", "Meta title", "Meta description", "Canonical URL"],
  },
  notifications: {
    title: "Notification Management",
    subtitle: "Manage order emails and customer notifications.",
    statuses: ["Draft", "Scheduled", "Sent", "Failed", "Paused"],
    fields: ["Channel", "Audience", "Template", "Send time"],
  },
};

export default function AdminOperations({ module, canEdit }: { module: OperationModule; canEdit: boolean }) {
  const config = moduleLabels[module];
  const [records, setRecords] = useState<OperationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<OperationRecord | null>(null);
  const [form, setForm] = useState({ title: "", reference: "", status: config.statuses[0], details: "", metadata: {} as Record<string, string | number | boolean> });
  const [metadata, setMetadata] = useState<Record<string, string>>(() =>
    Object.fromEntries(config.fields.map((field) => [field, ""])),
  );

  useEffect(() => {
    setEditing(null);
    setForm({ title: "", reference: "", status: moduleLabels[module].statuses[0], details: "", metadata: {} });
    setMetadata(Object.fromEntries(moduleLabels[module].fields.map((field) => [field, ""])));
  }, [module]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch(`/api/admin/operations/${module}`, { cache: "no-store" });
      const payload = await response.json().catch(() => undefined) as OperationRecord[] | { error?: string } | undefined;
      if (!response.ok) throw new Error(!Array.isArray(payload) ? payload?.error || "Unable to load records." : "Unable to load records.");
      setRecords(Array.isArray(payload) ? payload : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [module]);

  const openCreate = () => {
    setEditing(null);
    setForm({ title: "", reference: "", status: config.statuses[0], details: "", metadata: {} });
    setMetadata(Object.fromEntries(config.fields.map((field) => [field, ""])));
  };

  const openEdit = (record: OperationRecord) => {
    setEditing(record);
    setForm({ title: record.title, reference: record.reference, status: record.status, details: record.details, metadata: record.metadata || {} });
    setMetadata(Object.fromEntries(config.fields.map((field) => [field, String(record.metadata?.[field] ?? "")])));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setError("");
    try {
      const normalizedMetadata: Record<string, string | number | boolean> = {};
      for (const [key, value] of Object.entries(metadata)) {
        if (value.trim()) normalizedMetadata[key] = value.trim();
      }
      const response = await apiFetch(`/api/admin/operations/${module}${editing ? `/${encodeURIComponent(editing.id)}` : ""}`, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, metadata: normalizedMetadata }),
      });
      const payload = await response.json().catch(() => undefined) as { error?: string } | undefined;
      if (!response.ok) throw new Error(payload?.error || "Unable to save record.");
      openCreate();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save record.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (record: OperationRecord) => {
    if (!canEdit || !window.confirm(`Delete "${record.title}"?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch(`/api/admin/operations/${module}/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Unable to delete record.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-panel admin-workspace-panel">
      <div className="admin-section-heading">
        <div>
          <h2>{config.title}</h2>
          <p className="admin-data-caption">{config.subtitle}</p>
        </div>
        <div className="admin-operation-actions">
          <button type="button" className="admin-secondary-button" onClick={() => void load()}><RefreshCw size={14} />Refresh</button>
          {canEdit && <button type="button" className="admin-primary-button" onClick={openCreate}><Plus size={14} />Add record</button>}
        </div>
      </div>

      {error && <p className="admin-image-error" role="alert">{error}</p>}
      {canEdit && (
        <form className="admin-operation-form" onSubmit={save}>
          <label>Title<input required value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder={config.title} /></label>
          <label>Reference<input value={form.reference} onChange={(event) => setForm((current) => ({ ...current, reference: event.target.value }))} placeholder="Order ID / Customer / Product" /></label>
          <label>Status<select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>{config.statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          {config.fields.map((field) => (
            <label key={field}>{field}<input value={metadata[field] || ""} onChange={(event) => setMetadata((current) => ({ ...current, [field]: event.target.value }))} /></label>
          ))}
          <label className="admin-operation-form__details">Details<textarea rows={3} value={form.details} onChange={(event) => setForm((current) => ({ ...current, details: event.target.value }))} /></label>
          <div className="admin-operation-form__actions">
            <button type="submit" className="admin-primary-button" disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Create record"}</button>
            {editing && <button type="button" className="admin-secondary-button" onClick={openCreate}>Cancel</button>}
          </div>
        </form>
      )}

      {loading ? <p>Loading records...</p> : records.length ? (
        <div className="admin-operation-list">
          {records.map((record) => (
            <article className="admin-operation-record" key={record.id}>
              <div className="admin-operation-record__heading">
                <div><strong>{record.title}</strong>{record.reference && <span>{record.reference}</span>}</div>
                <span className={`admin-status admin-status--${record.status.toLowerCase().replaceAll(" ", "-")}`}>{record.status}</span>
              </div>
              {record.details && <p>{record.details}</p>}
              {Object.keys(record.metadata || {}).length > 0 && (
                <dl>{Object.entries(record.metadata).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>
              )}
              <div className="admin-operation-record__footer">
                <time dateTime={record.updatedAt}>Updated {new Date(record.updatedAt).toLocaleString("en-IN")}</time>
                {canEdit && <div><button type="button" className="admin-small-button" onClick={() => openEdit(record)}>Edit</button><button type="button" className="admin-small-button" disabled={saving} onClick={() => void remove(record)}><Trash2 size={12} />Delete</button></div>}
              </div>
            </article>
          ))}
        </div>
      ) : <div className="admin-empty-state"><strong>No records yet.</strong><span>Create the first {config.title.toLowerCase()} record.</span></div>}
    </section>
  );
}
