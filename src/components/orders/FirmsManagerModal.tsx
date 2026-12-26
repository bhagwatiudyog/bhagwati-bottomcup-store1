import React, { useState } from "react";
import { Building2, Plus, Edit2, Trash2, X, Check } from "lucide-react";
import { FirmColor, OrderFirm } from "./types";
import { getFirmColorClasses } from "./utils";

interface FirmsManagerModalProps {
  isOpen: boolean;
  firms: OrderFirm[];
  canEdit: boolean;
  onClose: () => void;
  onAddFirm: (firm: Omit<OrderFirm, "id">) => Promise<void> | void;
  onUpdateFirm: (firm: OrderFirm) => Promise<void> | void;
  onDeleteFirm: (firmId: string) => Promise<void> | void;
}

const COLORS: FirmColor[] = ["indigo", "emerald", "amber", "blue", "rose"];

export default function FirmsManagerModal({
  isOpen,
  firms,
  canEdit,
  onClose,
  onAddFirm,
  onUpdateFirm,
  onDeleteFirm,
}: FirmsManagerModalProps) {
  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [gstin, setGstin] = useState("");
  const [color, setColor] = useState<FirmColor>("indigo");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editShortCode, setEditShortCode] = useState("");
  const [editGstin, setEditGstin] = useState("");
  const [editColor, setEditColor] = useState<FirmColor>("indigo");

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !canEdit) return;
    await onAddFirm({
      name: name.trim(),
      shortCode:
        shortCode.trim().toUpperCase() ||
        name
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 3)
          .toUpperCase(),
      gstin: gstin.trim().toUpperCase() || undefined,
      color,
    });
    setName("");
    setShortCode("");
    setGstin("");
    setColor(COLORS[(firms.length + 1) % COLORS.length]);
  };

  const startEdit = (firm: OrderFirm) => {
    setEditingId(firm.id);
    setEditName(firm.name);
    setEditShortCode(firm.shortCode || "");
    setEditGstin(firm.gstin || "");
    setEditColor(firm.color || "indigo");
  };

  const saveEdit = async (firm: OrderFirm) => {
    if (!editName.trim() || !canEdit) return;
    await onUpdateFirm({
      ...firm,
      name: editName.trim(),
      shortCode: editShortCode.trim().toUpperCase() || undefined,
      gstin: editGstin.trim().toUpperCase() || undefined,
      color: editColor,
    });
    setEditingId(null);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden animate-fade-in max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Manage Your Business Firms</h3>
              <p className="text-xs text-slate-500">
                Add or rename the firms used to issue or complete Purchase &amp; Sales Orders
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Existing Firms List */}
          <div className="space-y-2">
            {firms.map((firm) => {
              const cls = getFirmColorClasses(firm.color);
              const isEditing = editingId === firm.id;

              return (
                <div
                  key={firm.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Firm name"
                        className="sm:col-span-2 text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold"
                      />
                      <input
                        type="text"
                        value={editShortCode}
                        onChange={(e) => setEditShortCode(e.target.value)}
                        placeholder="Code (BU)"
                        maxLength={5}
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono uppercase"
                      />
                      <input
                        type="text"
                        value={editGstin}
                        onChange={(e) => setEditGstin(e.target.value)}
                        placeholder="GSTIN (opt.)"
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono uppercase"
                      />
                      <div className="sm:col-span-4 flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Badge:</span>
                          {COLORS.map((c) => {
                            const cCls = getFirmColorClasses(c);
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setEditColor(c)}
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center cursor-pointer ${cCls.bar} ${
                                  editColor === c ? "border-slate-950 scale-110" : "border-white opacity-70"
                                }`}
                              />
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs rounded-lg bg-white border border-slate-200 text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(firm)}
                            className="px-2.5 py-1 text-xs rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold border shrink-0 ${cls.pill}`}
                        >
                          {firm.shortCode || firm.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{firm.name}</div>
                          {firm.gstin && (
                            <div className="text-[10px] font-mono text-slate-500">GSTIN: {firm.gstin}</div>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(firm)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                            title="Rename / edit firm"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {firms.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteFirm(firm.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Remove firm"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add New Firm */}
          {canEdit && (
            <form onSubmit={handleAdd} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                Add Another Firm
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Firm / Company Name *"
                  className="sm:col-span-2 text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value)}
                  placeholder="Short Code (e.g. BP)"
                  maxLength={5}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono uppercase focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="GSTIN (optional)"
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono uppercase focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-600">Color Tag:</span>
                  {COLORS.map((c) => {
                    const cCls = getFirmColorClasses(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${cCls.bar} ${
                          color === c ? "border-slate-950 scale-110" : "border-white opacity-70"
                        }`}
                      />
                    );
                  })}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Firm
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
