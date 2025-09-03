// src/utils/rag.js
const fs = require("fs");
const path = require("path");

// ——— Simple LangChain loaders ———
const { PDFLoader } = require("@langchain/community/document_loaders/fs/pdf");
const { DocxLoader } = require("@langchain/community/document_loaders/fs/docx");
const { TextLoader } = require("langchain/document_loaders/fs/text");
const { Document } = require("langchain/document"); // sometimes useful for manual construction

const _cache = new Map(); // docKey -> vector store

// ---------- small helpers ----------
function isExt(name, ext) {
  return (name || "").toLowerCase().endsWith(ext);
}
function isMime(mime, frag) {
  return (mime || "").toLowerCase().includes(frag);
}
function toAbsFromSrc(filePath) {
  if (!filePath) return "";
  if (path.isAbsolute(filePath)) return filePath;
  // __dirname = .../src/utils → go up to .../src
  return path.join(__dirname, "..", filePath.replace(/^(\.\/|\/)+/, ""));
}

// ---------- dynamic imports for versions that moved to ESM ----------
async function getTextSplitter() {
  // Keep this dynamic for LC v0.1 vs v0.2 compatibility
  try {
    const mod = await import("@langchain/textsplitters"); // LC v0.2+
    return mod.RecursiveCharacterTextSplitter;
  } catch {
    const mod = await import("langchain/text_splitter"); // older LC
    return mod.RecursiveCharacterTextSplitter;
  }
}

async function getVecStuff() {
  // @langchain/community vectorstores are ESM → dynamic import
  try {
    const [{ InMemoryVectorStore }, { GoogleGenerativeAIEmbeddings }] = await Promise.all([
      import("@langchain/community/vectorstores/inmemory"),
      import("@langchain/google-genai"),
    ]);
    return { InMemoryVectorStore, GoogleGenerativeAIEmbeddings };
  } catch {
    // fallback to LC core memory store name
    const [{ MemoryVectorStore }, { GoogleGenerativeAIEmbeddings }] = await Promise.all([
      import("langchain/vectorstores/memory"),
      import("@langchain/google-genai"),
    ]);
    return { InMemoryVectorStore: MemoryVectorStore, GoogleGenerativeAIEmbeddings };
  }
}

// ---------- choose the right loader ----------
function buildLoader(header) {
  const filePath = header?.path;
  const abs = toAbsFromSrc(filePath);
  const name = header?.name || path.basename(abs);
  const mime = header?.mime || header?.mimetype || "";

  if (!fs.existsSync(abs)) {
    console.warn("⚠️ File not found:", abs);
    return null;
  }

  // Prefer explicit extension, fall back to mime
  if (isExt(name, ".pdf") || isMime(mime, "pdf")) {
    // splitPages true → better metadata (page numbers), chunking still applies later
    return new PDFLoader(abs, { splitPages: true });
  }
  if (isExt(name, ".docx") || isMime(mime, "officedocument.wordprocessingml")) {
    return new DocxLoader(abs);
  }
  if (isExt(name, ".txt") || isExt(name, ".md") || isMime(mime, "text/")) {
    return new TextLoader(abs, { encoding: "utf8" });
  }

  // Fallback: try as text (utf8) so we at least load something
  console.warn("ℹ️ Unrecognized type; falling back to TextLoader:", { name, mime });
  return new TextLoader(abs, { encoding: "utf8" });
}

// ---------- load docs via loaders ----------
async function loadDocs(header) {
  const abs = toAbsFromSrc(header?.path);
  const name = header?.name || path.basename(abs);
  const mime = header?.mime || header?.mimetype || "";

  console.log("📂 Loading via loader:", { name, mime, filePath: abs });

  const loader = buildLoader(header);
  if (!loader) return [];

  try {
    const docs = await loader.load();
    // Attach consistent metadata we care about
    for (const d of docs) {
      d.metadata = {
        ...(d.metadata || {}),
        docId: header?.id ?? null,
        docName: name,
      };
    }
    console.log("🧾 Loaded docs count:", docs.length);
    if (docs[0]?.pageContent) {
      console.log(
        "🔍 First doc preview:",
        docs[0].pageContent.slice(0, 200).replace(/\n/g, " ")
      );
    }
    return docs;
  } catch (e) {
    console.warn("❌ Loader failed:", e.message);
    return [];
  }
}

// ---------- chunking ----------
async function chunkDocs(docs) {
  const RecursiveCharacterTextSplitter = await getTextSplitter();
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 120,
    separators: ["\n\n", "\n", " ", ""],
  });
  const chunks = await splitter.splitDocuments(docs);
  console.log("✂️ Chunked into", chunks.length, "chunks");
  return chunks;
}

// ---------- build (or fetch cached) in-memory vector store ----------
async function getStoreForDoc(header) {
  const key = header?.id || header?.path || header?.name;
  if (!key) return null;
  if (_cache.has(key)) {
    console.log("💾 Using cached vector store for:", key);
    return _cache.get(key);
  }

  const docs = await loadDocs(header);
  if (!docs.length) {
    console.warn("⚠️ No documents loaded for:", header?.name);
    return null;
  }

  const chunks = await chunkDocs(docs);
  const { InMemoryVectorStore, GoogleGenerativeAIEmbeddings } = await getVecStuff();
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "text-embedding-004",
  });

  console.log("🧮 Building vector store with", chunks.length, "chunks");
  const store = await InMemoryVectorStore.fromDocuments(chunks, embeddings);
  _cache.set(key, store);
  return store;
}

// ---------- query-time retrieval with soft token budget ----------
async function retrieveSnippets({ header, query, k = 8, approxTokenBudget = 1400 }) {
  const store = await getStoreForDoc(header);
  if (!store) {
    console.warn("⚠️ No vector store for:", header?.name);
    return [];
  }

  console.log("🔎 similaritySearch query:", query);
  const results = await store.similaritySearch(query || "", k);
  console.log("📌 similaritySearch results:", results.length);

  const charBudget = Math.max(500, Math.floor(approxTokenBudget * 4));
  const snippets = [];
  let used = 0;

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const text = (r.pageContent || "").trim();
    if (!text) continue;

    const add = text.slice(0, Math.max(0, charBudget - used));
    if (!add) break;

    snippets.push({
      idx: i + 1,
      text: add,
      meta: {
        docId: r.metadata?.docId ?? header?.id ?? null,
        docName: r.metadata?.docName ?? header?.name ?? "document",
        page: typeof r.metadata?.loc?.pageNumber === "number"
          ? r.metadata.loc.pageNumber
          : r.metadata?.page ?? null,
      },
    });

    used += add.length;
    if (used >= charBudget) break;
  }

  console.log("✅ Retrieved snippets:", snippets.length, "total chars:", used);
  if (snippets[0]) {
    console.log("🔍 First snippet preview:", snippets[0].text.slice(0, 200).replace(/\n/g, " "));
  }
  return snippets;
}

// ---------- formatter ----------
function formatSnippetsBlock(snippets = []) {
  if (!snippets.length) return "";
  const lines = ["\n### CONTEXT SNIPPETS (from uploaded document)"];
  for (const s of snippets) {
    const where = [];
    if (s.meta?.docName) where.push(s.meta.docName);
    if (typeof s.meta?.page === "number") where.push(`Page ${s.meta.page}`);
    const label = `[S${s.idx}] ${where.join(" · ")}`.trim();
    lines.push(`${label}\n"""`);
    lines.push(s.text);
    lines.push(`"""`);
  }
  return lines.join("\n") + "\n";
}

module.exports = {
  getStoreForDoc,
  retrieveSnippets,
  formatSnippetsBlock,
};
