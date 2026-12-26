import React, { useEffect, useState, useCallback, useRef } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Users,
  RefreshCw,
  Loader2,
  Shield,
  Clock,
  Activity,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { superAdminAPI } from "../../services/api";

// ─── helpers ──────────────────────────────────────────────────────────────────

function prettyStatus(s) {
  if (s == null || s === "") return "Unknown";
  return String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

// ─── sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon: Icon, title, value, description, accentClass, gradient }) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-white shadow-sm hover:shadow border border-slate-200 transition-all group">
      <div className="p-4 flex items-center gap-4">
        <div
          className={`shrink-0 inline-flex rounded-xl p-3 ${accentClass} transition-transform`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-0.5 truncate">
            {title}
          </p>
          <p className="text-2xl font-black text-slate-900 tabular-nums leading-none">
            {value ?? "\u2014"}
          </p>
          {description && (
            <p className="text-[11px] text-slate-400 font-medium mt-1">{description}</p>
          )}
        </div>
      </div>
      <div
        className={`absolute bottom-0 left-0 right-0 h-0.5 ${gradient} opacity-60`}
      />
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm text-sm">
      {label && <p className="font-semibold text-slate-700 mb-1.5">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2">
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ background: p.color || p.fill }}
          />
          <span className="text-slate-500">{p.name}:</span>
          <span className="font-bold text-slate-900">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

// ─── main ─────────────────────────────────────────────────────────────────────

const REFRESH_INTERVAL = 30;

export default function SuperAdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL);
  const [lastUpdated, setLastUpdated] = useState(null);
  const countRef = useRef(REFRESH_INTERVAL);
  const now = useNow();

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const ov = await superAdminAPI.overview();
      setOverview(ov.data);
      setLastUpdated(new Date());
      countRef.current = REFRESH_INTERVAL;
      setCountdown(REFRESH_INTERVAL);
      if (!silent) toast.success("Dashboard refreshed");
    } catch (e) {
      console.error(e);
      if (!silent) toast.error("Could not load platform overview.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  // auto-refresh countdown
  useEffect(() => {
    const tick = setInterval(() => {
      countRef.current -= 1;
      setCountdown(countRef.current);
      if (countRef.current <= 0) {
        load(true);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [load]);

  const t = overview?.totals;
  const signupData = overview?.tenant_signups_by_month || [];

  const ago = lastUpdated ? Math.floor((now - lastUpdated) / 1000) : null;

  return (
    <div className="space-y-5 pb-8">

      {/* ── Header ── */}
      <div className="relative">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Platform Overview
              </h1>
              <p className="text-slate-500 text-sm mt-0.5">
                Live summary across all organisations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* live clock */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-sm text-slate-600 font-mono">
              <Clock className="h-4 w-4 text-slate-400" />
              {now.toLocaleTimeString()}
            </div>

            {/* last updated */}
            {lastUpdated && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs text-slate-500">
                <Activity className="h-4 w-4 text-emerald-500" />
                Updated {ago}s ago
              </div>
            )}

            {/* refresh button */}
            <button
              type="button"
              onClick={() => load(false)}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-white
                bg-brand-600 hover:bg-brand-700 
                disabled:opacity-50 shadow-sm transition-all"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
              <span className="text-xs font-mono opacity-70">({countdown}s)</span>
            </button>
          </div>
        </div>
      </div>

      {loading && !overview ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          <p className="text-slate-500 text-sm animate-pulse">
            Fetching platform data…
          </p>
        </div>
      ) : (
        <>
          {/* ── Two main KPI cards ── */}
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard
              icon={Building2}
              title="Companies"
              value={t?.tenants}
              description="Registered organisations on the platform"
              accentClass="bg-red-50 text-brand-600 border border-red-100"
              gradient="bg-brand-600"
            />
            <StatCard
              icon={Users}
              title="Company Users"
              value={t?.tenant_users}
              description="Total users across all companies"
              accentClass="bg-slate-100 text-slate-700 border border-slate-200"
              gradient="bg-slate-600"
            />
          </div>

          {/* ── Company onboarding trend ── */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
              <div className="p-1.5 bg-red-50 text-brand-600 rounded-lg">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Company Onboarding Trend</h3>
                <p className="text-xs text-slate-500">New organisations joined — last 12 months</p>
              </div>
            </div>

            {!signupData.some((x) => x.count > 0) ? (
              <div className="flex flex-col items-center justify-center h-40 gap-2 text-slate-400">
                <AlertTriangle className="h-7 w-7" />
                <p className="text-sm">No signup data in this window</p>
              </div>
            ) : (
              <div className="h-52 px-4 py-3">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={signupData}>
                    <defs>
                      <linearGradient id="signupGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0C66E4" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="#0C66E4" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} stroke="transparent" interval={1} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} stroke="transparent" />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#0C66E4"
                      strokeWidth={2.5}
                      fill="url(#signupGrad)"
                      dot={{ r: 4, fill: "#0C66E4", stroke: "#fff", strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: "#0C66E4" }}
                      name="New companies"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* ── Top tenants table (companies + users only) ── */}
          {(overview?.top_tenants || []).length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
                <div className="p-1.5 bg-red-50 text-brand-600 rounded-lg">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Companies by User Count</h3>
                  <p className="text-xs text-slate-500">All registered organisations</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60">
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-slate-400">  #</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-slate-400">Company</th>
                      <th className="px-4 py-3 text-center text-[11px] font-bold uppercase tracking-widest text-slate-400 pr-5">Users</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(overview?.top_tenants || []).map((org, idx) => (
                      <tr key={org.id} className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3">
                          <span className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black ${
                            idx === 0 ? "bg-amber-100 text-amber-600"
                            : idx === 1 ? "bg-slate-100 text-slate-500"
                            : idx === 2 ? "bg-orange-100 text-orange-600"
                            : "bg-slate-50 text-slate-400"
                          }`}>
                            {idx + 1}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-xl bg-brand-600 flex items-center justify-center text-xs font-black text-white shadow-sm shrink-0">
                              {org.name[0]?.toUpperCase()}
                            </div>
                            <span className="font-semibold text-slate-900">{org.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center pr-5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                            <Users className="h-3 w-3" />
                            {org.users}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Footer ── */}
          <p className="text-center text-slate-400 text-xs pb-2">
            Data auto-refreshes every {REFRESH_INTERVAL} seconds · Read-only platform view
          </p>
        </>
      )}
    </div>
  );
}
