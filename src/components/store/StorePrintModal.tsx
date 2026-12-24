import { Printer, FileSpreadsheet, X } from "lucide-react";
import { STORE_NAMES } from "./types";
import { formatToDDMMYY } from "./utils";

interface StorePrintModalProps {
  isOpen: boolean;
  isLight: boolean;
  printStore: string;
  setPrintStore: (val: string) => void;
  printDate: string;
  setPrintDate: (val: string) => void;
  emptyRowCount: number;
  setEmptyRowCount: (val: number) => void;
  onClose: () => void;
  onTriggerPrint: () => void;
}

export function StorePrintModal({
  isOpen,
  isLight,
  printStore,
  setPrintStore,
  printDate,
  setPrintDate,
  emptyRowCount,
  setEmptyRowCount,
  onClose,
  onTriggerPrint,
}: StorePrintModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="print-modal-container print-modal-overlay fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
    >
      {/* Print CSS styles to ensure flawless A4 paper output in every browser/iframe */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              #app-root-container > header,
              #app-root-container > footer,
              #app-root-container > div:first-child,
              #bhagwati-store-room-root > *:not(.print-modal-container),
              .print-controls-bar,
              .print-modal-header,
              .print-close-btn,
              .print-modal-footer,
              .print-context-banner,
              .print\\:hidden,
              .no-print {
                display: none !important;
              }

              body, html {
                background: white !important;
                color: black !important;
                height: auto !important;
                overflow: visible !important;
                margin: 0 !important;
                padding: 0 !important;
              }

              #root, #app-root-container, main, #bhagwati-store-room-root {
                padding: 0 !important;
                margin: 0 !important;
                width: 100% !important;
                overflow: visible !important;
                display: block !important;
                background: white !important;
              }

              .print-modal-overlay {
                position: static !important;
                inset: auto !important;
                background: white !important;
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                display: block !important;
                width: 100% !important;
              }

              .print-modal-card {
                position: static !important;
                max-width: 100% !important;
                width: 100% !important;
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
                margin: 0 !important;
                background: white !important;
                color: black !important;
                display: block !important;
              }

              #printable-daily-logbook {
                display: block !important;
                position: static !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                background: white !important;
                color: black !important;
                border: none !important;
                box-shadow: none !important;
              }

              @page {
                size: A4 portrait;
                margin: 8mm 6mm;
              }
            }
          `,
        }}
      />

      {/* Prominent Floating Close Button */}
      <button
        type="button"
        onClick={onClose}
        className="print-close-btn fixed top-3 right-3 sm:top-5 sm:right-6 z-[80] bg-rose-600 hover:bg-rose-700 active:scale-95 text-white px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-2xl flex items-center gap-2 cursor-pointer transition-all border border-rose-300 print:hidden"
        title="Close Sheet Preview (or press Escape)"
      >
        <X className="w-4 h-4 stroke-[2.5]" />
        <span>Close Sheet (Esc)</span>
      </button>

      <div
        className={`print-modal-card rounded-2xl p-4 sm:p-6 max-w-5xl w-full shadow-2xl space-y-5 my-4 border relative ${
          isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1A1D23] border-slate-800 text-white"
        }`}
      >
        {/* Modal Header */}
        <div
          className={`print-modal-header flex items-center justify-between pb-3 border-b sticky top-0 bg-inherit z-10 ${
            isLight ? "border-slate-200" : "border-slate-800"
          }`}
        >
          <div>
            <h4 className="text-base font-black uppercase tracking-wider flex items-center gap-2">
              <Printer className="w-5 h-5 text-amber-600" />
              Printable Daily Store Room Logbook &amp; Register
            </h4>
            <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              Official A4 format with empty date column ready for shopfloor handwriting, stock inward/outward records, and supervisor sign-offs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              isLight
                ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
            }`}
            title="Close Sheet"
          >
            <X className="w-4 h-4" />
            <span>Close (Esc)</span>
          </button>
        </div>

        {/* Sub-Header Notice Banner */}
        <div
          className={`print-context-banner p-3 rounded-xl border flex items-center justify-between text-xs ${
            isLight
              ? "bg-amber-50/80 border-amber-200 text-amber-900"
              : "bg-amber-950/20 border-amber-500/30 text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Shopfloor Logbook Active:</strong> Date column is empty for pen entry. Adjust rows or store filter below, then click Print Document or press Ctrl + P.
            </span>
          </div>
          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-black/10">
            A4 PORTRAIT
          </span>
        </div>

        {/* Print Controls Bar */}
        <div
          className={`print-controls-bar flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border text-xs ${
            isLight ? "bg-slate-50 border-slate-200 text-slate-800" : "bg-[#12141A] border-slate-800 text-white"
          }`}
        >
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label
                className={`text-[10px] uppercase font-mono block mb-1 font-bold ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}
              >
                Store Location
              </label>
              <select
                value={printStore}
                onChange={(e) => setPrintStore(e.target.value)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900"
                    : "bg-[#161920] border-slate-700 text-white"
                }`}
              >
                <option value="All Stores">All Stores</option>
                {STORE_NAMES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className={`text-[10px] uppercase font-mono block mb-1 font-bold ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}
              >
                Register Header Date
              </label>
              <input
                type="date"
                value={printDate}
                onChange={(e) => setPrintDate(e.target.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-mono border ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900"
                    : "bg-[#161920] border-slate-700 text-white"
                }`}
              />
            </div>

            <div>
              <label
                className={`text-[10px] uppercase font-mono block mb-1 font-bold ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}
              >
                Blank Rows Count
              </label>
              <select
                value={emptyRowCount}
                onChange={(e) => setEmptyRowCount(Number(e.target.value))}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold border ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900"
                    : "bg-[#161920] border-slate-700 text-white"
                }`}
              >
                <option value={18}>18 Rows (Spacious Lines)</option>
                <option value={22}>22 Rows (Standard A4 Page)</option>
                <option value={25}>25 Rows (High-Density A4)</option>
                <option value={30}>30 Rows (Extended Shift Register)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isLight
                  ? "bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
              }`}
            >
              Close
            </button>
            <button
              type="button"
              onClick={onTriggerPrint}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
              title="Print blank logbook or save as PDF"
            >
              <Printer className="w-4 h-4" />
              <span>Print Document (Ctrl + P)</span>
            </button>
          </div>
        </div>

        {/* Printable Paper Document Container */}
        <div
          id="printable-daily-logbook"
          className="bg-white text-black p-6 sm:p-8 rounded-lg shadow-xs font-sans border border-slate-300 print:border-none print:shadow-none print:p-0"
        >
          <div className="border-b-2 border-black pb-3 mb-3 text-center">
            <div className="flex items-center justify-between text-[10px] font-mono font-bold text-gray-700 border-b border-gray-300 pb-1 mb-2">
              <span>BHAGWATI UDYOG &bull; MANUFACTURING &amp; PRESS DIVISION</span>
              <span>FORM NO: BU-STR-LOG-01</span>
              <span>QUALITY / STORE LOGBOOK</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-black">
              DAILY STORE ROOM LOGBOOK &amp; MATERIAL MOVEMENT REGISTER
            </h1>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-800 mt-0.5">
              Official Shopfloor Clipboard Register for Manual Physical Logging
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono mt-3 border border-black p-2 bg-gray-50 text-left font-semibold">
              <div>
                <span className="text-gray-600 block text-[9px] uppercase">Store Location:</span>
                <strong className="text-black text-xs">{printStore}</strong>
              </div>
              <div>
                <span className="text-gray-600 block text-[9px] uppercase">Register Date:</span>
                <strong className="text-black text-xs">{formatToDDMMYY(printDate)} ({printDate})</strong>
              </div>
              <div>
                <span className="text-gray-600 block text-[9px] uppercase">Shift:</span>
                <span className="text-black text-[10px]">[ ] 1st (07-15) [ ] 2nd (15-23) [ ] 3rd</span>
              </div>
              <div>
                <span className="text-gray-600 block text-[9px] uppercase">Sheet Register ID:</span>
                <strong className="text-black text-xs font-mono">BU-STR-{printDate.replace(/-/g, "")}</strong>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <table className="w-full text-left text-[11px] border-collapse border-2 border-black">
              <thead>
                <tr className="bg-gray-200 border-b-2 border-black text-black font-bold text-center">
                  <th className="border border-black p-1.5 w-8">#</th>
                  <th className="border border-black p-1.5 w-20">
                    Date
                    <span className="block text-[8px] font-normal text-gray-700">DD/MM/YY</span>
                  </th>
                  <th className="border border-black p-1.5 w-16">Store</th>
                  <th className="border border-black p-1.5 w-24">Shelf / Rack</th>
                  <th className="border border-black p-1.5 text-left pl-2">Product / Material Description</th>
                  <th className="border border-black p-1.5 w-14 text-center">Inward<br /><span className="text-[8px] font-normal">[ &#10004; IN ]</span></th>
                  <th className="border border-black p-1.5 w-14 text-center">Outward<br /><span className="text-[8px] font-normal">[ &#10004; OUT ]</span></th>
                  <th className="border border-black p-1.5 w-16 text-right pr-2">Qty</th>
                  <th className="border border-black p-1.5 w-14 text-center">Unit</th>
                  <th className="border border-black p-1.5 w-28 text-left pl-2">Handled By / Person Name</th>
                  <th className="border border-black p-1.5 w-24 text-center">Signature</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: emptyRowCount }).map((_, idx) => (
                  <tr key={`blank-row-${idx}`} className="border-b border-black h-8 leading-tight">
                    <td className="border border-black p-1 text-center font-mono text-gray-600 font-bold text-[10px]">
                      {idx + 1}
                    </td>
                    <td className="border border-black p-1 text-center font-mono text-[10px]">&nbsp;</td>
                    <td className="border border-black p-1 text-center font-bold text-[10px]">
                      {printStore !== "All Stores" ? printStore : ""}
                    </td>
                    <td className="border border-black p-1 font-mono text-[10px]"></td>
                    <td className="border border-black p-1"></td>
                    <td className="border border-black p-1 text-center text-gray-500 font-mono text-xs font-bold">[ &nbsp; ]</td>
                    <td className="border border-black p-1 text-center text-gray-500 font-mono text-xs font-bold">[ &nbsp; ]</td>
                    <td className="border border-black p-1 text-right"></td>
                    <td className="border border-black p-1 text-center text-gray-400 text-[10px]">
                      {idx === 0 ? "Pcs/Kg" : ""}
                    </td>
                    <td className="border border-black p-1"></td>
                    <td className="border border-black p-1 text-center text-gray-300">____________</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-4 border border-black p-2.5 text-[10px] font-mono bg-gray-50">
              <div>
                <p className="font-bold uppercase text-black mb-1">Shift Inward / Outward Summary Tally:</p>
                <div className="flex gap-4">
                  <span>Total Inward Items: [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]</span>
                  <span>Total Outward Items: [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]</span>
                </div>
              </div>
              <div>
                <p className="font-bold uppercase text-black mb-1">Floor Handover Notes / Discrepancies:</p>
                <div className="border-b border-gray-400 pb-3"></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-5 mt-3 border-t-2 border-black text-center text-[10px] font-bold uppercase tracking-wider">
            <div>
              <div className="border-b border-dashed border-black pb-8"></div>
              <p className="mt-1.5 text-black">Storekeeper / Log Incharge</p>
              <p className="text-[8px] font-normal text-gray-600 font-mono">Sign &amp; Employee ID</p>
            </div>
            <div>
              <div className="border-b border-dashed border-black pb-8"></div>
              <p className="mt-1.5 text-black">Plant Production Manager</p>
              <p className="text-[8px] font-normal text-gray-600 font-mono">Verified &amp; Reconciled</p>
            </div>
            <div>
              <div className="border-b border-dashed border-black pb-8"></div>
              <p className="mt-1.5 text-black">Security / Gate Audit Officer</p>
              <p className="text-[8px] font-normal text-gray-600 font-mono">Material Gate Pass Check</p>
            </div>
          </div>
        </div>

        {/* Modal Bottom Footer Actions */}
        <div
          className={`print-modal-footer flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t ${
            isLight ? "border-slate-200" : "border-slate-800"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border ${
              isLight
                ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300"
                : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
            }`}
          >
            <X className="w-4 h-4" />
            <span>Close Log Sheet [Esc]</span>
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onTriggerPrint}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Blank Logbook (Ctrl + P)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
