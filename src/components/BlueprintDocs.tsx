import { useState } from "react";
import { Check, Copy, Database, Code, LayoutGrid, Cpu } from "lucide-react";

export default function BlueprintDocs() {
  const [activeTab, setActiveTab] = useState<"architecture" | "schemas" | "logic" | "wireframe">("architecture");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const codeBlocks = {
    ddl: `-- PostgreSQL DDL Schema for Bottom Cup Production & Inventory Tracking

-- 1. Raw Material Purchases Log Table
CREATE TABLE raw_material_purchases (
    id SERIAL PRIMARY KEY,
    arrival_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_mt NUMERIC(10, 3) NOT NULL CHECK (quantity_mt > 0),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexing date for fast lookups
CREATE INDEX idx_purchases_date ON raw_material_purchases(arrival_date);

-- 2. Daily Production Logs Table (MT of finished Bottom Cup product)
CREATE TABLE daily_production_logs (
    id SERIAL PRIMARY KEY,
    production_date DATE NOT NULL UNIQUE,
    line1_mt NUMERIC(10, 3) NOT NULL DEFAULT 0.000 CHECK (line1_mt >= 0),
    line2_mt NUMERIC(10, 3) NOT NULL DEFAULT 0.000 CHECK (line2_mt >= 0),
    line3_mt NUMERIC(10, 3) NOT NULL DEFAULT 0.000 CHECK (line3_mt >= 0),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_production_date ON daily_production_logs(production_date);

-- 3. Live Inventory Balance View (Database-Level State Aggregation)
-- Uses the 1 MT product = 2 MT raw material conversion yield constraint
CREATE OR REPLACE VIEW raw_material_inventory_status AS
WITH total_purchased AS (
    SELECT COALESCE(SUM(quantity_mt), 0) as total_raw_mt
    FROM raw_material_purchases
),
total_consumed AS (
    SELECT COALESCE(SUM((line1_mt + line2_mt + line3_mt) * 2.0), 0) as total_consumed_mt,
           COALESCE(SUM(line1_mt + line2_mt + line3_mt), 0) as total_finished_product_mt,
           COALESCE(SUM(line1_mt + line2_mt + line3_mt), 0) as total_scrap_mt -- 1:1 Product-to-Scrap
    FROM daily_production_logs
)
SELECT 
    p.total_raw_mt as total_purchased_mt,
    c.total_consumed_mt,
    (p.total_raw_mt - c.total_consumed_mt) as current_stock_mt,
    c.total_finished_product_mt,
    c.total_scrap_mt
FROM total_purchased p, total_consumed c;`,

    pythonLogic: `# Python Core Inventory Engine for Daily Burn-rate & Stockout Warning
import datetime
from typing import List, Dict, Any, Optional

def calculate_inventory_metrics(
    purchases: List[Dict[str, Any]], 
    production: List[Dict[str, Any]],
    lead_time_buffer_days: int = 5
) -> Dict[str, Any]:
    """
    Calculates operational KPIs for the Bottom Cup production pipeline.
    - Yield rule: 1 MT finished product requires 2 MT raw materials.
    - Scrap ratio: 50% Yield, 50% Scrap (1:1 Product:Scrap).
    """
    # 1. Calculate cumulative purchase volume (MT)
    total_purchased_mt = sum(float(p['quantity']) for p in purchases)
    
    # 2. Calculate cumulative finished product and consumption (MT)
    total_finished_mt = 0.0
    for log in production:
        total_finished_mt += float(log['line1'] + log['line2'] + log['line3'])
        
    # Yield constraint: 1 MT finished cup = 2 MT raw material consumed
    total_consumed_mt = total_finished_mt * 2.0
    current_stock_mt = max(0.0, total_purchased_mt - total_consumed_mt)
    total_scrap_mt = total_finished_mt # 50% scrap means 1 MT product generates 1 MT scrap

    # 3. Calculate Daily Burn Rate (7-day rolling window)
    # Get last 7 days of production entries to compute actual current velocity
    sorted_production = sorted(production, key=lambda x: x['date'], reverse=True)
    recent_entries = sorted_production[:7]
    
    if recent_entries:
        recent_finished_sum = sum(float(log['line1'] + log['line2'] + log['line3']) for log in recent_entries)
        # Average finished per day * 2 MT raw material per 1 MT finished
        avg_daily_finished = recent_finished_sum / len(recent_entries)
        avg_daily_burn_mt = avg_daily_finished * 2.0
    else:
        avg_daily_burn_mt = 0.0

    # 4. Days of Stock Remaining
    if avg_daily_burn_mt > 0:
        days_remaining = current_stock_mt / avg_daily_burn_mt
    else:
        days_remaining = float('inf')

    # 5. Lead Time Buffer & Stockout Risk Warning
    # Threshold for 5 days of lead time warning
    safety_buffer_mt = avg_daily_burn_mt * lead_time_buffer_days
    is_reorder_risk = current_stock_mt < safety_buffer_mt and avg_daily_burn_mt > 0

    return {
        "current_stock_mt": round(current_stock_mt, 3),
        "avg_daily_burn_mt": round(avg_daily_burn_mt, 3),
        "days_remaining": round(days_remaining, 1) if days_remaining != float('inf') else "N/A",
        "safety_buffer_mt": round(safety_buffer_mt, 3),
        "is_reorder_risk": is_reorder_risk,
        "total_finished_mt": round(total_finished_mt, 3),
        "total_scrap_mt": round(total_scrap_mt, 3)
    }

# Example Output Payload:
# {
#   "current_stock_mt": 30.8,
#   "avg_daily_burn_mt": 2.84,
#   "days_remaining": 10.8,
#   "safety_buffer_mt": 14.2,
#   "is_reorder_risk": False
# }`,

    wireframe: `================================================================================
BOTTOM CUP MANUFACTURING DASHBOARD - SINGLE-PAGE INTERACTIVE WIREFRAME
================================================================================

+------------------------------------------------------------------------------+
| [Header]   BOTTOM CUP PRODUCTION & INVENTORY PORTAL                          |
|            Open Access Panel (Owner • Accountant • Operations)               |
+------------------------------------------------------------------------------+
| [CRITICAL REORDER ALERT] (Appears ONLY if Stock < 5-day Lead Time Buffer)    |
| ⚠️ RUN OUT RISK / REORDER NOW! Only X Days of Raw Stock left (Target: 5 Days) |
+------------------------------------------------------------------------------+
|                                                                              |
|  [SECTION 1: CORE OPERATIONAL KPIs (BENTO CARDS)]                            |
|  +------------------+  +------------------+  +------------------+            |
|  | CURRENT STOCK    |  | DAYS OF STOCK    |  | DAILY BURN RATE  |            |
|  | 30.80 MT         |  | 10.8 Days        |  | 2.84 MT / Day    |            |
|  | (Raw Material)   |  | (Safety: 5 Days) |  | (7-Day Rolling)  |            |
|  +------------------+  +------------------+  +------------------+            |
|                                                                              |
|  [SECTION 2: DUAL-COLUMN WORKSPACE]                                          |
|  +-------------------------------------+  +--------------------------------+ |
|  | COLUMN A: DATA INGESTION (FORMS)    |  | COLUMN B: PRODUCTION ANALYTICS | |
|  |                                     |  |                                | |
|  | > [+] LOG RAW MATERIAL PURCHASE     |  | > PRODUCTION GROUP EFFICIENCY  | |
|  |   - Date of Arrival (YYYY-MM-DD)    |  |   [Interactive Bar/Line Chart] | |
|  |   - Quantity in MT                  |  |   Shows individual Rajkumar,   | |
|  |                                     |  |   Shatrughan, Shivkumar sums.  | |
|  |                                     |  |                                | |
|  | > [+] LOG DAILY PRODUCTION          |  | > WEEKLY ROLLING AVERAGES      | |
|  |   - Date of Run (YYYY-MM-DD)        |  |   Tracks velocity and relative | |
|  |   - Rajkumar group (MT)             |  |   efficiencies.                | |
|  |   - Shatrughan group (MT)           |  |                                | |
|  |   - Shivkumar group (MT)            |  | > PRODUCTION RUN-RATES         | |
|  |                                     |  |   Displays period run-rates.   | |
|  +-------------------------------------+  +--------------------------------+ |
|                                                                              |
|  [SECTION 3: REAL-TIME AUDIT TRAILS & HISTORICAL LOGS]                       |
|  +-------------------------------------+  +--------------------------------+ |
|  | RAW MATERIAL RECEPTIONS LOG         |  | DAILY PRODUCTION LOGS          | |
|  | [Date]  [Qty MT]                    |  | [Date]  [Raj.]  [Shat.]  [Shiv]| |
|  | 07-16   15.00 MT                    |  | 07-18   0.58    0.46    0.65     | |
|  | 07-11   20.00 MT                    |  | 07-17   0.54    0.42    0.58     | |
|  +-------------------------------------+  +--------------------------------+ |
|                                                                              |
|  [SECTION 4: SYSTEM BLUEPRINTS & DDL SCHEMAS]                                |
|  [Architecture Info]   [Postgres DDL Schemas]   [Python Logic]               |
+------------------------------------------------------------------------------+`
  };

  return (
    <div className="bg-[#1A1D23] rounded-2xl border border-slate-800 shadow-xl overflow-hidden" id="blueprint-docs-panel">
      {/* Panel Header */}
      <div className="bg-[#1F232B] px-6 py-5 border-b border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h3 className="text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-400" />
            System Architecture &amp; Database Blueprint
          </h3>
          <p className="text-[11px] text-slate-500 mt-1 uppercase tracking-wide">
            Enterprise database specifications and production scheduling wireframes
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex bg-[#0F1115] p-1 rounded-lg self-start xl:self-center text-[10px] font-bold uppercase">
          <button
            onClick={() => setActiveTab("architecture")}
            className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "architecture"
                ? "bg-[#1A1D23] text-white border border-slate-800"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Architecture
          </button>
          <button
            onClick={() => setActiveTab("schemas")}
            className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "schemas"
                ? "bg-[#1A1D23] text-white border border-slate-800"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            SQL DDL
          </button>
          <button
            onClick={() => setActiveTab("logic")}
            className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "logic"
                ? "bg-[#1A1D23] text-white border border-slate-800"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            Core Logic
          </button>
          <button
            onClick={() => setActiveTab("wireframe")}
            className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "wireframe"
                ? "bg-[#1A1D23] text-white border border-slate-800"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Wireframe
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="p-6">
        {activeTab === "architecture" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-5 rounded-xl bg-[#15181E] border border-slate-800">
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Database Layer</span>
                <h4 className="text-xs font-black text-slate-300 uppercase tracking-wider mt-1.5">Relational Integrity</h4>
                <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                  PostgreSQL manages physical transaction ledgers, applying deep checks and foreign keys to prevent asynchronous drift between raw material inventory and active production runs.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#15181E] border border-slate-800">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Backend Layer</span>
                <h4 className="text-xs font-black text-slate-300 uppercase tracking-wider mt-1.5">Atomicity &amp; APIs</h4>
                <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                  A modern Python or Node.js runtime encapsulates formulas, ensuring the exact 1:2 material conversion ratio and lead-time alert thresholds are compiled server-side.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#15181E] border border-slate-800">
                <span className="text-[10px] font-black uppercase tracking-widest text-violet-400">Client UI Layer</span>
                <h4 className="text-xs font-black text-slate-300 uppercase tracking-wider mt-1.5">Bento Dashboard</h4>
                <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                  The client serves high-frequency charts and forms, operating with state-driven rendering and instant validation indicators to ensure high operational throughput.
                </p>
              </div>
            </div>

            <div className="bg-[#15181E] rounded-xl p-5 border border-slate-800">
              <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest mb-3">Technical Policy &amp; Rules</h4>
              <ul className="space-y-2.5 text-[11px] text-slate-400 leading-relaxed list-disc list-inside font-medium">
                <li>
                  <strong className="text-slate-300">50% Yield Formula:</strong> Bottom Cup production utilizes a strict 50% yield formula. Generating 1 MT of finished goods directly triggers 2 MT of raw material consumption: <code className="bg-[#0F1115] border border-slate-800 px-1.5 py-0.5 rounded text-indigo-400 font-mono text-[10px]">sum(production) * 2.0</code>.
                </li>
                <li>
                  <strong className="text-slate-300">Recycled Scrap Loop:</strong> Since 50% translates to scrap, generated industrial scrap operates on a clean 1:1 ratio relative to finished cups: <code className="bg-[#0F1115] border border-slate-800 px-1.5 py-0.5 rounded text-emerald-400 font-mono text-[10px]">scrap_generated = finished_cups</code>.
                </li>
                <li>
                  <strong className="text-slate-300">Buffer Mechanics:</strong> Deliveries take up to 5 days. Reorder warning thresholds calculate daily average consumption over a 7-day rolling window to notify logistics before raw material hits zero.
                </li>
              </ul>
            </div>
          </div>
        )}

        {activeTab === "schemas" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">PostgreSQL Schema Definition (DDL)</span>
              <button
                onClick={() => handleCopy("ddl", codeBlocks.ddl)}
                className="text-[10px] font-bold uppercase tracking-wider bg-[#1F232B] hover:bg-[#2A2F3A] text-slate-300 border border-slate-800 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {copiedId === "ddl" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied SQL!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy SQL
                  </>
                )}
              </button>
            </div>
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0F1115]">
              <pre className="p-5 text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-[400px] leading-relaxed">
                {codeBlocks.ddl}
              </pre>
            </div>
          </div>
        )}

        {activeTab === "logic" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Python Core Logic Engine</span>
              <button
                onClick={() => handleCopy("pythonLogic", codeBlocks.pythonLogic)}
                className="text-[10px] font-bold uppercase tracking-wider bg-[#1F232B] hover:bg-[#2A2F3A] text-slate-300 border border-slate-800 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {copiedId === "pythonLogic" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied Python!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Code
                  </>
                )}
              </button>
            </div>
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0F1115]">
              <pre className="p-5 text-[11px] font-mono text-indigo-300 overflow-x-auto max-h-[400px] leading-relaxed">
                {codeBlocks.pythonLogic}
              </pre>
            </div>
          </div>
        )}

        {activeTab === "wireframe" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Console Dashboard Wireframe Schema</span>
              <button
                onClick={() => handleCopy("wireframe", codeBlocks.wireframe)}
                className="text-[10px] font-bold uppercase tracking-wider bg-[#1F232B] hover:bg-[#2A2F3A] text-slate-300 border border-slate-800 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {copiedId === "wireframe" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied Wireframe!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Schema
                  </>
                )}
              </button>
            </div>
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0F1115]">
              <pre className="p-5 text-[10px] sm:text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
                {codeBlocks.wireframe}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
