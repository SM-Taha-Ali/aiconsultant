import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import MessagesList from "./MessagesList";
import Composer from "./Composer";
import DeleteConversationDialog from "./DeleteConversationDialog";
import { chatApi } from "./api";
import { safeJson } from "./utils";

export default function ChatPage({ onLogout }) {
    const [conversations, setConversations] = useState([]);
    const [activeConvId, setActiveConvId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [isThinking, setIsThinking] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [pendingDocument, setPendingDocument] = useState(null);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [convToDelete, setConvToDelete] = useState(null);

    // Boot
    useEffect(() => {
        (async () => {
            try {
                const res = await chatApi.listConversations();
                const data = await safeJson(res);
                if (!res.ok) throw new Error(data?.message || "Failed to load conversations");
                const list = (Array.isArray(data) ? data : []).map((c) => ({
                    id: c._id || c.id,
                    name: c.name || c.title || "Consultation",
                    messages: c.messages || [],
                }));
                setConversations(list);
                setActiveConvId(list?.[0]?.id ?? null);
            } catch (e) { console.error(e); }
        })();
    }, []);

    const activeConversation = useMemo(
        () => conversations.find(c => c.id === activeConvId) || null,
        [conversations, activeConvId]
    );

    // Load detail when active changes
    useEffect(() => {
        (async () => {
            if (!activeConvId) { setMessages([]); return; }
            try {
                const res = await chatApi.readConversation(activeConvId);
                const data = await safeJson(res);
                if (!res.ok) throw new Error(data?.message || "Failed to load conversation");
                setMessages(data?.messages || []);
                if (data?.name) {
                    setConversations((prev) => prev.map(c => (c.id === activeConvId ? { ...c, name: data.name } : c)));
                }
            } catch (e) { console.error(e); setMessages([]); }
        })();
    }, [activeConvId]);

    const upsertConversation = (convId, updater) => {
        setConversations(prev => prev.map(c => (c.id === convId ? updater({ ...c }) : c)));
    };

    // Actions
    const handleNewConversation = async () => {
        const name = `Consultation ${conversations.length + 1}`;
        try {
            const res = await chatApi.createConversation(name);
            const data = await safeJson(res);
            if (!res.ok) throw new Error(data?.message || "Failed to create conversation");
            const created = { id: data._id || data.id, name: data.name || name, messages: data.messages || [] };
            const initialMsg = created.messages[0] || { id: `a-${Date.now()}`, from: "ai", text: "New consultation started. Upload documents or ask a question to begin analysis." };
            const newConv = { ...created, messages: created.messages.length ? created.messages : [initialMsg] };
            setConversations(prev => [newConv, ...prev]);
            setActiveConvId(newConv.id);
            setMessages(newConv.messages);
            setPendingDocument(null);
            setInput("");
        } catch (e) { console.error(e); }
    };

    const openDeleteDialog = (conv) => { setConvToDelete(conv); setConfirmDeleteOpen(true); };
    const confirmDelete = async () => {
        if (!convToDelete) return;
        const convId = convToDelete.id;
        try {
            const res = await chatApi.deleteConversation(convId);
            const data = await safeJson(res);
            if (!res.ok) throw new Error(data?.message || "Failed to delete conversation");
            setConversations(prev => prev.filter(c => c.id !== convId));
            if (activeConvId === convId) {
                const remaining = conversations.filter(c => c.id !== convId);
                setActiveConvId(remaining?.[0]?.id || null);
                setMessages([]); setPendingDocument(null); setInput("");
            }
        } catch (e) { console.error(e); }
        finally { setConfirmDeleteOpen(false); setConvToDelete(null); }
    };

    const sendMessage = async () => {
        const clean = (input || "").trim();
        if (!activeConvId || (!clean && !pendingDocument)) return;

        const userMsg = { id: `u-${Date.now()}`, from: "user", text: clean, ...(pendingDocument ? { document: pendingDocument } : {}) };
        setMessages(prev => [...prev, userMsg]);
        upsertConversation(activeConvId, c => { c.messages = [...(c.messages || []), userMsg]; return c; });
        setInput(""); setPendingDocument(null); setIsThinking(true);

        try {
            const res = await chatApi.sendMessage(activeConvId, { text: clean, document: userMsg.document || null });
            const data = await safeJson(res);
            if (!res.ok) throw new Error(data?.message || "Failed to send message");
            const aiReply = data && (data.from || data.text) ? data : null;
            if (aiReply) {
                setMessages(prev => [...prev, aiReply]);
                upsertConversation(activeConvId, c => { c.messages = [...(c.messages || []), aiReply]; return c; });
            }
        } catch (e) {
            console.error(e);
            const errMsg = { id: `e-${Date.now()}`, from: "ai", text: "Sorry, I couldn’t send that. Please try again." };
            setMessages(prev => [...prev, errMsg]);
            upsertConversation(activeConvId, c => { c.messages = [...(c.messages || []), errMsg]; return c; });
        } finally { setIsThinking(false); }
    };

    const toPublicUploadUrl = (storedPath) => {
        // storedPath could be "uploads/abc.pdf" or "src/uploads/abc.pdf" depending on multer
        // Normalize to begin at "/uploads"
        const idx = storedPath.lastIndexOf("/uploads/");
        const rel = idx >= 0 ? storedPath.slice(idx + 1) : storedPath.replace(/^.*uploads[\\/]/, "uploads/");
        return `http://localhost:5000/${rel.replace(/\\/g, "/")}`;
    };


    const handleUpload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file || !activeConvId) return;

        setIsUploading(true);
        try {
            const res = await chatApi.uploadDocument(activeConvId, file);
            const uploaded = await safeJson(res);
            if (!res.ok) throw new Error(uploaded?.message || "Failed to upload");

            setPendingDocument({
                id: uploaded.id,
                name: uploaded.name,
                size: uploaded.size,
                mime: uploaded.mimetype,
                path: uploaded.path,
                url: toPublicUploadUrl(uploaded.path),
                uploadedAt: uploaded.uploadedAt,
            });
        } catch (err) {
            console.error(err);
            // Fallback uses the local file info only (no server URL yet)
            setPendingDocument({
                id: `d-${Date.now()}`,
                name: file.name,
                size: file.size,
                mime: file.type,
                path: undefined,
                url: undefined,
            });
        } finally {
            setIsUploading(false);
        }
    };


    return (
        <div className="relative flex h-[100svh] w-full overflow-hidden bg-background">
            <DeleteConversationDialog
                open={confirmDeleteOpen}
                onOpenChange={setConfirmDeleteOpen}
                conversationName={convToDelete?.name}
                onConfirm={confirmDelete}
            />

            <Sidebar
                conversations={conversations}
                activeConvId={activeConvId}
                onSelect={setActiveConvId}
                onNewConversation={handleNewConversation}
                onDelete={openDeleteDialog}
                onLogout={onLogout}
            />

            <main className="flex min-w-0 flex-1 flex-col">
                <Topbar title={activeConversation?.name} active={!!activeConversation} />
                <div className="flex min-h-0 flex-1 flex-col">
                    <MessagesList
                        messages={messages}
                        isThinking={isThinking}
                        isUploading={isUploading}
                        conversationId={activeConvId}
                    />
                    <Composer
                        value={input}
                        onChange={setInput}
                        onSend={sendMessage}
                        sendDisabled={!input.trim() && !pendingDocument}
                        uploadDisabled={isUploading}
                        pendingDocument={pendingDocument}
                        onRemoveDocument={() => setPendingDocument(null)}
                        onUpload={handleUpload}
                    />
                </div>
            </main>
        </div>
    );
}