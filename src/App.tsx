import React, { useState, useEffect } from "react";
import {
  Factory,
  Database,
  RefreshCw,
  TrendingUp,
  User,
  ShieldCheck,
  Building,
  Share2,
  Download,
  Upload,
  Check,
  Users,
  UserPlus,
  Trash2,
  UserCheck,
  Globe,
  Lock,
  Eye,
  AlertTriangle,
  X,
  Copy,
  ExternalLink,
  Boxes,
  RotateCcw,
} from "lucide-react";
import { onAuthStateChanged, getRedirectResult, signOut, User as FirebaseUser } from "firebase/auth";
import { auth } from "./lib/firebase.ts";
import { initialPurchaseLogs, initialProductionLogs } from "./data/sampleData";
import { PurchaseLog, ProductionLog, DashboardMetrics } from "./types";
import KPISection from "./components/KPISection";
import LogForms from "./components/LogForms";
import ProductionCharts from "./components/ProductionCharts";
import LogsTable from "./components/LogsTable";
import StoreRoomManagement from "./components/StoreRoomManagement";
import AuthModal from "./components/AuthModal";
import {
  getFinishedOutput,
  getRawConsumedForRun,
  getScrapForRun,
  computeCalendar7DayBurnRate,
} from "./utils/production";
export default function App() {
  // Navigation state (Factory Operations vs Store Room Management)
  const [activeTab, setActiveTab] = useState<"operations" | "store-room">("operations");

  // Auth state - default supervisor session to true so user always has instant access
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [supervisorSession, setSupervisorSession] = useState<boolean>(() => {
    return localStorage.getItem("bu_supervisor_session_active") !== "false";
  });
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Operational logs state - initialized with authentic historical Bottom Cup data as of 29-10-26
  const [purchases, setPurchases] = useState<PurchaseLog[]>(() => {
    try {
      const isRestored = localStorage.getItem("bu_ops_benchmark_restored_291026_v4");
      const saved = localStorage.getItem("bu_ops_purchases_v1");
      if (isRestored && saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    localStorage.setItem("bu_ops_benchmark_restored_291026_v4", "true");
    localStorage.setItem("bu_ops_purchases_v1", JSON.stringify(initialPurchaseLogs));
    return initialPurchaseLogs;
  });
  const [production, setProduction] = useState<ProductionLog[]>(() => {
    try {
      const isRestored = localStorage.getItem("bu_ops_benchmark_restored_291026_v4");
      const saved = localStorage.getItem("bu_ops_production_v1");
      if (isRestored && saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    localStorage.setItem("bu_ops_benchmark_restored_291026_v4", "true");
    localStorage.setItem("bu_ops_production_v1", JSON.stringify(initialProductionLogs));
    return initialProductionLogs;
  });

  // Team collaboration state
  const [workspaceInfo, setWorkspaceInfo] = useState<{
    ownerId: number;
    ownerEmail: string;
    isCollaborative: boolean;
    websiteUrl: string | null;
    canEdit?: boolean;
  } | null>(null);
  const [teamMembersList, setTeamMembersList] = useState<{ id: number; memberEmail: string; createdAt: string }[]>([]);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [editingWebsiteUrl, setEditingWebsiteUrl] = useState("");
  const [updatingWebsite, setUpdatingWebsite] = useState(false);
  const [websiteSuccess, setWebsiteSuccess] = useState(false);

  // In-App Toast Notification State (replaces window.alert)
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" | "warning" } | null>(null);

  // Custom Confirmation Modals (replaces window.confirm)
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<{ id: number; email: string } | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Toast Auto-dismiss
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = (message: string, type: "success" | "error" | "info" | "warning" = "info") => {
    setToast({ message, type });
  };

  // Monitor auth state changes and handle redirect sign-in results
  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          showToast(`Signed in as ${result.user.email || result.user.displayName || "User"}!`, "success");
        }
      })
      .catch((error: any) => {
        console.error("Redirect sign-in error:", error);
        if (error?.code === "auth/unauthorized-domain") {
          setShowAuthModal(true);
        } else if (error?.message) {
          showToast(error.message, "error");
        }
      });

    const unsubscribe = onAuthStateChanged(auth, (usr) => {
      setUser(usr);
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  // Fetch operational data from PostgreSQL/Cloud SQL once logged in, or load local storage / defaults
  useEffect(() => {
    if (!user) {
      try {
        const isRestored = localStorage.getItem("bu_ops_benchmark_restored_291026_v4");
        const savedPurchases = localStorage.getItem("bu_ops_purchases_v1");
        const savedProduction = localStorage.getItem("bu_ops_production_v1");
        const parsedPurchases = savedPurchases ? JSON.parse(savedPurchases) : null;
        const parsedProduction = savedProduction ? JSON.parse(savedProduction) : null;

        if (
          isRestored &&
          Array.isArray(parsedPurchases) &&
          parsedPurchases.length > 0 &&
          Array.isArray(parsedProduction) &&
          parsedProduction.length > 0
        ) {
          setPurchases(parsedPurchases);
          setProduction(parsedProduction);
        } else {
          setPurchases(initialPurchaseLogs);
          setProduction(initialProductionLogs);
          localStorage.setItem("bu_ops_benchmark_restored_291026_v4", "true");
          localStorage.setItem("bu_ops_purchases_v1", JSON.stringify(initialPurchaseLogs));
          localStorage.setItem("bu_ops_production_v1", JSON.stringify(initialProductionLogs));
        }
      } catch {
        setPurchases(initialPurchaseLogs);
        setProduction(initialProductionLogs);
        localStorage.setItem("bu_ops_benchmark_restored_291026_v4", "true");
        localStorage.setItem("bu_ops_purchases_v1", JSON.stringify(initialPurchaseLogs));
        localStorage.setItem("bu_ops_production_v1", JSON.stringify(initialProductionLogs));
      }
      setWorkspaceInfo({
        ownerId: 1,
        ownerEmail: "supervisor@bhagwatiudyog.com",
        isCollaborative: false,
        websiteUrl: null,
        canEdit: true,
      });
      return;
    }

    const loadData = async () => {
      setLoadingData(true);
      setSyncError(null);
      try {
        const token = await user.getIdToken();
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        };

        // Fetch workspace and team list
        try {
          const resWorkspace = await fetch("/api/workspace", { headers });
          if (resWorkspace.ok) {
            const wData = await resWorkspace.json();
            setWorkspaceInfo(wData.workspace);
            if (wData.workspace?.websiteUrl) {
              setEditingWebsiteUrl(wData.workspace.websiteUrl);
            }
          }
          const resTeam = await fetch("/api/team", { headers });
          if (resTeam.ok) {
            const tData = await resTeam.json();
            setTeamMembersList(tData);
          }
        } catch (err) {
          console.error("Failed to load workspace/team settings:", err);
        }

        // Fetch purchases
        const resPurchases = await fetch("/api/purchases", { headers });
        if (!resPurchases.ok) throw new Error("Failed to load purchase records from database");
        const dataPurchases = await resPurchases.json();
        setPurchases(dataPurchases);

        // Fetch production logs
        const resProduction = await fetch("/api/production", { headers });
        if (!resProduction.ok) throw new Error("Failed to load production logs from database");
        const dataProduction = await resProduction.json();
        setProduction(dataProduction);
      } catch (err: any) {
        console.error("Database sync failed:", err);
        setSyncError(err.message || "Failed to sync operations data with Cloud SQL.");
      } finally {
        setLoadingData(false);
      }
    };

    loadData();
  }, [user]);

  // Auth Handlers
  const handleGoogleSignIn = () => {
    setShowAuthModal(true);
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setConfirmSignOut(false);
      showToast("Signed out successfully.", "info");
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    if (!user || !newMemberEmail.trim()) return;

    setLoadingTeam(true);
    setTeamError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/team", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: newMemberEmail.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add team member");
      }

      setTeamMembersList((prev) => [...prev, data]);
      setNewMemberEmail("");
      showToast(`Added ${data.memberEmail} to authorized team members!`, "success");
    } catch (err: any) {
      setTeamError(err.message || "Error adding team member");
      showToast(err.message || "Error adding team member", "error");
    } finally {
      setLoadingTeam(false);
    }
  };

  const handleConfirmRemoveTeamMember = async () => {
    if (!memberToDelete || !user) return;
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }

    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/team/${memberToDelete.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setTeamMembersList((prev) => prev.filter((m) => m.id !== memberToDelete.id));
        showToast(`Removed ${memberToDelete.email} from workspace.`, "info");
      } else {
        const data = await res.json();
        showToast(data.error || "Failed to remove team member", "error");
      }
    } catch (err: any) {
      console.error(err);
      showToast("Error removing team member", "error");
    } finally {
      setMemberToDelete(null);
    }
  };

  const handleUpdateWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    if (!user) return;

    setUpdatingWebsite(true);
    setWebsiteSuccess(false);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/workspace/website", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ websiteUrl: editingWebsiteUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update website");
      }

      setWebsiteSuccess(true);
      setWorkspaceInfo((prev) => (prev ? { ...prev, websiteUrl: data.websiteUrl } : null));
      if (data.websiteUrl) {
        setEditingWebsiteUrl(data.websiteUrl);
      }
      showToast("Corporate website link updated successfully!", "success");
      setTimeout(() => setWebsiteSuccess(false), 3000);
    } catch (err: any) {
      showToast(err.message || "Error updating website", "error");
    } finally {
      setUpdatingWebsite(false);
    }
  };

  // Copy share link helper
  const handleCopyShareLink = () => {
    try {
      const shareUrl = window.location.origin;
      navigator.clipboard.writeText(shareUrl).then(() => {
        showToast("App URL copied to clipboard! Share it with your team members.", "success");
      });
    } catch (e) {
      console.error("Failed to copy URL", e);
      showToast(`Share URL: ${window.location.origin}`, "info");
    }
  };

  // Export as JSON file helper
  const handleExportJSON = () => {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify({ purchases, production }, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute(
      "download",
      `bottomcup_operational_data_${new Date().toISOString().split("T")[0]}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast("Operational data backup exported to JSON.", "success");
  };

  // Import from JSON file helper
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: View-only users cannot import backups.", "warning");
      e.target.value = "";
      return;
    }
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const fileReader = new FileReader();
    fileReader.readAsText(file, "UTF-8");
    fileReader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed || !Array.isArray(parsed.purchases) || !Array.isArray(parsed.production)) {
          showToast("Invalid JSON file format. Expected purchases and production arrays.", "error");
          return;
        }

        if (user) {
          try {
            const token = await user.getIdToken();
            const res = await fetch("/api/import", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                purchases: parsed.purchases,
                production: parsed.production,
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error || "Failed to persist imported backup to Cloud SQL");
            }
            setPurchases(data.purchases || []);
            setProduction(data.production || []);
            showToast("Backup imported and saved to Cloud SQL!", "success");
          } catch (apiErr: any) {
            console.error("JSON import API error:", apiErr);
            showToast(apiErr.message || "Failed to save imported JSON to database.", "error");
          }
        } else {
          setPurchases(parsed.purchases);
          setProduction(parsed.production);
          localStorage.setItem("bu_ops_benchmark_restored_291026_v4", "true");
          localStorage.setItem("bu_ops_purchases_v1", JSON.stringify(parsed.purchases));
          localStorage.setItem("bu_ops_production_v1", JSON.stringify(parsed.production));
          showToast("Backup loaded into local browser storage!", "success");
        }
      } catch {
        showToast("Error parsing backup JSON file. Ensure it is a valid export.", "error");
      }
    };
  };

  // Clock state for header telemetry
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Database transactions (Optimistic State updates + API requests)
  const handleAddPurchase = async (newP: Omit<PurchaseLog, "id">) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    const tempId = `p-${Date.now()}`;
    const purchaseWithId: PurchaseLog = {
      ...newP,
      id: tempId,
    };

    setPurchases((prev) => [...prev, purchaseWithId]);

    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(purchaseWithId),
      });
      if (!res.ok) throw new Error("Database save failed");
      const savedRecord = await res.json();
      setPurchases((prev) => prev.map((p) => (p.id === tempId ? savedRecord : p)));
    } catch (err) {
      console.error(err);
      showToast("Failed to save purchase to database.", "error");
    }
  };

  const handleAddProduction = async (newProd: Omit<ProductionLog, "id">) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    const tempId = `l-${Date.now()}`;
    const prodWithId: ProductionLog = {
      ...newProd,
      id: tempId,
    };

    setProduction((prev) => [...prev, prodWithId]);

    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/production", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(prodWithId),
      });
      if (!res.ok) throw new Error("Database save failed");
      const savedRecord = await res.json();
      setProduction((prev) => prev.map((p) => (p.id === tempId ? savedRecord : p)));
    } catch (err) {
      console.error(err);
      showToast("Failed to save production log to database.", "error");
    }
  };

  const handleDeletePurchase = async (id: string) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    setPurchases((prev) => prev.filter((p) => p.id !== id));

    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/purchases/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error("Database deletion failed");
      showToast("Raw delivery record deleted.", "info");
    } catch (err) {
      console.error(err);
      showToast("Failed to delete purchase from database.", "error");
    }
  };

  const handleDeleteProduction = async (id: string) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    setProduction((prev) => prev.filter((p) => p.id !== id));

    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/production/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error("Database deletion failed");
      showToast("Production log deleted.", "info");
    } catch (err) {
      console.error(err);
      showToast("Failed to delete production log from database.", "error");
    }
  };

  const handleUpdatePurchase = async (updated: PurchaseLog) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    setPurchases((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));

    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/purchases/${updated.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error("Database update failed");
      const saved = await res.json();
      setPurchases((prev) => prev.map((p) => (p.id === updated.id ? saved : p)));
      showToast("Raw material record updated.", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to update purchase in database.", "error");
    }
  };

  const handleUpdateProduction = async (updated: ProductionLog) => {
    if (workspaceInfo?.canEdit === false) {
      showToast("Access Denied: You have view-only access to this workspace.", "warning");
      return;
    }
    setProduction((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));

    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/production/${updated.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error("Database update failed");
      const saved = await res.json();
      setProduction((prev) => prev.map((p) => (p.id === updated.id ? saved : p)));
      showToast("Production log updated.", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to update production in database.", "error");
    }
  };

  const [restoringData, setRestoringData] = useState(false);

  const handleRestoreBenchmarkData = async () => {
    setRestoringData(true);
    try {
      setPurchases(initialPurchaseLogs);
      setProduction(initialProductionLogs);
      localStorage.setItem("bu_ops_benchmark_restored_291026_v4", "true");
      localStorage.setItem("bu_ops_purchases_v1", JSON.stringify(initialPurchaseLogs));
      localStorage.setItem("bu_ops_production_v1", JSON.stringify(initialProductionLogs));

      if (user) {
        try {
          const token = await user.getIdToken();
          const res = await fetch("/api/restore-data", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          });
          if (res.ok) {
            const data = await res.json();
            if (data.purchases) setPurchases(data.purchases);
            if (data.production) setProduction(data.production);
          }
        } catch (backendErr) {
          console.error("Backend restore sync failed:", backendErr);
        }
      } else {
        try {
          await fetch("/api/restore-data", { method: "POST" });
        } catch {}
      }

      showToast("Data restored! 6 raw material deliveries & 14 production runs as of 29-10-26 successfully loaded.", "success");
    } catch (e: any) {
      console.error("Restore failed:", e);
      showToast("Failed to restore data.", "error");
    } finally {
      setRestoringData(false);
    }
  };

  // Auto-persist operational logs to local storage when in supervisor session
  useEffect(() => {
    if (!user && supervisorSession) {
      if (purchases.length > 0) {
        localStorage.setItem("bu_ops_purchases_v1", JSON.stringify(purchases));
      }
      if (production.length > 0) {
        localStorage.setItem("bu_ops_production_v1", JSON.stringify(production));
      }
    }
  }, [purchases, production, user, supervisorSession]);

  // Render Loading Spinner while restoring authentication state
  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
          <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">
            LOADING OPERATIONS CONSOLE...
          </p>
        </div>
      </div>
    );
  }

  // Render professional sign-in portal if unauthenticated and no supervisor session chosen
  if (!user && !supervisorSession) {
    return (
      <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] flex flex-col items-center justify-center font-sans px-4">
        <div className="w-full max-w-md bg-[#161920] border border-slate-800 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-amber-500 to-indigo-500"></div>

          <div className="flex flex-col items-center text-center mt-2">
            <div className="w-14 h-14 bg-indigo-600/10 border border-indigo-500/30 rounded-2xl flex items-center justify-center font-black text-indigo-400 text-2xl tracking-tight shadow-md mb-4">
              BC
            </div>
            <span className="text-[10px] bg-indigo-500/10 text-indigo-400 font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded border border-indigo-500/20 mb-2">
              BHAGWATI UDYOG
            </span>
            <h1 className="text-xl font-black tracking-tight text-white uppercase">
              OPERATIONS &amp; STORE ROOM
            </h1>
            <p className="text-xs text-slate-400 mt-2 max-w-sm">
              Press manufacturing intelligence and multi-store room inventory ledger for Bhagwati Udyog.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <button
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg hover:shadow-indigo-500/20 transition-all text-sm cursor-pointer"
            >
              <User className="w-4 h-4" />
              Sign In with Google (Cloud Sync)
            </button>

            <button
              onClick={() => {
                localStorage.setItem("bu_supervisor_session_active", "true");
                setSupervisorSession(true);
                showToast("Floor Supervisor Mode activated with local storage.", "info");
              }}
              className="w-full flex items-center justify-center gap-2 bg-[#1A1D24] hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold py-3 px-4 rounded-xl transition-all text-xs cursor-pointer shadow-sm"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Continue in Floor Supervisor Mode (Instant Access)</span>
            </button>

            <button
              onClick={() => {
                localStorage.setItem("bu_supervisor_session_active", "true");
                setSupervisorSession(true);
                setActiveTab("store-room");
                showToast("Opening Bhagwati Udyog Store Room Ledger...", "success");
              }}
              className="w-full flex items-center justify-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold py-2.5 px-4 rounded-xl transition-all text-xs cursor-pointer"
            >
              <Boxes className="w-4 h-4 text-amber-400" />
              <span>Direct to Store Room (Store A, Store B, Store C)</span>
            </button>

            <div className="text-center font-mono text-[9px] text-slate-500 uppercase tracking-widest mt-6 border-t border-slate-800/60 pt-4">
              SECURE PLATFORM &bull; LOCAL STORAGE &amp; CLOUD SQL SYNC
            </div>
          </div>
        </div>

        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onSuccess={(msg) => showToast(msg, "success")}
          onCopyUrl={handleCopyShareLink}
        />
      </div>
    );
  }

  // -----------------------------------------------------------------
  // CALCULATE LIVE METRICS & RUN-RATES
  // -----------------------------------------------------------------

  const todayStr = new Date().toISOString().split("T")[0];

  const isPurchasePending = (p: PurchaseLog) => {
    if (p.status === "pending") return true;
    if (p.status === "delivered") return false;
    return p.date > todayStr;
  };

  // 1. Total Raw Materials Delivered (MT) - only physically delivered counts towards inventory!
  const totalPurchasedDelivered = purchases
    .filter((p) => !isPurchasePending(p))
    .reduce((sum, p) => sum + p.quantity, 0);

  // Total Pending incoming shipments
  const totalPendingQuantity = purchases
    .filter(isPurchasePending)
    .reduce((sum, p) => sum + p.quantity, 0);

  // 2. Total Finished Product and Raw Material Consumed (MT)
  // Uses actual per-run rawConsumed / yieldPercent when provided, defaulting to 2.0x (50% yield).
  const totalProduction = production.reduce((sum, log) => sum + getFinishedOutput(log), 0);
  const totalRawConsumed = production.reduce((sum, log) => sum + getRawConsumedForRun(log), 0);

  // 3. Current physical stock remaining (MT)
  const currentStock = Math.max(0, totalPurchasedDelivered - totalRawConsumed);

  // 4. Industrial Scrap generated (MT)
  const totalScrap = production.reduce((sum, log) => sum + getScrapForRun(log), 0);

  // 5. Daily Burn Rate based on actual 7-calendar-day window ending on latest production date
  const { avgDailyConsumption } = computeCalendar7DayBurnRate(production);

  // 6. Days of Stock remaining
  const daysOfStockRemaining = avgDailyConsumption > 0 ? currentStock / avgDailyConsumption : 0;

  // 7. Safety Lead Time Buffer Stock (Required stock to sustain 5 days)
  const safetyBufferStock = avgDailyConsumption * 5.0;

  // 8. Warning Flag
  const isReorderRequired = currentStock < safetyBufferStock && avgDailyConsumption > 0;

  // 9. Consignment calculations
  const pendingPurchases = purchases
    .filter(isPurchasePending)
    .sort((a, b) => a.date.localeCompare(b.date));

  const nextConsignment = pendingPurchases[0];
  let nextConsignmentDate: string | undefined = undefined;
  let daysUntilNextConsignment: number | undefined = undefined;
  let isConsignmentOverdue: boolean = false;
  let overdueDays: number = 0;
  let stockGapBeforeConsignment: number | undefined = undefined;
  let hasPendingConsignment = pendingPurchases.length > 0;

  if (nextConsignment) {
    nextConsignmentDate = nextConsignment.date;

    // Safe calendar difference in days
    const [y, m, d] = nextConsignment.date.split("-").map(Number);
    const expected = new Date(y, m - 1, d);
    expected.setHours(0, 0, 0, 0);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    today.setHours(0, 0, 0, 0);

    const diffDays = Math.round((expected.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    daysUntilNextConsignment = diffDays;

    if (diffDays < 0) {
      isConsignmentOverdue = true;
      overdueDays = Math.abs(diffDays);
      stockGapBeforeConsignment = daysOfStockRemaining;
    } else {
      isConsignmentOverdue = false;
      stockGapBeforeConsignment = daysOfStockRemaining - diffDays;
    }
  }

  // 10. Individual Line Performance Metrics
  const line1Total = production.reduce((sum, log) => sum + log.line1, 0);
  const line2Total = production.reduce((sum, log) => sum + log.line2, 0);
  const line3Total = production.reduce((sum, log) => sum + log.line3, 0);

  const line1Avg = production.length > 0 ? line1Total / production.length : 0;
  const line2Avg = production.length > 0 ? line2Total / production.length : 0;
  const line3Avg = production.length > 0 ? line3Total / production.length : 0;

  const metrics: DashboardMetrics = {
    currentStock,
    avgDailyConsumption,
    daysOfStockRemaining,
    safetyBufferStock,
    isReorderRequired,
    totalProduction,
    totalScrap,
    lineMetrics: {
      line1Total,
      line2Total,
      line3Total,
      line1Avg,
      line2Avg,
      line3Avg,
    },
    nextConsignmentDate,
    daysUntilNextConsignment,
    isConsignmentOverdue,
    overdueDays,
    stockGapBeforeConsignment,
    hasPendingConsignment,
    totalPendingQuantity,
    totalPurchasedDelivered,
    totalRawConsumed,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 antialiased font-sans flex flex-col pb-12" id="app-root-container">
      {/* Toast Notification Banner */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-2.5 text-xs font-medium animate-fade-in ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-300 shadow-emerald-900/10"
              : toast.type === "error"
              ? "bg-rose-50 text-rose-900 border-rose-300 shadow-rose-900/10"
              : toast.type === "warning"
              ? "bg-amber-50 text-amber-900 border-amber-300 shadow-amber-900/10"
              : "bg-white text-slate-800 border-slate-300 shadow-slate-900/10"
          }`}
        >
          {toast.type === "success" && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
          {toast.type === "error" && <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
          {toast.type === "warning" && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Streamlined Industrial Header (Unpinned, Light Theme) */}
      <header className="border-b border-slate-200/90 py-2.5 px-3 sm:px-6 bg-white shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Compact Brand Block */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-black text-white text-xs sm:text-sm tracking-tight shadow-sm shadow-indigo-600/20">
              BU
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-black tracking-tight text-slate-900 uppercase">
                Bhagwati Udyog
              </span>
              <span className="hidden sm:inline-block text-[11px] font-mono text-slate-500 pl-2 border-l border-slate-200">
                Bottom Cup Manufacturing
              </span>
              <span className="hidden md:inline-block text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                v2.5
              </span>
            </div>
          </div>

          {/* Action Tools & User Profile */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {/* Share App Link Button */}
            <button
              onClick={handleCopyShareLink}
              className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-mono text-[10px] sm:text-[11px] font-bold rounded-lg transition-all cursor-pointer shadow-2xs"
              title="Copy shareable link"
            >
              <Share2 className="w-3 h-3" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {/* Export JSON */}
            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] sm:text-[11px] font-bold rounded-lg transition-all cursor-pointer"
              title="Export backup as JSON"
            >
              <Download className="w-3 h-3 text-slate-500" />
              <span className="hidden sm:inline">Export</span>
            </button>

            {/* Import JSON */}
            {workspaceInfo?.canEdit !== false && (
              <label
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] sm:text-[11px] font-bold rounded-lg transition-all cursor-pointer"
                title="Import database backup from JSON"
              >
                <Upload className="w-3 h-3 text-slate-500" />
                <span className="hidden sm:inline">Import</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportJSON}
                  className="hidden"
                />
              </label>
            )}


            {/* Team Website Link (If set) */}
            {workspaceInfo?.websiteUrl && (
              <a
                href={workspaceInfo.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-mono text-[10px] font-bold rounded-lg transition-all cursor-pointer uppercase tracking-wider"
              >
                <Globe className="w-3 h-3" />
                <span className="hidden sm:inline">Website</span>
              </a>
            )}

            {/* User Profile Info */}
            {user ? (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-2 sm:px-2.5 py-1 rounded-lg shadow-2xs">
                <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[9px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Cloud SQL
                </span>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "User"}
                    className="w-5 h-5 rounded-full border border-slate-300"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-5 h-5 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center font-bold text-[9px] border border-indigo-200">
                    {user.email?.charAt(0).toUpperCase() || "U"}
                  </div>
                )}
                <div className="hidden lg:block text-left">
                  <p className="text-[10px] text-slate-900 font-bold leading-none">
                    {user.displayName || "Authorized User"}
                  </p>
                </div>
                <button
                  onClick={() => setConfirmSignOut(true)}
                  className="text-[10px] text-slate-500 hover:text-rose-600 font-bold ml-1 border-l border-slate-200 pl-1.5 transition-colors cursor-pointer"
                  title="Log out"
                >
                  Exit
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-amber-50 text-amber-800 font-mono text-[9px] font-bold"
                  title="Data is stored only in this browser until you sign in"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <span className="hidden sm:inline">Floor Supervisor (Local Only)</span>
                  <span className="sm:hidden">Local Only</span>
                </span>
                <button
                  onClick={handleGoogleSignIn}
                  className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-mono text-[10px] sm:text-[11px] font-bold rounded-lg transition-all cursor-pointer shadow-2xs"
                  title="Sign in with Google to enable multi-device Cloud SQL synchronization"
                >
                  <User className="w-3 h-3" />
                  <span>Sign In</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Top Level Navigation Tabs (Light Theme, Unpinned) */}
      <div className="bg-white border-b border-slate-200/90 px-3 sm:px-6 shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 py-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab("operations")}
              className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer text-center ${
                activeTab === "operations"
                  ? "bg-indigo-600 text-white shadow-sm font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Factory className="w-4 h-4 shrink-0" />
              <span className="truncate">Bottom Cup</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("store-room")}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer text-center ${
                activeTab === "store-room"
                  ? "bg-amber-600 text-white shadow-sm font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Boxes className="w-4 h-4 shrink-0" />
              <span className="truncate">Store Room</span>
              <span className="hidden md:inline-block text-[9px] font-mono bg-amber-500/10 px-1.5 py-0.5 rounded text-amber-800 font-bold border border-amber-300">
                Store A &bull; Store B &bull; Store C
              </span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs font-mono text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Bhagwati Udyog Plant Controls
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1 w-full">
        {/* Local-Only vs Cloud SQL Mode Status Banner */}
        {!user && (
          <div className="bg-amber-50/90 border border-amber-300 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-2xs">
            <div className="flex items-start sm:items-center gap-2 text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong className="font-bold">Local-Only Floor Supervisor Mode:</strong>{" "}
                Data is saved only in this browser and is <strong>not synced across devices or team members</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] rounded-lg transition-all cursor-pointer shadow-2xs"
            >
              <User className="w-3.5 h-3.5" />
              <span>Sign In with Google for Cloud SQL Sync</span>
            </button>
          </div>
        )}

        {syncError && user && (
          <div className="bg-rose-50 border border-rose-300 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{syncError}</span>
            </div>
          </div>
        )}

        {activeTab === 'store-room' && (
          <div className="w-full">
            {/* Bhagwati Udyog Store Room Component */}
            <StoreRoomManagement
              user={user}
              canEdit={workspaceInfo?.canEdit !== false}
              isCollaborative={workspaceInfo?.isCollaborative}
              ownerEmail={workspaceInfo?.ownerEmail}
            />
          </div>
        )}

        {activeTab === 'operations' && (
          <>
            {/* Bottom Cup Plant Hero Card (Clean Light Aesthetic) */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-500"></div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0 shadow-2xs">
                  <Factory className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                      BHAGWATI UDYOG
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                      BOTTOM CUP PLANT INTELLIGENCE
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      3 Production Groups &bull; 5-Day Safety Buffer
                    </span>
                  </div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                    Bottom Cup Manufacturing &amp; Inventory Operations
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live raw material reel runway, 3 group throughputs (Rajkumar, Shatrughan, Shivkumar), 50% scrap conversion &amp; consignment tracker.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById("data-ingestion-module");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <Factory className="w-3.5 h-3.5" />
                  <span>+ Log Output / Consignment</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById("audit-trail-panel");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Historical Audit Logs</span>
                </button>
              </div>
            </div>

            {/* 29-10-26 Data Status Benchmark Notification */}
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200"></span>
                <span className="font-bold text-emerald-950">
                  Pre-Reset Benchmark Active (As of 29-10-26):
                </span>
                <span className="text-emerald-800 font-medium">
                  {purchases.length} Purchase Consignments &bull; {production.length} Daily Shift Production Logs Loaded
                </span>
              </div>
              <button
                type="button"
                onClick={handleRestoreBenchmarkData}
                disabled={restoringData}
                className="font-mono text-[11px] font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Re-Apply 29-10-26 Benchmark</span>
              </button>
            </div>

            {/* KPI Alerts & Bento inventory cards */}
            <KPISection
              metrics={metrics}
              onNavigateToAudit={() => {
                const el = document.getElementById("audit-trail-panel");
                el?.scrollIntoView({ behavior: "smooth" });
              }}
            />

            {/* Production Analytics Engine (Charts & Run-rates) */}
            <div>
              <ProductionCharts logs={production} />
            </div>

            {/* Operational Audit Trails & Data Ingestion Terminal (Side-by-Side on Desktop) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
              <div className="xl:col-span-5">
                <LogForms
                  onAddPurchase={handleAddPurchase}
                  onAddProduction={handleAddProduction}
                  canEdit={workspaceInfo?.canEdit !== false}
                />
              </div>
              <div className="xl:col-span-7">
                <LogsTable
                  purchases={purchases}
                  production={production}
                  onDeletePurchase={handleDeletePurchase}
                  onDeleteProduction={handleDeleteProduction}
                  onUpdatePurchase={handleUpdatePurchase}
                  onUpdateProduction={handleUpdateProduction}
                  canEdit={workspaceInfo?.canEdit !== false}
                />
              </div>
            </div>

            {/* Workspace Collaboration & Access Control Panel */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm relative overflow-hidden" id="workspace-collaboration-panel">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-indigo-500 to-emerald-500"></div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-center text-indigo-700">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Workspace Collaboration &amp; Team Access
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Share live bottomcup operational intelligence, inventories, and run-rates across your floor managers.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyShareLink}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-mono text-[10px] font-bold rounded-xl transition-all cursor-pointer uppercase tracking-wider shadow-2xs"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Shareable URL</span>
                  </button>

                  {workspaceInfo?.isCollaborative ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase tracking-wider">
                      <Globe className="w-3 h-3" />
                      Viewing: {workspaceInfo.ownerEmail}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                      <Lock className="w-3 h-3" />
                      Primary Workspace Owner
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Info/Settings Section */}
                <div className="lg:col-span-7 space-y-4">
                  {workspaceInfo?.isCollaborative ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        {workspaceInfo.canEdit === false ? (
                          <>
                            <Eye className="w-4 h-4 text-amber-600" />
                            Collaborative View-Only Mode Active
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-4 h-4 text-emerald-600" />
                            Collaborative Floor Manager Mode Active
                          </>
                        )}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Your account (<span className="text-slate-900 font-mono font-semibold">{user?.email || "Supervisor"}</span>) has been authorized to access the shared industrial workspace owned by{" "}
                        <span className="text-indigo-700 font-mono font-bold">{workspaceInfo.ownerEmail}</span>.
                      </p>
                      {workspaceInfo.canEdit === false ? (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          You have <span className="text-amber-800 font-bold">view-only access</span>. You can inspect all purchase logs, production levels, live operational telemetry, and reports.
                        </p>
                      ) : (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          You have <span className="text-emerald-800 font-bold">collaborative edit access</span>. Any new purchase entries, production run-rates, or adjustments you make will be synchronized live company-wide.
                        </p>
                      )}
                      <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">
                          Permissions: {workspaceInfo.canEdit === false ? "VIEW ONLY" : "FULL WRITE ACTIVE"}
                        </p>
                        {workspaceInfo?.websiteUrl && (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Website:</span>
                            <a
                              href={workspaceInfo.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-indigo-700 hover:underline font-mono font-bold inline-flex items-center gap-0.5"
                            >
                              {workspaceInfo.websiteUrl}
                              <Globe className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Invite floor managers, partners, or supervisors to collaborate. Add their Google email address below. Once invited, send them the shareable link and they can immediately sign in to view and log production!
                        </p>
                      </div>

                      {/* Add Member Form */}
                      <form onSubmit={handleAddTeamMember} className="space-y-3">
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Invite a New Floor Manager / Collaborator (Email)
                        </label>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <input
                              type="email"
                              required
                              placeholder="e.g. manager@bhagwatiudyog.com"
                              value={newMemberEmail}
                              onChange={(e) => setNewMemberEmail(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono placeholder:text-slate-400"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={loadingTeam}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {loadingTeam ? "Adding..." : "Add Member"}
                          </button>
                        </div>
                        {teamError && <p className="text-xs text-rose-600 font-medium">{teamError}</p>}
                      </form>

                      {/* Configure Team Website Section */}
                      <div className="border-t border-slate-100 pt-5 mt-2">
                        <form onSubmit={handleUpdateWebsite} className="space-y-3">
                          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                            Configure Team / Corporate Website URL
                          </label>
                          <div className="flex gap-2">
                            <div className="relative flex-1">
                              <input
                                type="text"
                                placeholder="e.g. www.bhagwatiudyog.com"
                                value={editingWebsiteUrl}
                                onChange={(e) => setEditingWebsiteUrl(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono placeholder:text-slate-400"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={updatingWebsite}
                              className="bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              <Globe className="w-3.5 h-3.5 text-indigo-600" />
                              {updatingWebsite ? "Saving..." : "Save Website"}
                            </button>
                          </div>
                          {websiteSuccess && (
                            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1 animate-fade-in">
                              <Check className="w-3.5 h-3.5" /> Team website saved successfully!
                            </p>
                          )}
                        </form>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Collaborators List Section */}
                <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 pt-6 lg:pt-0 lg:pl-8">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Authorized Team Members ({teamMembersList.length})
                  </h3>

                  {teamMembersList.length === 0 ? (
                    <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-6 text-center">
                      <Users className="w-6 h-6 text-slate-400 mx-auto mb-2 opacity-60" />
                      <p className="text-xs text-slate-500">
                        No team members invited yet. Add a collaborator email on the left to start collaborating.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                      {teamMembersList.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0"></div>
                            <span className="text-xs font-mono text-slate-800 truncate font-medium" title={member.memberEmail}>
                              {member.memberEmail}
                            </span>
                          </div>

                          {!workspaceInfo?.isCollaborative && (
                            <button
                              onClick={() => setMemberToDelete({ id: member.id, email: member.memberEmail })}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title={`Remove ${member.memberEmail} access`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Confirmation Modals (Clean Light Theme) */}
      {/* Sign Out Modal */}
      {confirmSignOut && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Log Out</h4>
            <p className="text-xs text-slate-600">
              Are you sure you want to log out of Bottomcup Operational Intelligence?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setConfirmSignOut(false)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSignOut}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl cursor-pointer shadow-sm"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Delete Team Member Confirmation Modal */}
      {memberToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Remove Team Member?</h4>
            <p className="text-xs text-slate-600">
              Are you sure you want to revoke workspace access for{" "}
              <span className="text-rose-600 font-mono font-bold">{memberToDelete.email}</span>?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setMemberToDelete(null)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRemoveTeamMember}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl cursor-pointer shadow-sm"
              >
                Revoke Access
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auth Sign-In Modal (Google Popup/Redirect + Email/Password) */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={(msg) => showToast(msg, "success")}
        onCopyUrl={handleCopyShareLink}
      />

      {/* Footer System Credits */}
      <footer className="mt-8 flex flex-col sm:flex-row justify-between items-center max-w-7xl mx-auto px-6 w-full text-[10px] font-bold text-slate-600 uppercase tracking-widest gap-2">
        <span>Copyright &copy; 2026 BottomCup Manufacturing Systems</span>
        <span>Bhagwati Udyog Industrial Operations</span>
      </footer>
    </div>
  );
}
