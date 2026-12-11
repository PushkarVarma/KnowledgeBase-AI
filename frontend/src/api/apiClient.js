const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    Accept: "application/json",
    ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || `Request failed (${response.status}).`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const getApiHealth = () => request("/health");
export const registerUser = (data) => request("/auth/register", json("POST", data));
export const loginUser = (data) => request("/auth/login", json("POST", data));
export const getCurrentUser = () => request("/auth/me");
export const logoutUser = () => request("/auth/logout", { method: "POST" });

export const getKnowledgeBases = () => request("/knowledge-bases");
export const createKnowledgeBase = (data) => request("/knowledge-bases", json("POST", data));
export const updateKnowledgeBase = (id, data) => request(`/knowledge-bases/${id}`, json("PATCH", data));
export const deleteKnowledgeBase = (id) => request(`/knowledge-bases/${id}`, { method: "DELETE" });

export const getDocuments = (knowledgeBaseId) => request(`/knowledge-bases/${knowledgeBaseId}/documents`);
// Upload one or more PDFs using the batch field accepted by the backend.
// The backend also preserves compatibility with the older singular "file" field.
export async function uploadDocuments(knowledgeBaseId, files) {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  return request(`/knowledge-bases/${knowledgeBaseId}/documents`, {
    method: "POST",
    body: formData,
  });
}

// Keep the original singular multipart field for any older single-file callers.
export async function uploadDocument(knowledgeBaseId, file) {
  const formData = new FormData();
  formData.append("file", file);
  return request(`/knowledge-bases/${knowledgeBaseId}/documents`, {
    method: "POST",
    body: formData,
  });
}

export const getConversations = (knowledgeBaseId) => request(`/knowledge-bases/${knowledgeBaseId}/conversations`);
export const getConversation = (knowledgeBaseId, conversationId) =>
  request(`/knowledge-bases/${knowledgeBaseId}/conversations/${conversationId}`);
export const askQuestion = (knowledgeBaseId, question, conversationId) =>
  request(`/knowledge-bases/${knowledgeBaseId}/ask`, json("POST", {
    question,
    ...(conversationId ? { conversationId } : {}),
  }));
export const searchKnowledgeBase = (knowledgeBaseId, question, limit = 6) =>
  request(`/knowledge-bases/${knowledgeBaseId}/search`, json("POST", { question, limit }));


// Fetch a PDF as a Blob so the authenticated HTTP-only session cookie is sent
// with the request. The browser can then display the Blob in its built-in PDF viewer.
export async function fetchDocumentPreview(knowledgeBaseId, documentId) {
  const response = await fetch(
    `${API_BASE_URL}/knowledge-bases/${encodeURIComponent(knowledgeBaseId)}/documents/${encodeURIComponent(documentId)}/preview`,
    {
      method: "GET",
      headers: { Accept: "application/pdf" },
      credentials: "include",
    },
  );

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const error = new Error(payload.message || `Unable to load PDF (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/pdf")) {
    throw new Error("The server did not return a PDF document.");
  }

  const blob = await response.blob();
  if (!blob.size) {
    throw new Error("The PDF file is empty.");
  }

  return blob;
}
