import { useRef } from "react";
import { formatDate } from "../utils/format.js";
import { Button, EmptyState, Icon } from "../components/common/UiComponents.jsx";
import { DocumentRow } from "../components/common/UiComponents.jsx";

function KnowledgeBaseView({ knowledgeBase, documents, documentsLoading, tab, setTab, onUpload, uploading, onChat, onEdit, onDelete }) {
  const fileInput = useRef(null);
  function handleFile(event) {
    const file = event.target.files?.[0];
    if (file) onUpload(file);
    event.target.value = "";
  }
  const readyCount = documents.filter((doc) => doc.status === "READY").length;
  return <div className="page-content">
    <div className="breadcrumb-row"><button className="text-button breadcrumb-back" onClick={() => setTab("overview")}><Icon name="database" size={14}/> Knowledge bases</button><Icon name="chevron" size={13}/><span>{knowledgeBase.name}</span><div className="breadcrumb-actions"><button className="icon-button" onClick={onEdit} title="Edit knowledge base"><Icon name="edit" size={16}/></button><button className="icon-button" onClick={onDelete} title="Delete knowledge base"><Icon name="trash" size={16}/></button></div></div>
    <div className="kb-detail-heading"><div className="kb-detail-mark"><Icon name="database" size={22}/></div><div className="kb-detail-heading-copy"><p className="eyebrow">KNOWLEDGE BASE</p><h1>{knowledgeBase.name}</h1><p>{knowledgeBase.description || "A private space for your documents and conversations."}</p></div><div className="kb-detail-cta"><Button onClick={onChat}><Icon name="chat" size={16}/> Ask your documents</Button></div></div>
    <div className="kb-tabs" role="tablist"><button className={tab === "overview" ? "selected" : ""} onClick={() => setTab("overview")} role="tab">Overview</button><button className={tab === "documents" ? "selected" : ""} onClick={() => setTab("documents")} role="tab">Documents <span>{documents.length}</span></button></div>
    {tab === "overview" ? <>
      <div className="kb-stats-row"><div className="kb-stat"><span>Documents</span><strong>{documents.length}</strong></div><div className="kb-stat"><span>Ready to query</span><strong>{readyCount}</strong></div><div className="kb-stat"><span>Created</span><strong className="kb-date-stat">{formatDate(knowledgeBase.createdAt)}</strong></div></div>
      <div className="section-heading-row section-heading-spaced"><div><p className="eyebrow">CONTENT</p><h2>Recent documents</h2></div><button className="text-button" onClick={() => setTab("documents")}>View all <Icon name="arrow" size={14}/></button></div>
      {documentsLoading ? <div className="loading-row"><span className="spinner"/> Loading documents…</div> : documents.length === 0 ? <EmptyState icon="file" title="No documents in this space" description="Upload a PDF to make its content searchable and available in AI conversations." action={<Button onClick={() => fileInput.current?.click()}><Icon name="upload" size={16}/> Upload PDF</Button>} /> : <div className="document-list">{documents.slice(0, 4).map((doc) => <DocumentRow key={doc._id} document={doc}/>)}</div>}
    </> : <>
      <div className="documents-heading"><div><p className="eyebrow">SOURCE LIBRARY</p><h2>Documents <span className="count-light">{documents.length}</span></h2><p>PDF files processed for retrieval in this knowledge base.</p></div><Button onClick={() => fileInput.current?.click()} disabled={uploading}><Icon name="upload" size={16}/>{uploading ? "Uploading…" : "Upload PDF"}</Button></div>
      {documentsLoading ? <div className="loading-row"><span className="spinner"/> Loading documents…</div> : documents.length === 0 ? <EmptyState icon="file" title="Your library is empty" description="Upload your first PDF. The document will be processed before it can be used in answers." action={<Button onClick={() => fileInput.current?.click()}><Icon name="upload" size={16}/> Choose PDF</Button>} /> : <div className="document-list">{documents.map((doc) => <DocumentRow key={doc._id} document={doc}/>)}</div>}
      <div className="upload-note"><Icon name="alert" size={15}/> PDF files only. The current backend default upload limit is 15 MB per file.</div>
    </>}
    <input ref={fileInput} className="visually-hidden" type="file" accept="application/pdf,.pdf" onChange={handleFile}/>
  </div>;
}

export default KnowledgeBaseView;
