import { useRef, useEffect } from "react";
import { Upload, Send, X } from "lucide-react";
import { Button } from "../ui/button";
import { bytesToHuman, getFileIcon } from "./utils";

export default function Composer({
    value, onChange, onSend,
    sendDisabled = false,
    uploadDisabled = false,
    pendingDocument, onRemoveDocument,
    onUpload
}) {
    const fileInputRef = useRef(null);
    const textareaRef = useRef(null);

    const autoResize = (el) => {
        if (!el) return;
        el.style.height = "0px";
        el.style.height = Math.min(el.scrollHeight, 180) + "px";
    };

    // grow once on mount and when value changes programmatically
    useEffect(() => { autoResize(textareaRef.current); }, [value]);

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            const el = e.currentTarget;
            const start = el.selectionStart;
            const end = el.selectionEnd;
            const next = value.slice(0, start) + "\n" + value.slice(end);
            onChange(next);
            requestAnimationFrame(() => {
                el.selectionStart = el.selectionEnd = start + 1;
                autoResize(el);
            });
            return;
        }
        if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            if (!sendDisabled) onSend();
        }
    };

    return (
        <div className="border-t bg-white p-3">
            {/* Attachment chip */}
            {pendingDocument && (
                <div className="mb-2 flex items-center justify-between rounded-xl border bg-gray-50 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                        {(() => {
                            const Icon = getFileIcon(pendingDocument.name, pendingDocument.mime);
                            return <Icon className="h-4 w-4 text-gray-700 shrink-0" />;
                        })()}
                    </div>
                    <div className="mx-2 min-w-0 flex-1 truncate text-sm text-gray-800" title={pendingDocument.name}>
                        {pendingDocument.name} {pendingDocument.size ? <span className="text-xs text-gray-500">· {bytesToHuman(pendingDocument.size)}</span> : null}
                    </div>
                    <button type="button" className="ml-2 rounded-md p-1 hover:bg-gray-200" onClick={onRemoveDocument} title="Remove">
                        <X className="h-4 w-4 text-gray-600" />
                    </button>
                </div>
            )}

            <div className="flex gap-2">
                <div className="relative flex-1 flex items-center">
                    <textarea
                        ref={textareaRef}
                        value={value}
                        onChange={(e) => { onChange(e.target.value); autoResize(e.currentTarget); }}
                        onKeyDown={handleKeyDown}
                        placeholder="Ask about clauses, risks, parties, or obligations…"
                        rows={1}
                        disabled={false}
                        className="w-full resize-none overflow-y-hidden rounded-md border border-input bg-background px-3 py-2 pr-20 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    {/* Upload stays vertically centered */}
                    <div className="absolute right-2 flex items-center h-full">
                        <button
                            type="button"
                            className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-gray-100 disabled:opacity-50"
                            onClick={() => fileInputRef.current?.click()}
                            title="Upload"
                            disabled={uploadDisabled}
                        >
                            <Upload className="h-4 w-4" />
                        </button>
                        <input type="file" ref={fileInputRef} onChange={onUpload} className="hidden" />
                    </div>
                </div>

                <Button
                    onClick={onSend}
                    className="gap-2 bg-secondary text-white hover:bg-teal-700 disabled:opacity-50"
                    disabled={sendDisabled}
                >
                    <Send className="h-4 w-4" /> Send
                </Button>
            </div>
        </div>
    );
}
