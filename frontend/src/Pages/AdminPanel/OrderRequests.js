import React, { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import "../../api/setupAxios";
import dayjs from "dayjs";
import AdminSidebar from "../../Component/AdminSidebar";
import * as XLSX from "xlsx";
import {
  FiSearch,
  FiDownload,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiChevronDown,
  FiChevronRight,
  FiClipboard,
  FiRefreshCw,
  FiPackage,
} from "react-icons/fi";

/* ─────────────────────────── axios helper ─────────────────────────── */
const api = axios;

/* ─────────────────────────── component ────────────────────────────── */
export default function OrderRequests() {
  /* ─────────── state ─────────── */
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expandedRow, setExpandedRow] = useState(null);

  /* filters */
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));
  const [statusFilter, setStatusFilter] = useState("pending");
  const [search, setSearch] = useState("");

  /* ─────────── fetch ─────────── */
  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get("/order-requests", {
        params: {
          status: statusFilter || undefined,
          month: selectedMonth || undefined,
        },
      });
      setRequests(data.data || []);
    } catch (err) {
      setError("Could not load requests");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, selectedMonth]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  /* ─────────── derived list ─────────── */
  const filtered = useMemo(() => {
    if (!search.trim()) return requests;
    const q = search.trim().toLowerCase();
    return requests.filter(
      (r) =>
        r.name?.toLowerCase().includes(q) ||
        r.outlet?.toLowerCase().includes(q) ||
        r.zone?.toLowerCase().includes(q)
    );
  }, [search, requests]);

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const completedCount = requests.filter(
    (r) => r.status === "confirmed" || r.status === "completed"
  ).length;

  /* ─────────── mark complete ─────────── */
  const markCompleted = async (id) => {
    if (!window.confirm("Mark this request as completed?")) return;
    try {
      await api.put(`/order-requests/${id}`, { status: "confirmed" });
      setRequests((prev) =>
        prev.map((r) => (r._id === id ? { ...r, status: "confirmed" } : r))
      );
    } catch (err) {
      alert("Update failed");
      console.error(err);
    }
  };

  /* ─────────── excel export ─────────── */
  const exportToExcel = () => {
    const rows = filtered.flatMap((req) =>
      req.items.map((it) => ({
        Date: dayjs(req.date).format("YYYY-MM-DD"),
        Status: req.status,
        name: req.name,
        Outlet: req.outlet,
        Zone: req.zone,
        Barcode: it.barcode,
        Product: it.name,
        quantity: it.quantity,
        "Price DP": it.dp,
        "Price TP": it.tp,
      }))
    );
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "PrimaryRequests");
    XLSX.writeFile(
      wb,
      `Primary_Requests_${selectedMonth}_${statusFilter || "all"}.xlsx`
    );
  };

  /* ─────────── toggle row expansion ─────────── */
  const toggleRow = (id) => {
    setExpandedRow(expandedRow === id ? null : id);
  };

  const statusTabs = [
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Completed" },
    { value: "", label: "All" },
  ];

  /* ─────────── render ─────────── */
  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />

      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto max-w-[1600px]">
          {/* Header */}
          <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
                <FiClipboard className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                  Order requests
                </h1>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                  Review primary orders, line items, and mark requests complete
                  when fulfilled.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => fetchRequests()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <FiRefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={exportToExcel}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiDownload className="h-4 w-4" />
                Export Excel
              </button>
            </div>
          </header>

          {/* Filters */}
          <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm md:p-6">
            <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-3">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Month
                </label>
                <div className="relative">
                  <FiCalendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="lg:col-span-5">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </label>
                <div className="flex flex-wrap gap-2">
                  {statusTabs.map((tab) => (
                    <button
                      key={tab.value || "all"}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                        statusFilter === tab.value
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Search
                </label>
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    placeholder="Name, outlet, zone…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Stats */}
          <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  Total requests
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <FiPackage className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tabular-nums text-slate-900">
                {requests.length}
              </p>
            </div>
            <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  Pending
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <FiClock className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tabular-nums text-slate-900">
                {pendingCount}
              </p>
            </div>
            <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  Completed
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <FiCheckCircle className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tabular-nums text-slate-900">
                {completedCount}
              </p>
            </div>
          </section>

          {/* Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            {loading ? (
              <div className="flex h-64 flex-col items-center justify-center gap-3">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                <p className="text-sm text-slate-500">Loading requests…</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <p className="text-sm font-medium text-red-600">{error}</p>
                <button
                  type="button"
                  onClick={fetchRequests}
                  className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Try again
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FiClipboard className="h-7 w-7" />
                </div>
                <p className="text-base font-medium text-slate-800">
                  No requests match your filters
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Try another month, status, or clear the search.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("");
                    setSelectedMonth(dayjs().format("YYYY-MM"));
                  }}
                  className="mt-6 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead>
                    <tr className="bg-slate-50/90 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th scope="col" className="w-10 px-4 py-4" />
                      <th scope="col" className="px-4 py-4">
                        Date
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Requested by
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Outlet
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Zone
                      </th>
                      <th scope="col" className="px-4 py-4 text-right">
                        Total qty
                      </th>
                      <th scope="col" className="px-4 py-4 text-right">
                        Lines
                      </th>
                      <th scope="col" className="px-4 py-4 text-center">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-4 text-center">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((req) => (
                      <React.Fragment key={req._id}>
                        <tr
                          className={`transition ${
                            expandedRow === req._id
                              ? "bg-indigo-50/50"
                              : "hover:bg-slate-50/80"
                          }`}
                        >
                          <td className="px-4 py-3 align-middle">
                            <button
                              type="button"
                              onClick={() => toggleRow(req._id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-indigo-600"
                              aria-expanded={expandedRow === req._id}
                              aria-label={
                                expandedRow === req._id
                                  ? "Collapse line items"
                                  : "Expand line items"
                              }
                            >
                              {expandedRow === req._id ? (
                                <FiChevronDown className="h-5 w-5" />
                              ) : (
                                <FiChevronRight className="h-5 w-5" />
                              )}
                            </button>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-900">
                            {dayjs(req.date).format("DD MMM YYYY")}
                          </td>
                          <td className="max-w-[140px] truncate px-4 py-3 text-sm text-slate-600" title={req.name}>
                            {req.name}
                          </td>
                          <td className="max-w-[160px] truncate px-4 py-3 text-sm text-slate-600" title={req.outlet}>
                            {req.outlet}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                            {req.zone}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-slate-800">
                            {req.items.reduce((s, i) => s + i.quantity, 0)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-slate-600">
                            {req.items.length}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-center">
                            {req.status === "confirmed" || req.status === "completed" ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/60">
                                <FiCheckCircle className="h-3.5 w-3.5" />
                                Done
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200/60">
                                <FiClock className="h-3.5 w-3.5" />
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-center">
                            {req.status === "pending" ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markCompleted(req._id);
                                }}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                              >
                                Complete
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>

                        {expandedRow === req._id && (
                          <tr>
                            <td colSpan={9} className="bg-slate-50/80 px-4 pb-6 pt-0">
                              <div className="ml-2 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                  Line items
                                </p>
                                <div className="overflow-x-auto rounded-lg border border-slate-100">
                                  <table className="min-w-full divide-y divide-slate-100 text-sm">
                                    <thead className="bg-slate-50">
                                      <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        <th className="px-4 py-2">Barcode</th>
                                        <th className="px-4 py-2">Product</th>
                                        <th className="px-4 py-2 text-right">
                                          Qty
                                        </th>
                                        <th className="px-4 py-2 text-right">
                                          DP
                                        </th>
                                        <th className="px-4 py-2 text-right">
                                          TP
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50 bg-white">
                                      {req.items.map((it, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50/50">
                                          <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-700">
                                            {it.barcode}
                                          </td>
                                          <td className="px-4 py-2.5 text-slate-800">
                                            {it.name}
                                          </td>
                                          <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-700">
                                            {it.quantity}
                                          </td>
                                          <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-600">
                                            {it.dp}
                                          </td>
                                          <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-600">
                                            {it.tp}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
