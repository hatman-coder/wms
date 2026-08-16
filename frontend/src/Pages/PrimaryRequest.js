import { useState, useEffect, useMemo } from "react";
import axios from "axios";
import "../api/setupAxios";
import toast from "react-hot-toast";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  FiSearch,
  FiX,
  FiEdit2,
  FiTrash2,
  FiDownload,
  FiChevronDown,
  FiClipboard,
} from "react-icons/fi";
import { useNavigate } from "react-router-dom";

export default function PrimaryRequest() {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("wms-user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [searchInvoice, setSearchInvoice] = useState("");
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editableItems, setEditableItems] = useState([]);
  const [editableDate, setEditableDate] = useState("");
  const [filters, setFilters] = useState({
    status: "pending",
    type: "all",
    warehouse: user?.outlet || "Green Valley Hub",
    startDate: dayjs().startOf("month").format("YYYY-MM-DD"),
    endDate: dayjs().endOf("month").format("YYYY-MM-DD"),
  });
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmCallback, setConfirmCallback] = useState(() => {});
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const [pageExportDropdownOpen, setPageExportDropdownOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate("/login");
    } else if (user.outlet) {
      setFilters((prev) => ({ ...prev, warehouse: user.outlet }));
    }
  }, []);

  const getDisplayType = (type) => {
    const typeMap = {
      opening: "Opening",
      primary: "Stock In",
      secondary: "Sales",
      "market return": "Transfer from",
      "office return": "Transfer to",
      transfer: "Transfer",
    };
    return typeMap[type] || type;
  };

  const handleSearchInvoice = (query) => {
    setSearchInvoice(query);
    setFilters((prev) => ({ ...prev, invoiceNo: query }));
  };

  const fetchRequests = async () => {
    setIsLoading(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        try {
          const raw = localStorage.getItem("wms-user");
          currentUser = raw ? JSON.parse(raw) : null;
        } catch {
          currentUser = null;
        }
      }
      if (!currentUser) {
        toast.error("Please log in first");
        return;
      }
      if (!localStorage.getItem("wms-token")) {
        toast.error("Session expired — please log in again");
        return;
      }

      const params = {};
      if (filters.status !== "all") params.status = filters.status;
      if (filters.type !== "all") params.type = filters.type;
      if (filters.warehouse !== "all") params.outlet = filters.warehouse;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.invoiceNo) params.invoiceNo = filters.invoiceNo;

      const res = await axios.get("/order-requests", {
        params,
        headers: { "wms-user": JSON.stringify(currentUser) },
      });

      const data = res.data.data || [];
      const statusOrder = {
        pending: 0,
        change: 1,
        rejected: 2,
        confirmed: 3,
      };
      const sorted = [...data].sort((a, b) => {
        const statusDiff =
          (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99);
        if (statusDiff !== 0) return statusDiff;
        return (
          new Date(b.createdAt || b.date || 0) -
          new Date(a.createdAt || a.date || 0)
        );
      });
      setRequests(sorted);
    } catch (err) {
      console.error("[fetchRequests]", err);
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        (err.response?.status === 401
          ? "Session expired — please log in again"
          : err.message || "Failed to fetch requests");
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusUpdate = async (id, status) => {
    setIsConfirmLoading(true);
    try {
      await axios.put(
        `/order-requests/${id}`,
        { status },
        { headers: { "wms-user": JSON.stringify(user) } }
      );
      toast.success(`Request ${status}`);
      fetchRequests();
    } catch (err) {
      console.error("[handleStatusUpdate]", err);
      toast.error(err.response?.data?.message || "Failed to update status");
    } finally {
      setIsConfirmLoading(false);
      setShowConfirm(false);
    }
  };

  const onStatusUpdate = (id, status) => {
    setConfirmMessage(`Are you sure you want to ${status} this request?`);
    setConfirmCallback(() => () => handleStatusUpdate(id, status));
    setShowConfirm(true);
  };

  const openViewModal = (request) => {
    setSelectedRequest(request);
    setEditableDate(dayjs(request.date).format("YYYY-MM-DD"));
    setIsEditing(false);
  };

  const openEditModal = (request) => {
    setSelectedRequest(request);
    setEditableItems(
      request.items.map((item) => ({
        ...item,
        quantity: item.qty || item.quantity || item.newStock || 0,
      }))
    );
    setEditableDate(dayjs(request.date).format("YYYY-MM-DD"));
    setIsEditing(true);
  };

  const closeModal = () => {
    setSelectedRequest(null);
    setIsEditing(false);
    setEditableItems([]);
    setEditableDate("");
    setExportDropdownOpen(false);
    setPageExportDropdownOpen(false);
  };

  const updateEditableItem = (index, quantity) => {
    setEditableItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, quantity: parseInt(quantity) || 0 } : item
      )
    );
  };

  const removeEditableItem = (index) => {
    setEditableItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveEdit = async () => {
    if (editableItems.length === 0)
      return toast.error("No products in request");
    if (editableItems.some((item) => item.quantity < 0))
      return toast.error("All quantities must be greater than 0");
    if (!editableDate) return toast.error("Please select a valid date");

    let updatedItems;
    if (selectedRequest.type === "transfer") {
      updatedItems = editableItems.map((item) => ({
        from_barcode: item.from_barcode,
        to_barcode: item.to_barcode,
        quantity: item.quantity,
      }));
    } else {
      updatedItems = editableItems.map((item) => ({
        barcode: item.barcode,
        name: item.name || "Unknown Product",
        qty: item.quantity,
      }));
    }

    try {
      await axios.put(
        `/order-requests/${selectedRequest._id}/items`,
        { items: updatedItems, date: editableDate },
        { headers: { "wms-user": JSON.stringify(user) } }
      );
      toast.success("Request updated successfully!");
      fetchRequests();
      closeModal();
    } catch (err) {
      console.error("[handleSaveEdit]", err);
      toast.error(err.response?.data?.message || "Failed to update request");
    }
  };

  const handleDelete = async (id) => {
    setIsConfirmLoading(true);
    try {
      await axios.delete(`/order-requests/${id}`, {
        headers: { "wms-user": JSON.stringify(user) },
      });
      toast.success("Request deleted successfully!");
      fetchRequests();
    } catch (err) {
      console.error("[handleDelete]", err);
      toast.error(err.response?.data?.message || "Failed to delete request");
    } finally {
      setIsConfirmLoading(false);
      setShowConfirm(false);
    }
  };

  const onDelete = (id) => {
    setConfirmMessage("Are you sure you want to delete this request?");
    setConfirmCallback(() => () => handleDelete(id));
    setShowConfirm(true);
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const exportToExcel = (request) => {
    const rows = request.items.map((it) => ({
      "Invoice No": request.invoiceNo || request.transferNo || request._id,
      Date: dayjs(request.date).format("YYYY-MM-DD"),
      Status: request.status,
      Type: getDisplayType(request.type),
      Outlet: request.outlet,
      "Requested By": request.name || request.user,
      Barcode: it.barcode,
      Product: it.name,
      Quantity: it.qty || it.quantity || it.newStock || 0,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "OrderRequest");
    XLSX.writeFile(
      wb,
      `Order_Request_${request.invoiceNo || request.transferNo || request._id}.xlsx`
    );
    setExportDropdownOpen(false);
  };

  const exportPageToExcel = () => {
    const rows = requests.flatMap((request) =>
      request.items.map((it) => ({
        "Invoice No": request.invoiceNo || request.transferNo || request._id,
        Date: dayjs(request.date).format("YYYY-MM-DD"),
        Status: request.status,
        Type: getDisplayType(request.type),
        Outlet: request.outlet,
        "Requested By": request.name || request.user,
        Barcode: it.barcode,
        Product: it.name,
        Quantity: it.qty || it.quantity || it.newStock || 0,
      }))
    );
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "OrderRequests");
    XLSX.writeFile(wb, `All_Order_Requests_${dayjs().format("YYYY-MM-DD")}.xlsx`);
    setPageExportDropdownOpen(false);
  };

  const exportToPDF = (request) => {
    const doc = new jsPDF();
    
    doc.setFontSize(16);
    doc.text(
      `Order Request - ${request.invoiceNo || request.transferNo || request._id}`,
      14,
      15
    );
    
    const totalQty = request.items.reduce(
      (sum, item) => sum + (item.qty || item.quantity || item.newStock || 0),
      0
    );
    doc.setFontSize(10);
    doc.text(`Total Quantity: ${totalQty}`, 14, 25);
    
    const tableData = request.items.map((it) => [
      request.invoiceNo || request.transferNo || request._id,
      dayjs(request.date).format("DD MMM YYYY"),
      request.status,
      getDisplayType(request.type),
      request.outlet,
      it.barcode,
      it.name,
      (it.qty || it.quantity || it.newStock || 0).toString(),
    ]);
    
    autoTable(doc, {
      startY: 35,
      head: [['Invoice No', 'Date', 'Status', 'Type', 'Outlet', 'Barcode', 'Product', 'Qty']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
      margin: { top: 35 },
    });
    
    doc.save(
      `Order_Request_${request.invoiceNo || request.transferNo || request._id}.pdf`
    );
    setExportDropdownOpen(false);
  };

  const exportPageToPDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(16);
    doc.text(`All Order Requests - ${dayjs().format("YYYY-MM-DD")}`, 14, 15);
    
    const totalQty = requests.reduce(
      (sum, request) =>
        sum +
        request.items.reduce(
          (itemSum, item) =>
            itemSum + (item.qty || item.quantity || item.newStock || 0),
          0
        ),
      0
    );
    doc.setFontSize(10);
    doc.text(`Total Quantity: ${totalQty}`, 14, 25);
    
    const tableData = requests.flatMap((request) =>
      request.items.map((it) => [
        request.invoiceNo || request.transferNo || request._id,
        dayjs(request.date).format("DD MMM YYYY"),
        request.status,
        getDisplayType(request.type),
        request.outlet,
        it.barcode,
        it.name,
        (it.qty || it.quantity || it.newStock || 0).toString(),
      ])
    );
    
    autoTable(doc, {
      startY: 35,
      head: [['Invoice No', 'Date', 'Status', 'Type', 'Outlet', 'Barcode', 'Product', 'Qty']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
      margin: { top: 35 },
    });
    
    doc.save(`All_Order_Requests_${dayjs().format("YYYY-MM-DD")}.pdf`);
    setPageExportDropdownOpen(false);
  };

  useEffect(() => {
    if (user) {
      fetchRequests();
    }
  }, [filters]);

  // Compute total quantity dynamically based on isEditing
  const totalQuantity = useMemo(() => {
    return isEditing
      ? editableItems.reduce((sum, item) => sum + (item.quantity || 0), 0)
      : selectedRequest?.items.reduce(
          (sum, item) => sum + (item.qty || item.quantity || item.newStock || 0),
          0
        ) || 0;
  }, [isEditing, editableItems, selectedRequest]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/25">
              <FiClipboard className="h-6 w-6" aria-hidden />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Order requests
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">
                Search by invoice, then narrow by date, type, and status.
              </p>
            </div>
          </div>
          {user?.role === "ADMIN" && (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setPageExportDropdownOpen(!pageExportDropdownOpen)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700"
              >
                <FiDownload className="h-4 w-4" />
                <span>Export all</span>
                <FiChevronDown className="h-4 w-4 opacity-90" />
              </button>
              {pageExportDropdownOpen && (
                <div className="absolute right-0 z-20 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={exportPageToExcel}
                    className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Export to Excel
                  </button>
                  <button
                    type="button"
                    onClick={exportPageToPDF}
                    className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Export to PDF
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <label
              htmlFor="invoice-search"
              className="text-sm font-semibold text-slate-800"
            >
              Invoice number
            </label>
            <span className="text-xs text-slate-500">
              Full-width search — matches invoice / transfer no.
            </span>
          </div>
          <div className="relative mt-3">
            <FiSearch
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              id="invoice-search"
              type="search"
              value={searchInvoice}
              onChange={(e) => handleSearchInvoice(e.target.value)}
              placeholder="Enter invoice number…"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3.5 pl-12 pr-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 md:py-4 md:text-lg"
            />
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Date range & filters
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Start date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange("startDate", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                max={dayjs().format("YYYY-MM-DD")}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                End date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange("endDate", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                max={dayjs().format("YYYY-MM-DD")}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Type
              </label>
              <select
                value={filters.type}
                onChange={(e) => handleFilterChange("type", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="all">All</option>
                <option value="opening">Opening</option>
                <option value="primary">Stock In</option>
                <option value="secondary">Sales</option>
                <option value="office return">Stock Transfer</option>
                <option value="transfer">Product Transfer</option>
                <option value="return">Return</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange("status", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="change">Change</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            {!user?.outlet && (
              <div className="sm:col-span-2 lg:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Warehouse
                </label>
                <select
                  value={filters.warehouse}
                  onChange={(e) =>
                    handleFilterChange("warehouse", e.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="all">All</option>
                  <option value="Northstar Hub">Northstar Hub</option>
                  <option value="Green Valley Hub">Green Valley Hub</option>
                  <option value="Redline Depot">Redline Depot</option>
                </select>
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              <p className="text-sm text-slate-500">Loading requests…</p>
            </div>
          ) : requests.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="whitespace-nowrap px-4 py-3.5">Invoice no.</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Date</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-center">
                      Total qty
                    </th>
                    <th className="min-w-[180px] px-4 py-3.5">Type</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Status</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-center">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((request) => {
                    const totalQty = request.items.reduce(
                      (sum, item) =>
                        sum + (item.qty || item.quantity || item.newStock || 0),
                      0
                    );
                    const status = request.status;
                    const statusClass =
                      status === "confirmed"
                        ? "bg-emerald-50 text-emerald-800 ring-emerald-200/60"
                        : status === "rejected"
                          ? "bg-red-50 text-red-800 ring-red-200/60"
                          : status === "change"
                            ? "bg-amber-50 text-amber-900 ring-amber-200/60"
                            : "bg-slate-100 text-slate-700 ring-slate-200/80";
                    return (
                      <tr
                        key={request._id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openViewModal(request)}
                            className="font-medium text-indigo-600 hover:text-indigo-800 hover:underline"
                          >
                            {request.invoiceNo ||
                              request.transferNo ||
                              request._id}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
                          {dayjs(request.date).format("YYYY-MM-DD")}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-slate-800">
                          {totalQty}
                        </td>
                        <td className="max-w-xs px-4 py-3 text-slate-700">
                          <span className="capitalize">
                            {getDisplayType(request.type)}
                          </span>
                          {request.type === "transfer"
                            ? ` (${String(request.fromCategory?.name || request.fromCategory || "")} → ${String(request.toCategory?.name || request.toCategory || "")})`
                            : null}
                          {request.transferToOutlet
                            ? ` · ${request.transferToOutlet}`
                            : ""}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${statusClass}`}
                          >
                            {request.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {user?.role === "ADMIN" &&
                              request.status !== "confirmed" && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(request)}
                                  title="Edit"
                                  className="rounded-lg p-2 text-amber-600 transition hover:bg-amber-50"
                                >
                                  <FiEdit2 className="h-4 w-4" />
                                </button>
                              )}
                            {request.status !== "confirmed" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onStatusUpdate(request._id, "confirmed")
                                  }
                                  title="Confirm"
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onStatusUpdate(request._id, "change")
                                  }
                                  title="Change"
                                  className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-amber-600"
                                >
                                  Change
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onStatusUpdate(request._id, "rejected")
                                  }
                                  title="Reject"
                                  className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-red-700"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {user?.role === "ADMIN" &&
                              request.status !== "confirmed" && (
                                <button
                                  type="button"
                                  onClick={() => onDelete(request._id)}
                                  title="Delete"
                                  className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                                >
                                  <FiTrash2 className="h-4 w-4" />
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FiClipboard className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                No requests found
              </h3>
              <p className="mt-2 max-w-md text-sm text-slate-500">
                Try another invoice, widen the date range, or change filters.
              </p>
            </div>
          )}
        </section>
      </div>

      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-xl max-w-3xl w-full max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-semibold text-gray-800">
                Invoice No :{" "}
                {selectedRequest.invoiceNo ||
                  selectedRequest.transferNo ||
                  selectedRequest._id}
              </h2>
              <div className="flex items-center gap-4">
                <div className="bg-indigo-100 text-indigo-800 px-4 py-2 rounded-lg">
                  <span className="font-semibold">
                    Total Qty: {totalQuantity}
                  </span>
                </div>
                {user?.role === "ADMIN" && (
                  <div className="relative">
                    <button
                      onClick={() => setExportDropdownOpen(!exportDropdownOpen)}
                      className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm transition-colors"
                    >
                      <FiDownload className="text-lg" />
                      <span>Export</span>
                      <FiChevronDown />
                    </button>
                    {exportDropdownOpen && (
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-10">
                        <button
                          onClick={() => exportToExcel(selectedRequest)}
                          className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          Export to Excel
                        </button>
                        <button
                          onClick={() => exportToPDF(selectedRequest)}
                          className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          Export to PDF
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button
                  onClick={closeModal}
                  className="text-gray-600 hover:text-gray-800 transition"
                >
                  <FiX className="text-xl" />
                </button>
              </div>
            </div>
            <div className="mb-6 grid grid-cols-2 gap-4 text-sm text-gray-700">
              <p>
                <strong className="text-gray-900">Outlet:</strong>{" "}
                {selectedRequest.outlet}
              </p>
              <p>
                <strong className="text-gray-900">User:</strong>{" "}
                {selectedRequest.name || selectedRequest.user}
              </p>
              <p>
                <strong className="text-gray-900">Date:</strong>{" "}
                {isEditing ? (
                  <input
                    type="date"
                    value={editableDate}
                    onChange={(e) => setEditableDate(e.target.value)}
                    className="border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500"
                    max={dayjs().format("YYYY-MM-DD")}
                  />
                ) : (
                  dayjs(selectedRequest.date).format("YYYY-MM-DD HH:mm")
                )}
              </p>
              <p>
                <strong className="text-gray-900">Type:</strong>{" "}
                {getDisplayType(selectedRequest.type)}
                {selectedRequest.type === "transfer"
                  ? ` ${String(selectedRequest.toCategory?.name || selectedRequest.toCategory || "")}`
                  : ""}
              </p>
              <p>
                <strong className="text-gray-900">Status:</strong>{" "}
                {selectedRequest.status}
              </p>
              <p>
                <strong className="text-gray-900">Party Name:</strong>{" "}
                {selectedRequest.partyName}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50 text-gray-700">
                    <th className="p-3 text-left">Product</th>
                    <th className="p-3 text-center">Quantity</th>
                    {isEditing && <th className="p-3 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {(isEditing ? editableItems : selectedRequest.items).map(
                    (item, index) => (
                      <tr
                        key={index}
                        className="border-b hover:bg-gray-50 transition"
                      >
                        <td className="p-3 text-gray-800">
                          {selectedRequest.type === "transfer"
                            ? `${
                                item.from_name || item.from_barcode || "Unknown"
                              } → ${
                                item.to_name || item.to_barcode || "Unknown"
                              }`
                            : item.name || "Unknown Product"}
                        </td>
                        <td className="p-3 text-center text-gray-800">
                          {isEditing ? (
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) =>
                                updateEditableItem(index, e.target.value)
                              }
                              className="w-20 border border-gray-300 rounded px-2 py-1 text-center focus:ring-2 focus:ring-blue-500"
                            />
                          ) : (
                            item.qty || item.quantity || item.newStock || 0
                          )}
                        </td>
                        {isEditing && (
                          <td className="p-3 text-center">
                            <button
                              onClick={() => removeEditableItem(index)}
                              className="text-red-600 hover:text-red-800 transition"
                            >
                              <FiTrash2 className="text-lg" />
                            </button>
                          </td>
                        )}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
            {isEditing && (
              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={handleSaveEdit}
                  className="bg-blue-600 text-white px-6 py-2 rounded-xl hover:bg-blue-700 transition font-medium"
                >
                  Save Changes
                </button>
                <button
                  onClick={closeModal}
                  className="bg-gray-200 text-gray-800 px-6 py-2 rounded-xl hover:bg-gray-300 transition font-medium"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full">
            <h3 className="text-xl font-semibold text-gray-800 mb-4">
              Confirm Action
            </h3>
            <p className="text-gray-600 mb-6">{confirmMessage}</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  confirmCallback();
                }}
                disabled={isConfirmLoading}
                className={`bg-blue-600 text-white px-6 py-2 rounded-xl font-medium flex items-center gap-2
                  ${
                    isConfirmLoading
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:bg-blue-700 transition"
                  }`}
              >
                {isConfirmLoading ? (
                  <>
                    <svg
                      className="animate-spin h-5 w-5 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Processing...
                  </>
                ) : (
                  "Yes"
                )}
              </button>
              <button
                onClick={() => setShowConfirm(false)}
                disabled={isConfirmLoading}
                className={`bg-gray-200 text-gray-800 px-6 py-2 rounded-xl font-medium
                  ${
                    isConfirmLoading
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:bg-gray-300 transition"
                  }`}
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}