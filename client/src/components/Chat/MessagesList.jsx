import { useEffect, useRef } from "react";
import { ScrollArea } from "../ui/scroll-area";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import MessageBubble from "./MessageBubble";

export default function MessagesList({ messages, isThinking, isUploading, conversationId }) {
  const bottomRef = useRef(null);

  // Smoothly scroll to bottom on new items / status changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages?.length, isThinking, isUploading]);

  // Jump to bottom immediately when switching conversations
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [conversationId]);

  return (
    <ScrollArea className="flex-1">
      <div className="space-y-4 p-6">
        {messages.map((m) => (
          <MessageBubble key={m.id || `${m.from}-${Math.random()}`} msg={m} />
        ))}

        {(isThinking || isUploading) && (
          <div className="flex justify-start" aria-live="polite" aria-busy="true">
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="max-w-[72ch] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow bg-white text-gray-800 flex items-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              <span className="inline-flex items-center">
                {isUploading ? "Attaching" : "Thinking"}
                <span className="ml-1 inline-flex">
                  <span className="mx-[1px] inline-block animate-bounce" style={{ animationDelay: "0ms" }}>.</span>
                  <span className="mx-[1px] inline-block animate-bounce" style={{ animationDelay: "120ms" }}>.</span>
                  <span className="mx-[1px] inline-block animate-bounce" style={{ animationDelay: "240ms" }}>.</span>
                </span>
              </span>
            </motion.div>
          </div>
        )}

        {/* Bottom sentinel */}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}