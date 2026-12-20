import { useState, FormEvent, useEffect } from "react";
import { PlusCircle, ShoppingBag, Factory, AlertCircle, Info, CheckCircle2 } from "lucide-react";
import { PurchaseLog, ProductionLog } from "../types";
import { getRawConsumedForRun, getScrapForRun, getEffectiveYieldPercent, formatLocalISO } from "../utils/production";

interface LogFormsProps {
  onAddPurchase: (purchase: Omit<PurchaseLog, "id">) => void;
  onAddProduction: (production: Omit<ProductionLog, "id">) => void;
  knownSuppliers?: string[];
  canEdit?: boolean;
}

export default function LogForms({
  onAddPurchase,
  onAddProduction,
  knownSuppliers = [],
  canEdit = true,
}: LogFormsProps) {
  const [activeForm, setActiveForm] = useState<"production" | "purchase">("production");

  // Purchase Form State
  const [purchaseDate, setPurchaseDate] = useState(() => formatLocalISO(new Date()));
  const [purchaseQty, setPurchaseQty] = useState("");
  const [supplier, setSupplier] = useState("Standard");
  const [costPerTon, setCostPerTon] = useState("");
  const [commission, setCommission] = useState("");
  const [purchaseNotes, setPurchaseNotes] = useState("");
  const [purchaseStatus, setPurchaseStatus] = useState<"delivered" | "pending">("delivered");
  const [purchaseError, setPurchaseError] = useState("");
  const [purchaseSuccess, setPurchaseSuccess] = useState("");

  // Production Form State
  const [prodDate, setProdDate] = useState(() => formatLocalISO(new Date()));
  const [line1Qty, setLine1Qty] = useState("");
  const [line2Qty, setLine2Qty] = useState("");
  const [line3Qty, setLine3Qty] = useState("");
  const [productSpec, setProductSpec] = useState("");
  const [rawConsumedInput, setRawConsumedInput] = useState("");
  const [yieldPercentInput, setYieldPercentInput] = useState("");
  const [prodNotes, setProdNotes] = useState("");
  const [prodError, setProdError] = useState("");
  const [prodSuccess, setProdSuccess] = useState("");

  useEffect(() => {
    if (purchaseSuccess) {
      const t = setTimeout(() => setPurchaseSuccess(""), 4000);
      return () => clearTimeout(t);
    }
  }, [purchaseSuccess]);

  useEffect(() => {
    if (prodSuccess) {
      const t = setTimeout(() => setProdSuccess(""), 4000);
      return () => clearTimeout(t);
    }
  }, [prodSuccess]);

  const handlePurchaseSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPurchaseError("");
    setPurchaseSuccess("");

    const qtyNum = parseFloat(purchaseQty);
    if (!purchaseDate) {
      setPurchaseError("Please select a valid arrival date.");
      return;
    }
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setPurchaseError("Purchase quantity must be a positive number (MT).");
      return;
    }

    const costNum = costPerTon ? parseFloat(costPerTon) : undefined;
    const commissionNum = commission.trim() !== "" ? parseFloat(commission) : NaN;
    if (isNaN(commissionNum) || commissionNum < 0) {
      setPurchaseError("Commission + Freight (₹/MT) is required (enter 0 if none).");
      return;
    }

    onAddPurchase({
      date: purchaseDate,
      quantity: qtyNum,
      supplier: supplier.trim() || "Standard",
      costPerTon: !isNaN(costNum as number) ? costNum : undefined,
      commission: commissionNum,
      notes: purchaseNotes.trim() || undefined,
      status: purchaseStatus,
    });

    setPurchaseQty("");
    setCostPerTon("");
    setCommission("");
    setPurchaseNotes("");
    setPurchaseSuccess(
      purchaseStatus === "delivered"
        ? `Logged raw material reception of ${qtyNum.toFixed(2)} MT.`
        : `Scheduled incoming consignment of ${qtyNum.toFixed(2)} MT on ${purchaseDate}.`
    );
  };

  const handleProductionSubmit = (e: FormEvent) => {
    e.preventDefault();
    setProdError("");
    setProdSuccess("");

    const l1 = parseFloat(line1Qty) || 0;
    const l2 = parseFloat(line2Qty) || 0;
    const l3 = parseFloat(line3Qty) || 0;
    const rawNum = rawConsumedInput.trim() ? parseFloat(rawConsumedInput) : undefined;
    const yieldNum = yieldPercentInput.trim() ? parseFloat(yieldPercentInput) : undefined;

    if (!prodDate) {
      setProdError("Please select a production date.");
      return;
    }
    if (l1 < 0 || l2 < 0 || l3 < 0) {
      setProdError("Production quantities cannot be negative numbers.");
      return;
    }
    if (l1 + l2 + l3 === 0) {
      setProdError("At least one production line must have an output greater than 0 MT.");
      return;
    }
    if (rawNum !== undefined && (isNaN(rawNum) || rawNum <= 0)) {
      setProdError("Actual Raw Consumed must be a positive number (MT).");
      return;
    }
    if (yieldNum !== undefined && (isNaN(yieldNum) || yieldNum <= 0 || yieldNum > 100)) {
      setProdError("Yield % must be between 1 and 100.");
      return;
    }

    onAddProduction({
      date: prodDate,
      line1: l1,
      line2: l2,
      line3: l3,
      rawConsumed: rawNum,
      yieldPercent: yieldNum,
      productSpec: productSpec.trim() || undefined,
      notes: prodNotes.trim() || undefined,
    });

    const totalFinished = l1 + l2 + l3;
    setLine1Qty("");
    setLine2Qty("");
    setLine3Qty("");
    setProductSpec("");
    setRawConsumedInput("");
    setYieldPercentInput("");
    setProdNotes("");
    setProdSuccess(`Logged production run: ${totalFinished.toFixed(2)} MT of finished Bottom Cups.`);
  };

  const previewLog = {
    line1: parseFloat(line1Qty) || 0,
    line2: parseFloat(line2Qty) || 0,
    line3: parseFloat(line3Qty) || 0,
    rawConsumed: rawConsumedInput.trim() ? parseFloat(rawConsumedInput) : undefined,
    yieldPercent: yieldPercentInput.trim() ? parseFloat(yieldPercentInput) : undefined,
  };
  const previewLineSum = previewLog.line1 + previewLog.line2 + previewLog.line3;
  const previewRawConsumption = getRawConsumedForRun(previewLog);
  const previewScrapYield = getScrapForRun(previewLog);
  const previewEffectiveYield = getEffectiveYieldPercent(previewLog);

  const inputBase =
    "w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50/60 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all text-slate-900";

  return (
    <div
      className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden h-full flex flex-col"
      id="data-ingestion-module"
    >
      {/* Header */}
      <div className="border-b border-slate-100 p-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 flex items-center justify-center shrink-0">
            <PlusCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Data Ingestion Terminal
            </h3>
            <p className="text-xs text-slate-500">
              Log raw deliveries, consignments, or daily shift output
            </p>
          </div>
        </div>

        <div className="flex bg-slate-100/90 p-1 rounded-xl mt-4 text-xs font-semibold gap-1">
          <button
            type="button"
            onClick={() => setActiveForm("production")}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeForm === "production"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Factory className="w-3.5 h-3.5 text-indigo-600" />
            <span>Production Run</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveForm("purchase")}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeForm === "purchase"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
            <span>Raw Delivery / Consignment</span>
          </button>
        </div>
      </div>

      {/* Forms Workspace */}
      <div className="p-5 flex-1 flex flex-col">
        {!canEdit && (
          <div className="bg-amber-50 text-amber-800 text-xs p-3 rounded-xl flex items-center gap-2 border border-amber-200 mb-4 font-mono">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span>VIEW ONLY: Data ingestion is disabled for your account.</span>
          </div>
        )}

        <fieldset disabled={!canEdit} className="contents">
          {activeForm === "purchase" ? (
            <form onSubmit={handlePurchaseSubmit} className="space-y-4 flex flex-col h-full justify-between" id="purchase-form">
              <div className="space-y-3.5">
                {purchaseError && (
                  <div className="bg-rose-50 text-rose-800 text-xs p-3 rounded-xl flex items-center gap-2 border border-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{purchaseError}</span>
                  </div>
                )}

                {purchaseSuccess && (
                  <div className="bg-emerald-50 text-emerald-800 text-xs p-3 rounded-xl flex items-center gap-2 border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{purchaseSuccess}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Delivery Status
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPurchaseStatus("delivered")}
                      className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        purchaseStatus === "delivered"
                          ? "bg-white text-indigo-700 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Delivered Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => setPurchaseStatus("pending")}
                      className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        purchaseStatus === "pending"
                          ? "bg-white text-amber-800 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Pending Consignment
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {purchaseStatus === "delivered" ? "Date of Arrival" : "Expected Arrival Date"} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className={`${inputBase} font-mono`}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {purchaseStatus === "delivered" ? "Quantity Received (MT)" : "Expected Quantity (MT)"} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        placeholder="e.g. 15.50"
                        value={purchaseQty}
                        onChange={(e) => setPurchaseQty(e.target.value)}
                        className={`${inputBase} pr-10 font-mono font-bold`}
                        required
                      />
                      <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 font-bold pointer-events-none">
                        MT
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Supplier / Party
                    </label>
                    <input
                      type="text"
                      list="known-suppliers-list"
                      placeholder="e.g. Apex Steel & Alloys"
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                      className={inputBase}
                    />
                    {knownSuppliers.length > 0 && (
                      <datalist id="known-suppliers-list">
                        {knownSuppliers.map((name) => (
                          <option key={name} value={name} />
                        ))}
                      </datalist>
                    )}
                  </div>
                </div>

                {knownSuppliers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Quick select:
                    </span>
                    {knownSuppliers.slice(0, 6).map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setSupplier(name)}
                        className={`text-[11px] px-2 py-0.5 rounded-lg border transition-colors ${
                          supplier.trim() === name
                            ? "bg-slate-900 text-white border-slate-900 font-semibold"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Rate / Cost (&#8377; / MT) <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500 pointer-events-none">
                        &#8377;
                      </span>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="e.g. 68500"
                        value={costPerTon}
                        onChange={(e) => setCostPerTon(e.target.value)}
                        className={`${inputBase} pl-7 pr-14 font-mono`}
                      />
                      <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 font-semibold pointer-events-none">
                        INR/MT
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Commission + Freight (&#8377; / MT) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500 pointer-events-none">
                        &#8377;
                      </span>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="e.g. 300"
                        value={commission}
                        onChange={(e) => setCommission(e.target.value)}
                        className={`${inputBase} pl-7 pr-14 font-mono`}
                        required
                      />
                      <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 font-semibold pointer-events-none">
                        INR/MT
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {purchaseStatus === "delivered" ? "Arrival Notes" : "Consignment Notes"}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={
                      purchaseStatus === "delivered"
                        ? "Carrier details, bill of lading, quality notes..."
                        : "Order references, buffer planning, dispatch details..."
                    }
                    value={purchaseNotes}
                    onChange={(e) => setPurchaseNotes(e.target.value)}
                    className={`${inputBase} resize-none`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className={`w-full py-2.5 text-white font-semibold text-xs rounded-xl transition-all shadow-xs cursor-pointer mt-4 ${
                  purchaseStatus === "delivered"
                    ? "bg-indigo-600 hover:bg-indigo-700"
                    : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {purchaseStatus === "delivered" ? "Log Raw Material Reception" : "Schedule Pending Consignment"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleProductionSubmit} className="space-y-4 flex flex-col h-full justify-between" id="production-form">
              <div className="space-y-3.5">
                {prodError && (
                  <div className="bg-rose-50 text-rose-800 text-xs p-3 rounded-xl flex items-center gap-2 border border-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{prodError}</span>
                  </div>
                )}

                {prodSuccess && (
                  <div className="bg-emerald-50 text-emerald-800 text-xs p-3 rounded-xl flex items-center gap-2 border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{prodSuccess}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Production Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={prodDate}
                    onChange={(e) => setProdDate(e.target.value)}
                    className={`${inputBase} font-mono`}
                    required
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-indigo-700 mb-1">
                      Rajkumar (MT)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={line1Qty}
                      onChange={(e) => setLine1Qty(e.target.value)}
                      className={`${inputBase} font-mono font-bold text-center`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-700 mb-1">
                      Shatrughan (MT)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={line2Qty}
                      onChange={(e) => setLine2Qty(e.target.value)}
                      className={`${inputBase} font-mono font-bold text-center`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-amber-700 mb-1">
                      Shivkumar (MT)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={line3Qty}
                      onChange={(e) => setLine3Qty(e.target.value)}
                      className={`${inputBase} font-mono font-bold text-center`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Product / Size Spec
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 52mm / 0.25mm"
                      value={productSpec}
                      onChange={(e) => setProductSpec(e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Actual Raw Used (MT)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={`Auto (${(previewLineSum * 2).toFixed(2)})`}
                      value={rawConsumedInput}
                      onChange={(e) => setRawConsumedInput(e.target.value)}
                      className={`${inputBase} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Yield % <span className="text-slate-400 font-normal">(def. 50%)</span>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="100"
                      placeholder="50"
                      value={yieldPercentInput}
                      onChange={(e) => setYieldPercentInput(e.target.value)}
                      disabled={Boolean(rawConsumedInput.trim())}
                      className={`${inputBase} font-mono disabled:opacity-50`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Production Notes
                  </label>
                  <textarea
                    rows={1}
                    placeholder="Shift details, downtime, calibration notes..."
                    value={prodNotes}
                    onChange={(e) => setProdNotes(e.target.value)}
                    className={`${inputBase} resize-none`}
                  />
                </div>

                {/* Live Conversion Summary */}
                <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-3 flex flex-col gap-2">
                  <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-indigo-600" />
                    Conversion Preview ({previewEffectiveYield.toFixed(1)}% Yield)
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                      <span className="text-[10px] font-medium text-slate-500 block">Finished</span>
                      <span className="text-xs font-bold text-slate-900 font-mono mt-0.5 block">
                        {previewLineSum.toFixed(2)} MT
                      </span>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                      <span className="text-[10px] font-medium text-slate-500 block">Raw Used</span>
                      <span className="text-xs font-bold text-amber-700 font-mono mt-0.5 block">
                        -{previewRawConsumption.toFixed(2)} MT
                      </span>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                      <span className="text-[10px] font-medium text-slate-500 block">Scrap</span>
                      <span className="text-xs font-bold text-slate-700 font-mono mt-0.5 block">
                        +{previewScrapYield.toFixed(2)} MT
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl transition-all shadow-xs cursor-pointer mt-4"
              >
                Add Daily Production Entry
              </button>
            </form>
          )}
        </fieldset>
      </div>
    </div>
  );
}
