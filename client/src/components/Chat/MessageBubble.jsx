import { motion } from "framer-motion";
import { getFileIcon } from "./utils";
import NdaReport from "./reports/NDAReport"; // <- NEW

function safeParseJSON(str) {
  try {
    if (typeof str !== "string") return null;

    // Trim whitespace
    let clean = str.trim();

    // Remove ```json ... ``` or ``` ... ``` fences if present
    if (clean.startsWith("```")) {
      clean = clean.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
      if (clean.endsWith("```")) {
        clean = clean.replace(/```$/, "");
      }
      clean = clean.trim();
    }

    const obj = JSON.parse(clean);
    return obj && typeof obj === "object" ? obj : null;
  } catch {
    return null;
  }
}


export default function MessageBubble({ msg, parseFormattedText }) {
  const isUser = msg.from === "user";
  const DocIcon = msg.document ? getFileIcon(msg.document.name, msg.document.mime) : null;

  // Try to parse AI JSON (report/text). If not JSON, fall back to plain text.
  const parsed = !isUser ? safeParseJSON(msg.text) : null;
  const isReport = parsed?.responseType === "report";
  const isTextJSON = parsed?.responseType === "text" && typeof parsed?.text === "string";

  // Bubble width & padding rules
  const bubbleWidthClass = isReport
    ? "w-full max-w-[1280px] lg:max-w-[1440px]"
    : "max-w-[72ch]";
  const bubblePaddingClass = isReport ? "px-6 sm:px-8 py-5" : "px-4 py-3";

  function parseFormattedText(text) {
    const escapeHTML = str =>
      str.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const applyInlineFormatting = line =>
      line
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");

    const lines = text.split("\n");
    const htmlOutput = [];
    let currentList = null;
    let currentListType = null;
    let inTable = false;
    let tableRows = [];

    const flushList = () => {
      if (currentList && currentList.length) {
        const tag = currentListType;
        htmlOutput.push(`<${tag}>${currentList.map(item => `<li>${item}</li>`).join("")}</${tag}>`);
      }
      currentList = null;
      currentListType = null;
    };

    const flushTable = () => {
      if (inTable && tableRows.length) {
        htmlOutput.push(convertMarkdownTableToHTML(tableRows));
        tableRows = [];
        inTable = false;
      }
    };

    for (let rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        flushTable();
        continue;
      }

      // Table row
      if (/^\|(.+)\|$/.test(line)) {
        flushList();
        inTable = true;
        tableRows.push(line);
        continue;
      } else {
        flushTable();
      }

      // Numbered list
      if (/^\d+\.\s+/.test(line)) {
        const content = applyInlineFormatting(escapeHTML(line.replace(/^\d+\.\s+/, "")));
        if (currentListType !== "ol") {
          flushList();
          currentListType = "ol";
          currentList = [];
        }
        currentList.push(content);
        continue;
      }

      // Bullet list
      if (/^[-*]\s+/.test(line)) {
        const content = applyInlineFormatting(escapeHTML(line.replace(/^[-*]\s+/, "")));
        if (currentListType !== "ul") {
          flushList();
          currentListType = "ul";
          currentList = [];
        }
        currentList.push(content);
        continue;
      }

      flushList(); // Not part of any list

      // Heading (remapped H1-H6 to H3-H6)
      const headingMatch = /^(#{1,6})\s+(.*)$/.exec(line);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const remappedLevel = Math.min(level + 3, 6);
        const content = applyInlineFormatting(escapeHTML(headingMatch[2]));
        htmlOutput.push(`<h${remappedLevel}>${content}</h${remappedLevel}>`);
        continue;
      }

      // Plain paragraph
      htmlOutput.push(`<p>${applyInlineFormatting(escapeHTML(line))}</p>`);
    }

    // Final flush
    flushList();
    flushTable();

    return htmlOutput.join("\n");
  }

  // Table Helper
  function convertMarkdownTableToHTML(rows) {
    if (rows.length < 2) return "";

    const escapeHTML = str =>
      str.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const formatMarkdown = str => {
      let formatted = str.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
      return escapeHTMLExceptTags(formatted);
    };

    const escapeHTMLExceptTags = str =>
      str
        .replace(/&/g, "&amp;")
        .replace(/</g, m => (m === "<" ? "<" : "&lt;"))
        .replace(/>/g, m => (m === ">" ? ">" : "&gt;"))
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const headerCells = rows[0].split("|").map(c => formatMarkdown(c.trim())).filter(Boolean);
    const separatorLine = rows[1];
    if (!/^(\|\s*:?-+:?\s*)+\|?$/.test(separatorLine)) return "";

    const bodyRows = rows.slice(2).map(row =>
      row.split("|").map(cell => formatMarkdown(cell.trim())).filter(Boolean)
    );

    const tableStyle = `
      border-collapse: separate;
      border-spacing: 0;
      width: 100%;
      font-size: 14px;
      margin: 1em 0;
      border: 1px solid #ccc;
      border-radius: 8px;
      overflow: hidden;
    `.replace(/\s+/g, " ").trim();

    const baseCellStyle = `
      border-right: 1px solid #e0e0e0;
      border-bottom: 1px solid #e0e0e0;
      padding: 8px;
      text-align: left;
      background: white;
    `.replace(/\s+/g, " ").trim();

    const thStyle = `
      ${baseCellStyle}
      background: #f9f9f9;
      font-weight: bold;
    `.replace(/\s+/g, " ").trim();

    const tdStyle = baseCellStyle;

    const getCellStyle = (i, j, totalRows, totalCols, isHeader = false) => {
      let style = isHeader ? thStyle : tdStyle;

      const isTop = i === 0;
      const isBottom = i === totalRows - 1;
      const isLeft = j === 0;
      const isRight = j === totalCols - 1;

      let radius = "";
      if (isTop && isLeft) radius = "border-top-left-radius: 8px;";
      else if (isTop && isRight) radius = "border-top-right-radius: 8px;";
      else if (isBottom && isLeft) radius = "border-bottom-left-radius: 8px;";
      else if (isBottom && isRight) radius = "border-bottom-right-radius: 8px;";

      return `${style} ${radius}`.trim();
    };

    const totalCols = headerCells.length;
    const totalRows = bodyRows.length + 1;

    const thead = `<thead><tr>${headerCells.map((h, j) =>
      `<th style="${getCellStyle(0, j, totalRows, totalCols, true)}">${h}</th>`).join("")}</tr></thead>`;

    const tbody = `<tbody>${bodyRows.map((row, i) =>
      `<tr>${row.map((cell, j) =>
        `<td style="${getCellStyle(i + 1, j, totalRows, totalCols)}">${cell}</td>`).join("")}</tr>`
    ).join("")}</tbody>`;

    return `
      <div style="overflow-x: auto; width: 100%;">
        <table style="${tableStyle}">${thead}${tbody}</table>
      </div>
    `;
  }

  // Decide content to render
  let content;
  if (!isUser && isReport) {
    content = <NdaReport data={parsed} />;
  } else if (!isUser && isTextJSON) {
    content = (
      <div
        className="prose prose-sm max-w-none"
        dangerouslySetInnerHTML={{ __html: parseFormattedText(parsed.text) }}
      />
    );
  } else {
    content = (
      <div
        className="prose prose-sm max-w-none"
        dangerouslySetInnerHTML={{ __html: parseFormattedText(msg.text || "") }}
      />
    );
  }

  return (
    <div className={`flex ${isUser ? "justify-end" : isReport ? "justify-center" : "justify-start"}`}>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={`${bubbleWidthClass} ${bubblePaddingClass} rounded-2xl text-sm leading-relaxed shadow 
          ${isUser ? "bg-primary text-white" : "bg-white text-gray-800"}`}
      >
        {msg.document && (
          <div className={`mb-2 flex items-center gap-2 rounded-xl px-3 py-2 ${isUser ? "bg-white/15" : "bg-gray-100"}`}>
            {DocIcon && <DocIcon className={`h-4 w-4 ${isUser ? "text-white" : "text-gray-700"}`} />}
            {msg.document.url ? (
              <a
                href={msg.document.url}
                target="_blank"
                rel="noreferrer"
                className={`truncate underline decoration-dotted ${isUser ? "text-white" : "text-gray-800"}`}
                title={msg.document.name}
              >
                {msg.document.name}
              </a>
            ) : (
              <span className="truncate" title={msg.document.name}>{msg.document.name}</span>
            )}
          </div>
        )}
        {content}
      </motion.div>
    </div>
  );
}
