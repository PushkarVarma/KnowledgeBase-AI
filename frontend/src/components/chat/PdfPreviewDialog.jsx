import { useEffect } from "react";
import { Icon } from "../common/UiComponents.jsx";

function PdfPreviewDialog({ preview, onClose }) {
  useEffect(() => {
    if (!preview.open) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [preview.open, onClose]);

  if (!preview.open) return null;

  const pageLabel = preview.source?.pageNumber
    ? `Page ${preview.source.pageNumber}`
    : "Page not identified";
  const pageFragment = preview.source?.pageNumber
    ? `#page=${preview.source.pageNumber}&zoom=page-width&toolbar=1`
    : "#toolbar=1";
  const viewerUrl = preview.url ? `${preview.url}${pageFragment}` : "";

  return <div className="pdf-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="pdf-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="pdf-preview-title">
      <header className="pdf-preview-header">
        <div className="pdf-preview-heading">
          <p className="eyebrow">CITED DOCUMENT · SOURCE {preview.source?.sourceNumber}</p>
          <h2 id="pdf-preview-title">{preview.source?.documentName || "Document preview"}</h2>
          <span>{pageLabel}</span>
        </div>
        <div className="pdf-preview-actions">
          {preview.status === "ready" && <a className="pdf-open-new-tab" href={viewerUrl} target="_blank" rel="noreferrer">Open in new tab <Icon name="arrow" size={14}/></a>}
          <button className="icon-button" onClick={onClose} aria-label="Close PDF preview"><Icon name="x"/></button>
        </div>
      </header>
      {preview.status === "loading" && <div className="pdf-preview-state"><span className="spinner spinner-large"/><strong>Opening source document…</strong><span>Loading the original PDF from your knowledge base.</span></div>}
      {preview.status === "error" && <div className="pdf-preview-state pdf-preview-error"><Icon name="alert" size={22}/><strong>Unable to open this PDF</strong><span>{preview.error || "The document could not be loaded."}</span></div>}
      {preview.status === "ready" && <iframe className="pdf-preview-frame" title={`PDF preview: ${preview.source?.documentName || "source document"}`} src={viewerUrl} /> }
    </section>
  </div>;
}

export default PdfPreviewDialog;
