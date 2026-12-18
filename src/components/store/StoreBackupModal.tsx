import React from "react";
import { Database, Download, Upload, RotateCcw, Trash2, AlertTriangle, X } from "lucide-react";

interface StoreBackupModalProps {
  isOpen: boolean;
  showResetModal: boolean;
  isLight: boolean;
  isCloudSynced: boolean;
  canEdit: boolean;
  shelvesCount: number;
  itemsCount: number;
  backupRestoreMessage: string | null;
  onCloseBackup: () => void;
  onOpenResetConfirm: () => void;
  onCloseResetConfirm: () => void;
  onExportBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onResetDefaults: () => void;
  onClearItemsOnly: () => void;
}

export function StoreBackupModal({
  isOpen,
  showResetModal,
  isLight,
  isCloudSynced,
  canEdit,
  shelvesCount,
  itemsCount,
  backupRestoreMessage,
  onCloseBackup,
  onOpenResetConfirm,
  onCloseResetConfirm,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
  onClearItemsOnly,
}: StoreBackupModalProps) {
  return (
    <>
      {isOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseBackup();
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <h4 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-600" />
                Store Room Backup &amp; Data Safety
              </h4>
              <button
                type="button"
                onClick={onCloseBackup}
                className={`cursor-pointer ${isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`space-y-4 text-xs ${isLight ? "text-slate-700" : "text-slate-300"}`}>
              {isCloudSynced ? (
                <p className="leading-relaxed">
                  Your Store Room shelves and ledger entries are synced in real time with <strong>PostgreSQL (Cloud SQL)</strong> for your workspace.
                </p>
              ) : (
                <p className="leading-relaxed">
                  Currently in <strong>Local-Only Mode</strong> (browser keys: <code className="text-amber-600 font-mono font-bold">bu_shelves_v2</code> and <code className="text-amber-600 font-mono font-bold">bu_items_v2</code>). Sign in with Google to sync to Cloud SQL.
                </p>
              )}

              <div
                className={`p-3 rounded-xl border space-y-1 font-mono text-[11px] ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#12141A] border-slate-800"
                }`}
              >
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Shelves:</span>
                  <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{shelvesCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Ledger Entries:</span>
                  <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{itemsCount}</span>
                </div>
              </div>

              {backupRestoreMessage && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    isLight
                      ? "bg-indigo-50 border-indigo-200 text-indigo-900"
                      : "bg-indigo-950/80 border-indigo-500/40 text-indigo-200"
                  }`}
                >
                  {backupRestoreMessage}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm uppercase tracking-wider"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Full JSON Database Backup</span>
                </button>

                {canEdit && (
                  <>
                    <div>
                      <label
                        className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 ${
                          isLight ? "text-slate-600" : "text-slate-400"
                        }`}
                      >
                        Restore Previous Store Backup (.json)
                      </label>
                      <label
                        className={`w-full py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer border text-xs font-bold ${
                          isLight
                            ? "bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800"
                            : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                        }`}
                      >
                        <Upload className="w-4 h-4 text-indigo-600" />
                        <span>Upload &amp; Restore Backup</span>
                        <input
                          type="file"
                          accept=".json"
                          onChange={onImportBackup}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div
                      className={`pt-3 border-t space-y-2 ${
                        isLight ? "border-slate-200" : "border-slate-800"
                      }`}
                    >
                      <span className={`block text-[10px] font-bold uppercase tracking-wider ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                        Store Room Reset Options
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={onOpenResetConfirm}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            isLight
                              ? "border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-700"
                              : "border-rose-900/60 bg-rose-950/20 hover:bg-rose-950/40 text-rose-300"
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset Store Data</span>
                        </button>
                        <button
                          type="button"
                          onClick={onClearItemsOnly}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            isLight
                              ? "border-amber-200 bg-amber-50/80 hover:bg-amber-100 text-amber-700"
                              : "border-amber-900/60 bg-amber-950/20 hover:bg-amber-950/40 text-amber-300"
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear Items (Keep Shelves)</span>
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        Reset safely restores default Store A, Store B, Store C test records or clears logged entries without affecting Bottom Cup data.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showResetModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseResetConfirm();
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 border ${
              isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? "bg-rose-50 text-rose-600 border-rose-200"
                    : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider">
                  Reset Store Room Data?
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Restore clean benchmark shelves and items across Store A, Store B, Store C.
                </p>
              </div>
            </div>

            <p className={`text-xs ${isLight ? "text-slate-600" : "text-slate-400"}`}>
              This only resets the Store Room ledger. Your Bottom Cup manufacturing logs, reels, and production data will remain completely untouched.
            </p>

            <div
              className={`flex items-center justify-end gap-2 pt-2 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={onCloseResetConfirm}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onResetDefaults}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                Confirm Store Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
