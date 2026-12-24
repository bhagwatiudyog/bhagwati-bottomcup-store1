import { Layers, FolderPlus, Building2, Trash2 } from "lucide-react";
import { STORE_NAMES, Shelf, StoreEntry, StoreName } from "./types";

interface StoreShelvesTabProps {
  isLight: boolean;
  canEdit: boolean;
  shelves: Shelf[];
  items: StoreEntry[];
  onOpenCreateShelf: () => void;
  onRequestDeleteShelf: (shelf: Shelf) => void;
}

export function StoreShelvesTab({
  isLight,
  canEdit,
  shelves,
  items,
  onOpenCreateShelf,
  onRequestDeleteShelf,
}: StoreShelvesTabProps) {
  return (
    <div
      className={`rounded-2xl p-6 shadow-sm border space-y-6 transition-all ${
        isLight
          ? "bg-white border-slate-200/90"
          : "bg-[#161920] border-slate-800 shadow-xl"
      }`}
    >
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
          isLight ? "border-slate-200" : "border-slate-800"
        }`}
      >
        <div>
          <h3
            className={`text-base font-bold flex items-center gap-2 uppercase tracking-wide ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            <Layers className="w-5 h-5 text-emerald-600" />
            Physical Shelves Directory &bull; {STORE_NAMES.join(", ")}
          </h3>
          <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
            Organize factory floor storage bins, racks, and tooling locations.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={onOpenCreateShelf}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-sm uppercase tracking-wider"
          >
            <FolderPlus className="w-4 h-4" />
            <span>+ Create New Shelf</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {STORE_NAMES.map((st) => {
          const storeShelves = shelves.filter((s) => s.store === st);
          const storeItemsCount = items.filter((i) => i.store === st).length;

          return (
            <div
              key={st}
              className={`rounded-xl p-4 space-y-3 border ${
                isLight ? "bg-slate-50/70 border-slate-200" : "bg-[#0F1115] border-slate-800"
              }`}
            >
              <div
                className={`flex items-center justify-between pb-2 border-b ${
                  isLight ? "border-slate-200" : "border-slate-800/80"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Building2
                    className={`w-4 h-4 ${
                      st === "Store A"
                        ? "text-blue-600"
                        : st === "Store B"
                        ? "text-amber-600"
                        : st === "Repairing / Sizing"
                        ? "text-emerald-600"
                        : "text-indigo-600"
                    }`}
                  />
                  <h4 className={`font-bold text-sm ${isLight ? "text-slate-900" : "text-white"}`}>
                    {st}
                  </h4>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
                    isLight
                      ? "bg-white border-slate-200 text-slate-700"
                      : "bg-slate-900 border-slate-700/80 text-slate-300"
                  }`}
                >
                  {storeShelves.length} Shelves &bull; {storeItemsCount} Logs
                </span>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {storeShelves.map((shelf) => {
                  const shelfEntriesCount = items.filter((i) => i.shelfId === shelf.id).length;
                  return (
                    <div
                      key={shelf.id}
                      className={`p-3 rounded-lg flex items-start justify-between gap-2 transition-all border ${
                        isLight
                          ? "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                          : "bg-[#161920] border-slate-800/80 hover:border-slate-700"
                      }`}
                    >
                      <div className="space-y-1">
                        <div
                          className={`text-xs font-mono font-bold ${
                            isLight ? "text-slate-900" : "text-slate-200"
                          }`}
                        >
                          {shelf.code}
                        </div>
                        {shelf.description && (
                          <p
                            className={`text-[11px] leading-tight ${
                              isLight ? "text-slate-600" : "text-slate-400"
                            }`}
                          >
                            {shelf.description}
                          </p>
                        )}
                        <div
                          className={`text-[10px] font-mono ${
                            isLight ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {shelfEntriesCount} item entries logged
                        </div>
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onRequestDeleteShelf(shelf)}
                          className={`p-1 rounded transition-colors cursor-pointer ${
                            isLight
                              ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              : "text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                          }`}
                          title="Delete Shelf"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {storeShelves.length === 0 && (
                  <div
                    className={`text-center py-6 text-xs ${
                      isLight ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    No shelves defined for {st}.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
