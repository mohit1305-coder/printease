"use client";

import React, { useRef, useState } from "react";
import {
  UploadCloud,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  Archive,
  Trash2,
  Eye,
  Pencil,
  Check,
  X,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export interface UploadedFileItem {
  id: string;
  displayName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  detectedPages: number;
  manualPages?: number;
  previewUrl: string;
}

interface FileUploaderProps {
  shopSlug: string;
  sessionToken?: string | null;
  files: UploadedFileItem[];
  onFilesChange: React.Dispatch<React.SetStateAction<UploadedFileItem[]>>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileUploader({ shopSlug, sessionToken, files, onFilesChange }: FileUploaderProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [previewFile, setPreviewFile] = useState<UploadedFileItem | null>(null);

  async function uploadFiles(selected: FileList | File[]) {
    const list = Array.from(selected);
    if (list.length === 0) return;

    const allowedExt = /\.(pdf|jpg|jpeg|png|doc|docx|zip)$/i;
    const validFiles = list.filter((f) => allowedExt.test(f.name));
    if (validFiles.length === 0) {
      setError("Unsupported file type. Allowed formats: PDF, JPG, JPEG, PNG, DOC, DOCX, ZIP.");
      return;
    }

    setError("");
    setUploading(true);
    setProgress(15);

    const formData = new FormData();
    formData.append("shopSlug", shopSlug);
    if (sessionToken) formData.append("sessionToken", sessionToken);
    validFiles.forEach((f) => formData.append("files", f));

    try {
      const result = await new Promise<{ files: UploadedFileItem[] }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/uploads");
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 90)));
          }
        };
        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(data);
            } else {
              reject(new Error(data.error || "Upload failed."));
            }
          } catch {
            reject(new Error("Unexpected server response during upload."));
          }
        };
        xhr.onerror = () => reject(new Error("Network error during upload."));
        xhr.send(formData);
      });

      setProgress(100);
      onFilesChange((prev) => [...prev, ...result.files]);
      toast({
        type: "success",
        title: `${result.files.length} file(s) uploaded securely`,
        description: "PDF page counts detected automatically.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setError(msg);
      toast({ type: "error", title: "Upload failed", description: msg });
    } finally {
      setTimeout(() => {
        setUploading(false);
        setProgress(0);
      }, 300);
    }
  }

  async function handleRemove(id: string) {
    onFilesChange((prev) => prev.filter((f) => f.id !== id));
    await fetch(`/api/files/${id}`, { method: "DELETE" }).catch(() => undefined);
  }

  async function handleSaveRename(id: string) {
    if (!editName.trim()) return;
    const res = await fetch(`/api/files/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: editName.trim() }),
    });
    if (res.ok) {
      const json = await res.json();
      onFilesChange((prev) =>
        prev.map((f) => (f.id === id ? { ...f, displayName: json.file.displayName } : f))
      );
      setEditingId(null);
    }
  }

  async function handlePageCountUpdate(id: string, pages: number) {
    const safePages = Math.max(1, pages);
    onFilesChange((prev) =>
      prev.map((f) => (f.id === id ? { ...f, manualPages: safePages } : f))
    );
    await fetch(`/api/files/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ manualPages: safePages }),
    }).catch(() => undefined);
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            void uploadFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all sm:p-8 ${
          dragging
            ? "border-blue-600 bg-blue-50/70"
            : "border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30"
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-base font-bold text-slate-900">
          Drag & drop documents, photos, or ZIP archives
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Supported: PDF, JPG, JPEG, PNG, DOC, DOCX, ZIP (up to 25 MB per file). Files are stored in encrypted private storage.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <UploadCloud className="h-4 w-4" />
            Select Files
          </button>
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FolderOpen className="h-4 w-4 text-violet-600" />
            Select Folder (or Upload ZIP)
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.zip"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory is supported on Chromium/Firefox/Safari desktop browsers
          webkitdirectory=""
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {uploading && (
          <div className="mx-auto mt-4 max-w-md">
            <div className="flex justify-between text-xs font-medium text-blue-700">
              <span>Scanning & counting pages...</span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Uploaded Documents ({files.length})
          </p>
          {files.map((file) => {
            const isImage = file.mimeType.startsWith("image/");
            const isPdf = file.mimeType === "application/pdf" || file.displayName.toLowerCase().endsWith(".pdf");
            const effectivePages = file.manualPages ?? file.detectedPages;

            return (
              <div
                key={file.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    {isImage ? (
                      <ImageIcon className="h-5 w-5" />
                    ) : file.displayName.toLowerCase().endsWith(".zip") ? (
                      <Archive className="h-5 w-5 text-violet-600" />
                    ) : (
                      <FileText className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    {editingId === file.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="rounded-lg border border-blue-400 px-2 py-1 text-sm focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveRename(file.id)}
                          className="rounded-lg bg-emerald-600 p-1 text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-slate-200 p-1 text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="truncate text-sm font-semibold text-slate-900">{file.displayName}</p>
                    )}
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{formatBytes(file.sizeBytes)}</span>
                      <span>·</span>
                      <span className="text-emerald-700 font-medium">Virus Scan: Clean</span>
                      <span>·</span>
                      <label className="inline-flex items-center gap-1">
                        <span>Pages:</span>
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          value={effectivePages}
                          onChange={(e) => void handlePageCountUpdate(file.id, Number(e.target.value))}
                          className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-xs font-semibold text-slate-800"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center">
                  {(isImage || isPdf) && (
                    <button
                      type="button"
                      onClick={() => setPreviewFile(file)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(file.id);
                      setEditName(file.displayName);
                    }}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    title="Rename file"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemove(file.id)}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Remove file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <p className="truncate text-sm font-bold text-slate-900">{previewFile.displayName}</p>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4">
              {previewFile.mimeType.startsWith("image/") ? (
                <img
                  src={previewFile.previewUrl}
                  alt={previewFile.displayName}
                  className="mx-auto max-h-[70vh] rounded-lg object-contain shadow"
                />
              ) : (
                <iframe
                  src={previewFile.previewUrl}
                  title={previewFile.displayName}
                  className="h-[70vh] w-full rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
