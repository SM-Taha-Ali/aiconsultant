import {
  File, FileText, FileImage, FileAudio, FileVideo,
  FileSpreadsheet, FileArchive
} from "lucide-react";

export const getFileIcon = (filename = "", mime = "") => {
  const name = filename.toLowerCase();
  const ext = name.split(".").pop() || "";
  if (/(png|jpg|jpeg|gif|webp|bmp|tiff)$/.test(ext) || mime.startsWith("image/")) return FileImage;
  if (/(mp3|wav|aac|flac|ogg|m4a)$/.test(ext) || mime.startsWith("audio/")) return FileAudio;
  if (/(mp4|mov|avi|mkv|webm)$/.test(ext) || mime.startsWith("video/")) return FileVideo;
  if (/(xlsx|xls|csv)$/.test(ext)) return FileSpreadsheet;
  if (/(zip|rar|7z|tar|gz)$/.test(ext)) return FileArchive;
  if (/pdf$/.test(ext) || /(doc|docx|rtf|txt|md)$/.test(ext)) return FileText;
  return File;
};

export const bytesToHuman = (n) => {
  if (!n && n !== 0) return "";
  const units = ["B","KB","MB","GB","TB"];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), units.length - 1);
  const v = n / Math.pow(1024, i);
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
};

export const safeJson = async (res) => { try { return await res.json(); } catch { return {}; } };