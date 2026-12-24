import React from "react";
import { FolderPlus, Edit2, Trash2, AlertTriangle, X } from "lucide-react";
import { STORE_NAMES, Shelf, StoreEntry, StoreName } from "./types";
import { STANDARD_UNITS, normalizeToISO } from "./utils";

interface StoreModalsProps {
  isLight: boolean;
  shelves: Shelf[];
  // Create Shelf Modal
  showCreateShelfModal: boolean;
  setShowCreateShelfModal: (open: boolean) => void;
  newShelfStore: StoreName;
  setNewShelfStore: (s: StoreName) => void;
  newShelfCode: string;
  setNewShelfCode: (c: string) => void;
  newShelfDesc: string;
  setNewShelfDesc: (d: string) => void;
  onCreateShelfSubmit: (e: React.FormEvent) => void;
  // Edit Record Modal
  editingRecord: StoreEntry | null;
  setEditingRecord: (rec: StoreEntry | null) => void;
  onSaveEditedRecord: (e: React.FormEvent) => void;
  // Delete Record Modal
  recordToDelete: StoreEntry | null;
  setRecordToDelete: (rec: StoreEntry | null) => void;
  onConfirmDeleteRecord: () => void;
  // Delete Shelf Modal
  shelfToDelete: Shelf | null;
  setShelfToDelete: (s: Shelf | null) => void;
  onConfirmDeleteShelf: () => void;
}

export function StoreModals({
  isLight,
  shelves,
  showCreateShelfModal,
  setShowCreateShelfModal,
  newShelfStore,
  setNewShelfStore,
  newShelfCode,
  setNewShelfCode,
  newShelfDesc,
  setNewShelfDesc,
  onCreateShelfSubmit,
  editingRecord,
  setEditingRecord,
  onSaveEditedRecord,
  recordToDelete,
  setRecordToDelete,
  onConfirmDeleteRecord,
  shelfToDelete,
  setShelfToDelete,
  onConfirmDeleteShelf,
}: StoreModalsProps) {
  return (
    <>
      {/* MODAL 1: CREATE NEW SHELF */}
      {showCreateShelfModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateShelfModal(false);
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
                <FolderPlus className="w-4 h-4 text-indigo-600" />
                Create New Store Shelf
              </h4>
              <button
                type="button"
                onClick={() => setShowCreateShelfModal(false)}
                className={`cursor-pointer ${isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onCreateShelfSubmit} className="space-y-4">
              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Store Location
                </label>
                <select
                  value={newShelfStore}
                  onChange={(e) => setNewShelfStore(e.target.value as StoreName)}
                  className={`w-full rounded-xl px-3 py-2 text-xs font-bold focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                  }`}
                >
                  {STORE_NAMES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Shelf Code / Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newShelfCode}
                  onChange={(e) => setNewShelfCode(e.target.value)}
                  placeholder="e.g. A-05 (Die Cutting Bed Spares)"
                  className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500"
                  }`}
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Description / Stored Category
                </label>
                <textarea
                  rows={2}
                  value={newShelfDesc}
                  onChange={(e) => setNewShelfDesc(e.target.value)}
                  placeholder="Optional notes regarding types of parts stored on this rack/shelf"
                  className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500"
                  }`}
                />
              </div>

              <div
                className={`flex items-center justify-end gap-2 pt-2 border-t ${
                  isLight ? "border-slate-200" : "border-slate-800"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setShowCreateShelfModal(false)}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    isLight
                      ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
                >
                  Save Shelf
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT STORE RECORD */}
      {editingRecord && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingRecord(null);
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
                <Edit2 className="w-4 h-4 text-amber-600" />
                Edit Store Record
              </h4>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className={`cursor-pointer ${isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white"}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSaveEditedRecord} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Movement Type
                  </label>
                  <select
                    value={editingRecord.type}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, type: e.target.value as "inward" | "outward" })
                    }
                    className={`w-full rounded-xl px-3 py-2 text-xs font-bold focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    <option value="inward">Inward (+)</option>
                    <option value="outward">Outward (-)</option>
                  </select>
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Date
                  </label>
                  <input
                    type="date"
                    value={normalizeToISO(editingRecord.date) || editingRecord.date}
                    onChange={(e) => setEditingRecord({ ...editingRecord, date: e.target.value })}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Store
                  </label>
                  <select
                    value={editingRecord.store}
                    onChange={(e) => {
                      const nextStore = e.target.value as StoreName;
                      const firstShelf = shelves.find((s) => s.store === nextStore);
                      setEditingRecord({
                        ...editingRecord,
                        store: nextStore,
                        shelfId: firstShelf ? firstShelf.id : "",
                        shelfCode: firstShelf ? firstShelf.code : `${nextStore} - General`,
                      });
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-bold focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    {STORE_NAMES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Shelf
                  </label>
                  <select
                    value={editingRecord.shelfId}
                    onChange={(e) => {
                      const shelf = shelves.find((s) => s.id === e.target.value);
                      setEditingRecord({
                        ...editingRecord,
                        shelfId: e.target.value,
                        shelfCode: shelf ? shelf.code : editingRecord.shelfCode,
                      });
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono text-[11px] focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    {shelves
                      .filter((s) => s.store === editingRecord.store)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code}
                        </option>
                      ))}
                    {!shelves.some((s) => s.store === editingRecord.store && s.id === editingRecord.shelfId) && (
                      <option value={editingRecord.shelfId}>
                        {editingRecord.shelfCode || `${editingRecord.store} - General`}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Product / Item Name
                </label>
                <input
                  type="text"
                  required
                  value={editingRecord.productName}
                  onChange={(e) => setEditingRecord({ ...editingRecord, productName: e.target.value })}
                  className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                      : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingRecord.quantity}
                    onChange={(e) =>
                      setEditingRecord({ ...editingRecord, quantity: parseFloat(e.target.value) || 0 })
                    }
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Unit
                  </label>
                  <select
                    value={editingRecord.unit}
                    onChange={(e) => setEditingRecord({ ...editingRecord, unit: e.target.value })}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-mono focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  >
                    {STANDARD_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Person Name
                  </label>
                  <input
                    type="text"
                    value={editingRecord.personName || ""}
                    onChange={(e) => setEditingRecord({ ...editingRecord, personName: e.target.value })}
                    placeholder="e.g. Ramesh"
                    className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>

                <div>
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    Remarks / Reason
                  </label>
                  <input
                    type="text"
                    value={editingRecord.remarks || ""}
                    onChange={(e) => setEditingRecord({ ...editingRecord, remarks: e.target.value })}
                    placeholder="Optional notes"
                    className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none border ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900 focus:border-indigo-600"
                        : "bg-[#12141A] border-slate-700 text-white focus:border-indigo-500"
                    }`}
                  />
                </div>
              </div>

              <div
                className={`flex items-center justify-end gap-2 pt-2 border-t ${
                  isLight ? "border-slate-200" : "border-slate-800"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    isLight
                      ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE RECORD CONFIRMATION */}
      {recordToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setRecordToDelete(null);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 border ${
              isLight
                ? "bg-white border-rose-200 text-slate-900"
                : "bg-[#1A1D23] border-rose-500/30 text-white"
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
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider">
                  Delete Store Entry?
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  This will remove the entry from the physical store ledger.
                </p>
              </div>
            </div>

            <div
              className={`p-3 rounded-xl border text-xs font-mono space-y-1 ${
                isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-[#12141A] border-slate-800 text-slate-300"
              }`}
            >
              <div>
                Item: <span className="font-bold">{recordToDelete.productName}</span>
              </div>
              <div>
                Qty: <span className="text-amber-700 font-bold">{recordToDelete.quantity} {recordToDelete.unit}</span> ({recordToDelete.type})
              </div>
              <div>
                Location:{" "}
                <span className="text-indigo-700">
                  {recordToDelete.store} &bull;{" "}
                  {shelves.find((s) => s.id === recordToDelete.shelfId)?.code || recordToDelete.shelfCode}
                </span>
              </div>
            </div>

            <div
              className={`flex items-center justify-end gap-2 pt-2 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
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
                onClick={onConfirmDeleteRecord}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                Yes, Delete Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: DELETE SHELF CONFIRMATION */}
      {shelfToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShelfToDelete(null);
          }}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            className={`rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 border ${
              isLight
                ? "bg-white border-rose-200 text-slate-900"
                : "bg-[#1A1D23] border-rose-500/30 text-white"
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
                  Delete Shelf?
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Are you sure you want to remove shelf &ldquo;{shelfToDelete.code}&rdquo; from {shelfToDelete.store}?
                </p>
              </div>
            </div>

            <div
              className={`flex items-center justify-end gap-2 pt-2 border-t ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setShelfToDelete(null)}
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
                onClick={onConfirmDeleteShelf}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                Yes, Delete Shelf
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
