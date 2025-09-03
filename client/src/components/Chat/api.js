const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";
const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
const authHeaders = (extra = {}) => ({ ...extra, Authorization: `Bearer ${token}` });

export const chatApi = {
  listConversations: () => fetch(`${API_BASE}/api/chat`, { headers: authHeaders() }),
  createConversation: (name) => fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  }),
  readConversation: (id) => fetch(`${API_BASE}/api/chat/${id}`, { headers: authHeaders() }),
  deleteConversation: (id) => fetch(`${API_BASE}/api/chat/${id}`, { method: "DELETE", headers: authHeaders() }),
  sendMessage: (id, payload) => fetch(`${API_BASE}/api/chat/${id}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  }),
  uploadDocument: (id, file) => {
    const form = new FormData(); form.append("file", file);
    return fetch(`${API_BASE}/api/chat/${id}/documents`, { method: "POST", headers: authHeaders(), body: form });
  }
};