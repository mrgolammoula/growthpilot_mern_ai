import React, { useState, useEffect, useCallback } from "react";
import {
  Sparkles, TrendingUp, Users, ShoppingBag, DollarSign, RefreshCw,
  CheckCircle2, AlertTriangle, Copy, Check, LogOut, Store, ShieldCheck,
  BarChart3, Wand2, History, ArrowUpRight, Layers
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("gp_mern_jwt"));
  const [authMode, setAuthMode] = useState("register");
  const [email, setEmail] = useState("founder@growthpilot.ai");
  const [password, setPassword] = useState("DemoPass2026!");
  const [fullName, setFullName] = useState("Md Golam Moula");
  const [workspaceName, setWorkspaceName] = useState("Aura Botanics HQ");
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(false);

  const [user, setUser] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [days, setDays] = useState(30);
  const [activeTab, setActiveTab] = useState("overview");

  const [shopDomain, setShopDomain] = useState("");
  const [shopToken, setShopToken] = useState("");

  const [selectedProduct, setSelectedProduct] = useState("");
  const [contentType, setContentType] = useState("ad_copy");
  const [audience, setAudience] = useState("Skincare enthusiasts aged 24-40");
  const [objective, setObjective] = useState("Maximize ROAS & First Purchase");
  const [language, setLanguage] = useState("English");
  const [variations, setVariations] = useState([]);
  const [history, setHistory] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [approvedIds, setApprovedIds] = useState({});

  const authFetch = useCallback(
    async (path, opts = {}) => {
      const res = await fetch(`${API}${path}`, {
        ...opts,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(opts.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        localStorage.removeItem("gp_mern_jwt");
        setToken(null);
        throw new Error("Session expired");
      }
      if (!res.ok) throw new Error(data.error || "Request failed");
      return data;
    },
    [token]
  );

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [meRes, dashRes, histRes] = await Promise.all([
        authFetch("/api/me"),
        authFetch(`/api/dashboard?days=${days}`),
        authFetch("/api/ai/history"),
      ]);
      setUser(meRes.user);
      setDashboard(dashRes);
      setHistory(histRes);
      if (dashRes.products?.length && !selectedProduct) {
        setSelectedProduct(dashRes.products[0].title);
      }
    } catch (e) {
      console.error(e);
    }
  }, [token, days, authFetch, selectedProduct]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    setLoading(true);
    try {
      const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = authMode === "register" ? { fullName, email, password, workspaceName } : { email, password };
      const res = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");
      localStorage.setItem("gp_mern_jwt", data.token);
      setToken(data.token);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSeedDemo = async () => {
    setLoading(true);
    try {
      await authFetch("/api/shopify/seed-demo", { method: "POST" });
      await loadAll();
      setActiveTab("overview");
    } finally {
      setLoading(false);
    }
  };

  const handleConnectLive = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authFetch("/api/shopify/connect", {
        method: "POST",
        body: JSON.stringify({ shopDomain, accessToken: shopToken }),
      });
      await loadAll();
      setActiveTab("overview");
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCopy = async () => {
    setGenerating(true);
    try {
      const prodObj = dashboard?.products?.find((p) => p.title === selectedProduct);
      const res = await authFetch("/api/ai/generate", {
        method: "POST",
        body: JSON.stringify({
          productName: selectedProduct || "Hero Product",
          productDescription: prodObj?.description || "",
          contentType,
          targetAudience: audience,
          objective,
          language,
        }),
      });
      setVariations(res.variations);
      const histRes = await authFetch("/api/ai/history");
      setHistory(histRes);
    } finally {
      setGenerating(false);
    }
  };

  const handleDecision = async (insight, decision) => {
    await authFetch("/api/insights/approve", {
      method: "POST",
      body: JSON.stringify({ title: insight.title, decision }),
    });
    setApprovedIds((prev) => ({ ...prev, [insight.id]: decision }));
    loadAll();
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">GrowthPilot (MERN Stack)</h1>
              <p className="text-xs text-slate-400">MongoDB • Express • React • Node.js</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-lg mb-6 border border-slate-800">
            <button onClick={() => setAuthMode("register")} className={`py-1.5 text-sm rounded-md font-medium ${authMode === "register" ? "bg-emerald-600 text-white" : "text-slate-400"}`}>
              Create Workspace
            </button>
            <button onClick={() => setAuthMode("login")} className={`py-1.5 text-sm rounded-md font-medium ${authMode === "login" ? "bg-emerald-600 text-white" : "text-slate-400"}`}>
              Sign In
            </button>
          </div>

          {authError && <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{authError}</div>}

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === "register" && (
              <>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Full Name</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Workspace Name</label>
                  <input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
            </div>
            <button disabled={loading} className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm">
              {loading ? "Connecting..." : authMode === "register" ? "Launch MERN Workspace" : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const kpis = dashboard?.kpis || {};
  const hasStore = Boolean(user?.store?.shopDomain);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <aside className="w-64 border-r border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-base">GrowthPilot</div>
              <div className="text-[11px] text-emerald-400 font-medium">{user?.workspaceName || "Workspace"}</div>
            </div>
          </div>

          <nav className="space-y-1.5 text-sm">
            {[
              { id: "overview", label: "Executive Overview", icon: BarChart3 },
              { id: "customers", label: "Customer RFM", icon: Users },
              { id: "studio", label: "AI Content Studio", icon: Wand2 },
              { id: "insights", label: "Growth Brain & Audit", icon: ShieldCheck },
              { id: "connect", label: "Shopify Connector", icon: Store },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition ${
                    activeTab === item.id ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 font-medium" : "text-slate-400 hover:bg-slate-800/60"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="text-xs text-slate-400">
            <div className="text-slate-200 font-medium">{user?.fullName}</div>
            <div className="truncate">{user?.store?.shopDomain || "No store connected"}</div>
          </div>
          <button
            onClick={() => {
              localStorage.removeItem("gp_mern_jwt");
              setToken(null);
            }}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">
              {activeTab === "overview" && "Profit-Aware Business Overview"}
              {activeTab === "customers" && "Customer Intelligence & RFM Segmentation"}
              {activeTab === "studio" && "AI Marketing Content Studio"}
              {activeTab === "insights" && "Growth Brain Diagnostics & Governance"}
              {activeTab === "connect" && "Shopify Store Integration"}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Powered by MongoDB, Express, React & Node.js</p>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={handleSeedDemo} disabled={loading} className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              {hasStore ? "Re-Seed Demo Store" : "1-Click Seed Demo Store"}
            </button>
            <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs">
              {[7, 30, 90].map((d) => (
                <button key={d} onClick={() => setDays(d)} className={`px-2.5 py-1 rounded ${days === d ? "bg-slate-800 text-emerald-400 font-semibold" : "text-slate-400"}`}>
                  {d}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {!hasStore && activeTab !== "connect" && (
          <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-amber-300">Your MongoDB workspace is empty</h3>
              <p className="text-xs text-slate-300 mt-1">Click &ldquo;1-Click Seed Demo Store&rdquo; to populate products, customers, and orders into MongoDB.</p>
            </div>
            <button onClick={handleSeedDemo} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs">
              Populate Store Now
            </button>
          </div>
        )}

        {activeTab === "overview" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Net Sales", val: `$${(kpis.totalSales || 0).toLocaleString()}`, sub: `${kpis.orderCount || 0} paid orders`, icon: DollarSign },
                { label: "Gross Profit (COGS)", val: `$${(kpis.grossProfit || 0).toLocaleString()}`, sub: `${kpis.marginPct || 0}% net margin`, icon: TrendingUp },
                { label: "Average Order Value", val: `$${(kpis.aov || 0).toFixed(2)}`, sub: `${kpis.repeatRate || 0}% repeat buyer rate`, icon: ShoppingBag },
                { label: "At-Risk Repeat LTV", val: `$${(kpis.atRiskValue || 0).toLocaleString()}`, sub: "Requires win-back flow", icon: AlertTriangle },
              ].map((c, idx) => {
                const Icon = c.icon;
                return (
                  <div key={idx} className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                      <span>{c.label}</span>
                      <Icon className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="text-2xl font-bold">{c.val}</div>
                    <div className="text-xs text-slate-400 mt-1">{c.sub}</div>
                  </div>
                );
              })}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h3 className="font-semibold text-sm flex items-center gap-2 mb-4">
                <Layers className="w-4 h-4 text-emerald-400" /> SKU Profit & Margin Breakdown
              </h3>
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-3">Product</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">COGS</th>
                    <th className="pb-3">Gross Margin</th>
                    <th className="pb-3">Stock</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(dashboard?.products || []).map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 font-medium text-slate-200">{p.title}</td>
                      <td className="py-3">${p.price.toFixed(2)}</td>
                      <td className="py-3 text-slate-400">${p.costPerItem.toFixed(2)}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">{p.marginPct}%</span>
                      </td>
                      <td className="py-3">{p.inventoryQuantity} units</td>
                      <td className="py-3 text-right">
                        <button onClick={() => { setSelectedProduct(p.title); setActiveTab("studio"); }} className="inline-flex items-center gap-1 text-emerald-400 hover:underline font-medium">
                          Create Ad <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeTab === "customers" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="font-semibold text-sm mb-4">Deterministic RFM Customer Segments</h3>
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Segment</th>
                  <th className="pb-3">Orders</th>
                  <th className="pb-3">Lifetime Spend</th>
                  <th className="pb-3">Last Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {(dashboard?.customers || []).map((c) => (
                  <tr key={c.id}>
                    <td className="py-3">
                      <div className="font-medium text-slate-200">{c.name}</div>
                      <div className="text-slate-500">{c.email}</div>
                    </td>
                    <td className="py-3">
                      <span className={`px-2.5 py-0.5 rounded-full font-semibold ${c.segment === "VIP" ? "bg-purple-500/20 text-purple-300" : c.segment === "At-Risk" ? "bg-rose-500/20 text-rose-300" : c.segment === "Repeat" ? "bg-emerald-500/20 text-emerald-300" : "bg-sky-500/20 text-sky-300"}`}>
                        {c.segment}
                      </span>
                    </td>
                    <td className="py-3">{c.ordersCount}</td>
                    <td className="py-3 font-semibold">${c.totalSpent.toFixed(2)}</td>
                    <td className="py-3 text-slate-400">{c.lastOrderDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        
        {activeTab === "studio" && (
          <div className="mb-6">
            <MultimodalEngine
              products={dashboard?.products || []}
              selectedProduct={selectedProduct}
              onSelectProduct={(val) => setSelectedProduct(val)}
              authFetch={authFetch}
              onGenerated={() => {
                if (typeof fetchAll === "function") fetchAll();
              }}
            />
          </div>
        )}
{activeTab === "studio" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h3 className="font-semibold text-sm">Campaign Parameters</h3>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Product</label>
                <select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                  {(dashboard?.products || []).map((p) => (
                    <option key={p.id} value={p.title}>{p.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Format</label>
                <select value={contentType} onChange={(e) => setContentType(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                  <option value="ad_copy">Meta / Google Ad Copy</option>
                  <option value="email_campaign">Win-Back / Promo Email</option>
                  <option value="social_post">Instagram / TikTok Caption</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Language</label>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                  <option value="English">English</option>
                  <option value="Bangla">Bangla (বাংলা)</option>
                  <option value="Spanish">Spanish</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Target Audience</label>
                <input value={audience} onChange={(e) => setAudience(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Objective</label>
                <input value={objective} onChange={(e) => setObjective(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs" />
              </div>
              <button onClick={handleGenerateCopy} disabled={generating} className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold flex items-center justify-center gap-2">
                <Wand2 className="w-4 h-4" />
                {generating ? "Generating & Saving to MongoDB..." : "Generate 3 Variations"}
              </button>
            </div>

            <div className="lg:col-span-2 space-y-4">
              {variations.map((v, i) => (
                <div key={i} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase text-emerald-400">{v.angle}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${v.headline}\n\n${v.body}\n\n${v.cta}`);
                        setCopiedIdx(i);
                        setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                    >
                      {copiedIdx === i ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedIdx === i ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="font-bold text-base">{v.headline}</div>
                  <p className="text-xs text-slate-300">{v.body}</p>
                  <div className="pt-1 text-xs font-semibold text-emerald-300">CTA: {v.cta}</div>
                </div>
              ))}

              {history.length > 0 && (
                <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800">
                  <h4 className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 mb-3">
                    <History className="w-3.5 h-3.5" /> Saved MongoDB Generation History
                  </h4>
                  <div className="space-y-2">
                    {history.map((h) => (
                      <div key={h.id} onClick={() => setVariations(h.variations)} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-emerald-500/40 cursor-pointer flex justify-between text-xs">
                        <span className="font-medium">{h.productName} ({h.contentType})</span>
                        <span className="text-slate-500">{h.createdAt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "insights" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">MongoDB-Grounded Growth Brain Recommendations</h3>
              {(dashboard?.insights || []).map((ins) => (
                <div key={ins.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">{ins.agent}</span>
                    <span className="text-[11px] uppercase text-amber-400 font-semibold">{ins.priority} priority</span>
                  </div>
                  <div className="font-bold text-sm">{ins.title}</div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300">
                    <strong className="text-slate-100">Verified Evidence:</strong> {ins.evidence}
                  </div>
                  <p className="text-xs text-slate-400">{ins.recommendation}</p>
                  <div className="flex gap-2 pt-1">
                    {approvedIds[ins.id] ? (
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Logged as {approvedIds[ins.id]}
                      </span>
                    ) : (
                      <>
                        <button onClick={() => handleDecision(ins, "approved")} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold">
                          Approve & Queue
                        </button>
                        <button onClick={() => handleDecision(ins, "dismissed")} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs">
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h3 className="font-semibold text-sm mb-4">Immutable Governance Audit Trail</h3>
              <div className="space-y-2.5 text-xs">
                {(dashboard?.auditLogs || []).map((l) => (
                  <div key={l.id} className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between gap-4">
                    <div>
                      <span className="font-mono text-[11px] text-emerald-400 block">{l.action}</span>
                      <span className="text-slate-300">{l.details}</span>
                    </div>
                    <span className="text-slate-500 whitespace-nowrap">{l.createdAt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "connect" && (
          <div className="max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="font-semibold text-base">Connect Live Shopify Store</h3>
            <p className="text-xs text-slate-400">Paste your Shopify store domain and Custom App Admin API Access Token to pull live products, customers, and orders into MongoDB.</p>
            <form onSubmit={handleConnectLive} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Shopify Store Domain</label>
                <input placeholder="your-store.myshopify.com" value={shopDomain} onChange={(e) => setShopDomain(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Admin API Access Token (shpat_...)</label>
                <input type="password" placeholder="shpat_xxxxxxxxxxxxxxxx" value={shopToken} onChange={(e) => setShopToken(e.target.value)} required className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
              </div>
              <button disabled={loading} className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold">
                {loading ? "Syncing GraphQL Data..." : "Connect & Sync Live Store"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}