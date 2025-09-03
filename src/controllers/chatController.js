// src/controllers/chatController.js
const { ObjectId } = require("mongodb");
const connectDB = require("../config/db");
const path = require("path");
const fs = require("fs");
const Ajv = require("ajv");
const ajv = new Ajv({ allErrors: true, strict: true });

let nanoid;
(async () => {
  const { nanoid: n } = await import("nanoid");
  nanoid = n;
})();

const { retrieveSnippets, formatSnippetsBlock } = require("../utils/rag");

// ---------- helpers ----------
function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

// 7.5) Sanitize and validate JSON
function cleanJsonString(str) {
  if (!str) return str;
  let cleaned = str.trim();

  // strip ```json ... ``` fences
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, "").replace(/```$/, "").trim();
  }

  // Sometimes model adds leading/trailing junk lines
  // Try to find the first '{' and last '}' and slice
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first !== -1 && last !== -1) {
    cleaned = cleaned.slice(first, last + 1);
  }

  return cleaned;
}

function normalizeSlashes(p) {
  // store with forward slashes to avoid Windows backslash issues in DB/URLs
  return p.replace(/\\/g, "/");
}

function mimeExt(mime = "") {
  const map = {
    "application/pdf": ".pdf",
    "text/plain": ".txt",
    "text/csv": ".csv",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/gif": ".gif",
    "audio/mpeg": ".mp3",
    "audio/flac": ".flac",
    "video/mp4": ".mp4",
  };
  return map[mime] || "";
}

function normalizeDocHeader(d) {
  if (!d) return null;
  return {
    id: d.id || null,
    name: d.name || null,
    mime: d.mime || d.mimetype || null,
    url: d.url || null,
    size: d.size ?? null,
    path: d.path ? normalizeSlashes(d.path) : null,
  };
}

function formatHistoryForDump(messages = []) {
  const lines = [];
  for (const m of messages) {
    const role = m.from === "user" ? "USER" : "ASSISTANT";
    if (m.document) {
      const d = m.document;
      const docLine = `# Document: ${d.name || "unnamed"}${d.url ? ` (${d.url})` : ""
        }${d.mime ? ` [${d.mime}]` : ""}`;
      lines.push(`${role}:\n${docLine}`);
      if (m.text) lines.push(m.text);
    } else {
      lines.push(`${role}:`);
      if (m.text) lines.push(m.text);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function fillSystemTemplate(systemText, ndaSchemaObj) {
  const schemaJson = JSON.stringify(ndaSchemaObj, null, 2);
  return systemText.replace("{REPORT_SCHEMA}", schemaJson);
}

// ---------- controllers ----------

// GET /api/chat
exports.getConversations = async (req, res, next) => {
  try {
    const db = await connectDB();
    const conversations = await db
      .collection("conversations")
      .find({ userId: new ObjectId(req.user) })
      // preview: hide heavy docs, show first message only
      .project({ documents: 0, messages: { $slice: 1 } })
      .sort({ createdAt: -1 })
      .toArray();

    res.json(conversations);
  } catch (err) {
    next(err);
  }
};

// GET /api/chat/:id
exports.getConversationDetail = async (req, res, next) => {
  try {
    const db = await connectDB();
    const conversation = await db.collection("conversations").findOne({
      _id: req.params.id, // string nanoid (no ObjectId casting)
      userId: new ObjectId(req.user),
    });

    if (!conversation) return res.status(404).json({ message: "Conversation not found" });
    res.json(conversation);
  } catch (err) {
    next(err);
  }
};

// POST /api/chat
exports.createConversation = async (req, res, next) => {
  try {
    const db = await connectDB();
    const conv = {
      _id: nanoid(), // string id
      userId: new ObjectId(req.user),
      name: (req.body && req.body.name) || "Consultation",
      messages: [
        {
          id: nanoid(),
          from: "ai",
          text: "New consultation started. Upload documents or ask a question to begin analysis.",
          createdAt: new Date(),
        },
      ],
      documents: [],
      createdAt: new Date(),
    };

    await db.collection("conversations").insertOne(conv);
    res.status(201).json(conv);
  } catch (err) {
    next(err);
  }
};

// POST /api/chat/:id/messages  (add user message + AI reply)
exports.addMessage = async (req, res, next) => {
  try {
    console.log("➡️ addMessage called", {
      convId: req.params.id,
      user: req.user,
      bodyKeys: Object.keys(req.body || {}),
    });

    const db = await connectDB();
    const convId = req.params.id;
    const userId = ObjectId.isValid(req.user) ? new ObjectId(req.user) : req.user;

    const { ChatGoogleGenerativeAI } = await import("@langchain/google-genai");
    const { HumanMessage, AIMessage, SystemMessage } = await import("@langchain/core/messages");

    // 1) Save user message
    const userMsg = {
      id: nanoid(),
      from: "user",
      text: req.body.text || "",
      document: normalizeDocHeader(req.body.document || null),
      createdAt: new Date(),
    };
    const r1 = await db.collection("conversations").updateOne(
      { _id: convId, userId },
      { $push: { messages: userMsg } }
    );
    if (r1.matchedCount === 0) {
      console.warn("⚠️ Conversation not found:", convId);
      return res.status(404).json({ message: "Conversation not found" });
    }
    console.log("✅ User message saved:", userMsg.id);

    // 2) History
    const conv = await db.collection("conversations").findOne(
      { _id: convId, userId },
      { projection: { messages: { $slice: -20 }, name: 1 } }
    );
    console.log("📚 Loaded history count:", conv?.messages?.length);

    // 3) System prompt + NDA schema
    const systemPath = path.join(__dirname, "..", "prompt", "system.md");
    const schemaPath = path.join(__dirname, "..", "schemas", "NDA.json");
    const systemRaw = fs.readFileSync(systemPath, "utf8");
    const ndaSchema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
    let systemText = fillSystemTemplate(systemRaw, ndaSchema);
    console.log("✅ System prompt prepared, length:", systemText.length);

    // 4) Retrieval (if doc attached)
    if (userMsg.document) {
      console.log("🔍 Running retrieval for doc:", userMsg.document.name);
      const snippets = await retrieveSnippets({
        header: userMsg.document,
        query: userMsg.text,
        k: parseInt(process.env.RAG_TOPK || "8", 10),
        approxTokenBudget: parseInt(process.env.RAG_MAX_DOC_TOKENS || "1400", 10),
      });
      console.log("📑 Retrieved snippets:", snippets.length);

      if (!snippets?.length) {
        return res.status(400).json({
          message: "No text extracted from the document. Cannot generate report."
        });
      }

      const block = formatSnippetsBlock(snippets);
      systemText += `\n${block}`;
    }


    // 5) Compose messages
    const recentTurns = (conv?.messages || [])
      .slice(-6) // last 6 messages total (3 user + 3 ai, adjust as you like)
      .map(m => {
        if (m.from === "user") return new HumanMessage(m.text || "");
        if (m.from === "ai") return new AIMessage(m.text || "");
        return null;
      })
      .filter(Boolean);

    const lcMessages = [
      new SystemMessage(systemText),
      ...recentTurns
    ];

    console.log("🧾 Messages ready, count:", lcMessages.length);

    // 6) LLM call 
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.5-flash",
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0,
    });
    console.log("🤖 Sending messages to LLM…");

    let llmText = "Sorry, I couldn’t generate a response.";
    try {
      const llmResp = await model.invoke(lcMessages);
      console.log("✅ Raw LLM response type:", typeof llmResp.content);
      llmText =
        typeof llmResp.content === "string"
          ? llmResp.content
          : Array.isArray(llmResp.content)
            ? llmResp.content.map((p) => (typeof p === "string" ? p : p?.text || "")).join("")
            : llmText;
      llmText = (llmText || "").trim() || llmText;
    } catch (e) {
      console.error("❌ Error in LLM call:", e.message);
    }

    // 7) Dump prompt
    const dumpPath = path.join(__dirname, "..", "prompt", "dumpPrompt.txt");
    let finalMessages = conv?.messages || [];
    finalMessages.push({ from: "ai", text: llmText || "" });
    const flatHistory = formatHistoryForDump(finalMessages);
    const promptDump = `### SYSTEM\n${systemText}\n### CONVERSATION (latest 20 turns)\n${flatHistory}`;
    fs.writeFileSync(dumpPath, promptDump, "utf8");
    console.log("🗂️ Prompt dump overwritten at:", dumpPath);

    // 7.5) Validate JSON against schema (PASTE)
    let parsed;
    try {
      const jsonCandidate = cleanJsonString(llmText);
      parsed = JSON.parse(jsonCandidate);
    } catch (e) {
      console.error("❌ LLM did not return valid JSON:", e.message, llmText?.slice(0, 200));
      return res.status(500).json({ message: "LLM did not return valid JSON." });
    }

    // If you need the text in your DB as string:
    llmText = JSON.stringify(parsed);

    // 8) Save assistant reply
    const aiReply = { id: nanoid(), from: "ai", text: llmText, createdAt: new Date() };
    await db.collection("conversations").updateOne(
      { _id: convId, userId },
      { $push: { messages: aiReply } }
    );
    console.log("✅ AI reply saved:", aiReply.id);

    // 9) Respond
    res.status(201).json({
      ...aiReply,
      _debug: { promptDumpFile: path.relative(path.join(__dirname, ".."), dumpPath) },
    });
    console.log("⬅️ Response sent to client");
  } catch (err) {
    console.error("❌ ERROR in addMessage:", err.message);
    next(err);
  }
};

// POST /api/chat/:id/documents (multer: single("file"))
exports.uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    // Debug what multer gave us
    console.log("📥 Uploaded file (raw):", {
      originalname: req.file.originalname,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      path: req.file.path,
      size: req.file.size,
    });

    // If multer saved without an extension, append one from originalname or mimetype
    const onDiskPath = req.file.path; // absolute or relative based on your multer config
    const diskExt = path.extname(onDiskPath || "");
    const origExt = path.extname(req.file.originalname || "");
    let appendedExt = "";

    if (!diskExt) {
      appendedExt = origExt || mimeExt(req.file.mimetype) || "";
      if (appendedExt) {
        const renamed = `${onDiskPath}${appendedExt}`;
        try {
          fs.renameSync(onDiskPath, renamed);
          // Patch the file object so everything downstream is consistent
          req.file.path = renamed;
          if (req.file.filename) req.file.filename = `${req.file.filename}${appendedExt}`;
          console.log("🧩 Added missing extension:", appendedExt, "->", renamed);
        } catch (e) {
          console.error("❌ Failed to append extension:", e.message);
        }
      } else {
        console.warn("⚠️ Could not determine extension from originalname/mimetype.");
      }
    }

    // If you want to re-home into a per-conversation folder, uncomment this block:
    /*
    const convFolder = path.join(__dirname, "..", "uploads", req.params.id);
    ensureDir(convFolder);
    const finalName = path.basename(req.file.path);
    const finalPath = path.join(convFolder, finalName);
    if (normalizeSlashes(finalPath) !== normalizeSlashes(req.file.path)) {
      fs.renameSync(req.file.path, finalPath);
      req.file.path = finalPath;
    }
    */

    const db = await connectDB();

    // Ensure the "name" we store to display includes an extension the user expects
    const displayExt = origExt || appendedExt || mimeExt(req.file.mimetype) || "";
    const displayName = req.file.originalname
      ? (origExt ? req.file.originalname : `${req.file.originalname}${displayExt}`)
      : `file${displayExt || ""}`;

    const uploadsDir = path.join(__dirname, "..", "uploads");

    const newDoc = {
      id: nanoid(),
      name: displayName,
      size: req.file.size,
      mimetype: req.file.mimetype,
      path: path.join(uploadsDir, path.basename(req.file.path)),
      uploadedAt: new Date(),
    };

    const upd = await db.collection("conversations").updateOne(
      { _id: req.params.id, userId: new ObjectId(req.user) },
      { $push: { documents: newDoc } }
    );

    if (upd.matchedCount === 0) {
      // cleanup file if conversation not found
      try {
        fs.unlinkSync(req.file.path);
      } catch (_) { }
      return res.status(404).json({ message: "Conversation not found" });
    }

    console.log("📎 Document saved to conversation", {
      convId: req.params.id,
      docId: newDoc.id,
      path: newDoc.path,
      name: newDoc.name,
    });

    res.status(201).json(newDoc);
  } catch (err) {
    console.error("❌ ERROR in uploadDocument:", err.message);
    next(err);
  }
};

// DELETE /api/chat/:id
exports.deleteConversation = async (req, res, next) => {
  try {
    const db = await connectDB();
    const convId = req.params.id;
    const userId = ObjectId.isValid(req.user) ? new ObjectId(req.user) : req.user;

    // deleteOne since _id is a string nanoid
    const result = await db.collection("conversations").deleteOne({ _id: convId, userId });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    res.json({ message: "Conversation deleted successfully" });
  } catch (err) {
    next(err);
  }
};