import { useState } from "react";
import { formatBytes, formatDate, getInitials } from "../../utils/format.js";

function Icon({ name, size = 18, strokeWidth = 1.8 }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round" };
  const icons = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 10h8M8 14h5"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    upload: <><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></>,
    chevron: <><path d="m9 18 6-6-6-6"/></>,
    down: <><path d="m6 9 6 6 6-6"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6M10 11v5M14 11v5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <><path d="m5 12 4 4L19 6"/></>,
    alert: <><path d="M12 3 2.8 19a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L12 3Z"/><path d="M12 9v4m0 3h.01"/></>,
    x: <><path d="m18 6-12 12M6 6l12 12"/></>,
    send: <><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22Z"/><path d="M4 5.5V22m4-14h8m-8 4h8"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    arrowLeft: <><path d="m14 18-6-6 6-6M8 12h13"/></>,
    message: <><path d="M21 15a4 4 0 0 1-4 4H7l-4 2V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/><path d="M8 9h8m-8 4h6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>{icons[name] || icons.spark}</svg>;
}


function Button({ children, variant = "primary", size = "md", className = "", disabled, ...props }) {
  return <button className={`button button-${variant} button-${size} ${className}`} disabled={disabled} {...props}>{children}</button>;
}


function StatusBadge({ status }) {
  const normalized = (status || "unknown").toUpperCase();
  const label = normalized === "READY" ? "Ready" : normalized === "FAILED" ? "Failed" : normalized === "PROCESSING" ? "Processing" : normalized === "UPLOADED" ? "Uploaded" : normalized.toLowerCase();
  return <span className={`status-badge status-${normalized.toLowerCase()}`}><span className="status-indicator" />{label}</span>;
}


function EmptyState({ icon = "file", title, description, action }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name={icon} size={22} /></div><h3>{title}</h3><p>{description}</p>{action}</div>;
}


function Toast({ toast, onClose }) {
  if (!toast) return null;
  return <div className={`toast toast-${toast.type || "info"}`} role="status"><span className="toast-icon"><Icon name={toast.type === "error" ? "alert" : "check"} size={17} /></span><span>{toast.message}</span><button className="icon-button toast-close" onClick={onClose} aria-label="Dismiss notification"><Icon name="x" size={15} /></button></div>;
}


function MetricCard({ label, value, caption, icon }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon name={icon} size={17} /></span></div><div className="metric-value">{value}</div><div className="metric-caption">{caption}</div></article>;
}


function KnowledgeBaseCard({ knowledgeBase, documentsCount = 0, onOpen, onEdit, onDelete }) {
  return <article className="kb-card">
    <button className="kb-card-main" onClick={onOpen}>
      <div className="kb-card-icon"><Icon name="database" size={20} /></div>
      <div className="kb-card-content"><h3>{knowledgeBase.name}</h3><p>{knowledgeBase.description || "No description added yet."}</p></div>
      <Icon name="chevron" size={17} />
    </button>
    <div className="kb-card-footer"><span><Icon name="file" size={14} />{documentsCount} {documentsCount === 1 ? "document" : "documents"}</span><span>Updated {formatDate(knowledgeBase.updatedAt)}</span><div className="kb-card-actions"><button className="icon-button" onClick={onEdit} aria-label={`Edit ${knowledgeBase.name}`}><Icon name="edit" size={15} /></button><button className="icon-button" onClick={onDelete} aria-label={`Delete ${knowledgeBase.name}`}><Icon name="trash" size={15} /></button></div></div>
  </article>;
}


function DocumentRow({ document }) {
  return <div className="document-row"><div className="document-file-icon"><Icon name="file" size={19}/></div><div className="document-main"><strong>{document.originalName}</strong><span>{formatBytes(document.sizeBytes)} <i>·</i> Added {formatDate(document.createdAt)}</span>{document.errorMessage && <span className="document-error">{document.errorMessage}</span>}</div><div className="document-meta">{document.pageCount ? `${document.pageCount} pages` : "PDF document"}</div><StatusBadge status={document.status}/></div>;
}


function Modal({ modal, onClose, onSubmit, busy }) {
  const [name, setName] = useState(modal?.knowledgeBase?.name || "");
  const [description, setDescription] = useState(modal?.knowledgeBase?.description || "");
  if (!modal) return null;
  const isDelete = modal.type === "delete";
  const isEdit = modal.type === "edit";
  const title = isDelete ? "Delete knowledge base?" : isEdit ? "Edit knowledge base" : "Create a knowledge base";
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><Icon name="x"/></button><div className="modal-icon"><Icon name={isDelete ? "trash" : isEdit ? "edit" : "database"} size={20}/></div><p className="eyebrow">{isDelete ? "REMOVE WORKSPACE" : "WORKSPACE SETTINGS"}</p><h2 id="modal-title">{title}</h2>{isDelete ? <><p className="modal-description">You are about to delete <strong>{modal.knowledgeBase.name}</strong> from your workspace. This action cannot be undone. Document and conversation cleanup is not exposed by the current backend API.</p><div className="modal-actions"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" disabled={busy} onClick={() => onSubmit({})}>{busy ? "Deleting…" : "Delete knowledge base"}</Button></div></> : <form onSubmit={(event) => { event.preventDefault(); onSubmit({ name: name.trim(), description: description.trim() }); }}><label className="field"><span>Name</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Research Library" minLength={2} maxLength={100} required/></label><label className="field"><span>Description <em>Optional</em></span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What will you keep in this knowledge base?" rows={3} maxLength={500}/><small>{description.length}/500</small></label><div className="modal-actions"><Button variant="secondary" type="button" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || name.trim().length < 2}>{busy ? "Saving…" : isEdit ? "Save changes" : "Create knowledge base"}</Button></div></form>}</section></div>;
}

export { Icon, Button, StatusBadge, EmptyState, Toast, MetricCard, KnowledgeBaseCard, DocumentRow, Modal };
