import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf/dist/jspdf.umd.min.js";
import "jspdf-autotable";
import autoTable from "jspdf-autotable";
import AdminSidebar from "../Component/AdminSidebar";
import { toast } from "react-hot-toast";
import { CloudCog } from "lucide-react";
import {
  FiSearch,
  FiX,
  FiEdit2,
  FiTrash2,
  FiDownload,
  FiChevronDown,
} from "react-icons/fi";

const StockTransactionsReport = () => {
  const user = JSON.parse(localStorage.getItem("wms-user"));
  const [selectedOutlet, setSelectedOutlet] = useState(user?.outlet || "");
  const [outletSearch, setOutletSearch] = useState(user?.outlet || "");
  const [showOutletDropdown, setShowOutletDropdown] = useState(false);
  const [outlets, setOutlets] = useState([]);
  const outletDropdownRef = useRef(null);
  const [exportDropdown, setExportDropdown] = useState(false);
  const [selectedType, setSelectedType] = useState("primary");
  const [dateRange, setDateRange] = useState({
    start: dayjs().startOf("month").format("YYYY-MM-DD"),
    end: dayjs().endOf("month").format("YYYY-MM-DD"),
  });
  const [invoiceSearch, setInvoiceSearch] = useState(""); // New state for invoice search
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [groups, setGroups] = useState([]);
  const [error, setError] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null); // For view mode
  const [editingGroup, setEditingGroup] = useState(null); // For edit mode
  const [editForm, setEditForm] = useState({
    date: "",
    type: "",
    partyName: "",
  });
  const [editableItems, setEditableItems] = useState([]);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmCallback, setConfirmCallback] = useState(() => {});
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);

  useEffect(() => {
    fetchOutlets();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        outletDropdownRef.current &&
        !outletDropdownRef.current.contains(event.target)
      ) {
        setShowOutletDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchOutlets = async () => {
    try {
      const response = await axios.get(
        "/get-outlets",
        {
          headers: { "wms-user": JSON.stringify(user) },
        }
      );
      setOutlets(response.data);
    } catch (error) {
      console.error("Error fetching outlets:", error);
      toast.error("Failed to fetch outlets");
    }
  };

  const fetchReportData = async () => {
    if (!selectedOutlet) {
      toast.error("Please select an outlet");
      return;
    }
    if (dayjs(dateRange.end).isBefore(dayjs(dateRange.start))) {
      toast.error("End date cannot be before start date");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const params = {
        outlet: selectedOutlet,
        startDate: dayjs(dateRange.start).format("YYYY-MM-DD HH:mm:ss"),
        endDate: dayjs(dateRange.end).format("YYYY-MM-DD HH:mm:ss"),
      };
      if (selectedType) params.type = selectedType;

      const response = await axios.get(
        "/detailed-stock-transactions",
        { params, headers: { "wms-user": JSON.stringify(user) } }
      );

      if (response.data?.success) {
        setReportData(response.data.data);
        const grouped = {};
        response.data.data.forEach((txn) => {
          const inv = txn.invoiceNo || "No Invoice";
          if (!grouped[inv]) {
            grouped[inv] = {
              invoiceNo: inv,
              date: txn.date,
              type: txn.type,
              user: txn.user,
              partyName: txn.partyName || "",
              outlet: txn.outlet,
              items: [],
              totalQty: 0,
            };
          }
          grouped[inv].items.push(txn);
          grouped[inv].totalQty += txn.quantity;
        });
        setGroups(
          Object.values(grouped).sort(
            (a, b) => new Date(b.date) - new Date(a.date)
          )
        );
      } else {
        throw new Error(response.data?.message || "Invalid response format");
      }
    } catch (error) {
      console.error("Fetch error:", error);
      let errorMessage = "Failed to load report data";
      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `Server error: ${error.response.status}`;
      }
      setError(errorMessage);
      setReportData(null);
      setGroups([]);
    } finally {
      setLoading(false);
    }
  };

  const getDisplayType = (type) => {
    const typeMap = {
      opening: "Opening",
      primary: "Stock In",
      secondary: "Sales",
      "market return": "Transfer from",
      "office return": "Transfer to",
    };
    return typeMap[type] || type;
  };

  const exportToExcel = () => {
    if (!reportData) return;

    const rows = reportData.map((txn) => ({
      "Invoice No": txn.invoiceNo || "No Invoice",
      Date: dayjs(txn.date).format("YYYY-MM-DD"),
      Type: getDisplayType(txn.type),
      Outlet: txn.outlet,
      "Created By": txn.user,
      Barcode: txn.barcode,
      Product: txn.productName,
      Quantity: txn.quantity,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Stock Transactions");
    XLSX.writeFile(
      wb,
      `Stock_Transactions_${selectedOutlet}_${dayjs().format(
        "YYYY-MM-DD"
      )}.xlsx`
    );
    setExportDropdown(false);
  };

  const exportToPDF = () => {
    if (!reportData) return;

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(16);
    doc.text(`Stock Transactions - ${selectedOutlet}`, 14, 15);
    doc.setFontSize(10);
    doc.text(
      `Period: ${dayjs(dateRange.start).format("DD-MM-YY")} to ${dayjs(
        dateRange.end
      ).format("DD-MM-YY")}`,
      14,
      25
    );
    const headers = [
      [
        "Invoice No",
        "Date",
        "Type",
        "Outlet",
        "Created By",
        "Barcode",
        "Product",
        "Qty",
      ],
    ];
    const data = reportData.map((txn) => [
      txn.invoiceNo || "No Invoice",
      dayjs(txn.date).format("DD-MM-YY"),
      getDisplayType(txn.type),
      txn.outlet,
      txn.user,
      txn.barcode,
      txn.productName,
      txn.quantity.toString(),
    ]);

    autoTable(doc, {
      head: headers,
      body: data,
      startY: 35,
      theme: "grid",
      headStyles: { fillColor: [79, 70, 229] },
      styles: { fontSize: 8 },
    });

    doc.save(
      `Stock_Transactions_${selectedOutlet || "all"}_${dayjs().format(
        "YYYYMMDD"
      )}.pdf`
    );
    setExportDropdown(false);
  };

  const openViewModal = (group) => {
    setSelectedGroup(group);
    setEditingGroup(null);
  };

  const handleEdit = (group) => {
    setEditingGroup(group);
    setSelectedGroup(null);
    setEditForm({
      date: dayjs(group.date).format("YYYY-MM-DD"),
      type: group.type,
      partyName: group.partyName || "",
    });
    setEditableItems(
      group.items.map((item) => ({
        ...item,
        quantity: item.quantity,
      }))
    );
  };

  const closeModal = () => {
    setSelectedGroup(null);
    setEditingGroup(null);
    setEditableItems([]);
    setEditForm({ date: "", type: "", partyName: "" });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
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
      return toast.error("No products in transaction");
    if (editableItems.some((item) => item.quantity < 0))
      return toast.error("All quantities must be greater than 0");
    if (!editForm.date) return toast.error("Please select a valid date");

    try {
      const payload = {
        date: dayjs(editForm.date).format("YYYY-MM-DD HH:mm:ss"),
        type: editForm.type,
        partyName: editForm.partyName,
        items: editableItems.map((item) => ({
          _id: item._id,
          quantity: item.quantity,
        })),
      };
      await axios.put(
        `/stock-transactions/invoice/${encodeURIComponent(
          editingGroup.invoiceNo
        )}`,
        payload,
        { headers: { "wms-user": JSON.stringify(user) } }
      );
      toast.success("Transaction updated successfully!");
      closeModal();
      fetchReportData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update transaction"
      );
      console.error("Error:", error);
    }
  };

  const onDelete = (invoiceNo) => {
    setConfirmMessage("Are you sure you want to delete this transaction? This will also delete the associated order request if it exists.");
    setConfirmCallback(() => () => handleDelete(invoiceNo));
    setShowConfirm(true);
  };

  const handleDelete = async (invoiceNo) => {
    setIsConfirmLoading(true);
    try {
      // Delete stock transaction
      await axios.delete(
        `/stock-transactions/invoice/${encodeURIComponent(
          invoiceNo
        )}`,
        { headers: { "wms-user": JSON.stringify(user) } }
      );
      toast.success("Transaction deleted successfully!");

      // Attempt to delete associated order request
      // Delete associated order request by invoiceNo
      await axios.delete(
        `/order-requests/invoice/${encodeURIComponent(
          invoiceNo
        )}`,
        { headers: { "wms-user": JSON.stringify(user) } }
      );
      toast.success("Associated order request deleted successfully!");

      fetchReportData();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to delete transaction or associated order request"
      );
      console.error("Error:", error);
    } finally {
      setIsConfirmLoading(false);
      setShowConfirm(false);
    }
  };

  const movement = reportData
    ? reportData.reduce(
        (acc, txn) => {
          switch (txn.type) {
            case "opening":
              acc.openingQty += txn.quantity;
              break;
            case "primary":
              acc.primaryQty += txn.quantity;
              break;
            case "secondary":
              acc.secondaryQty += txn.quantity;
              break;
            case "market return":
              acc.marketReturnQty += txn.quantity;
              break;
            case "office return":
              acc.officeReturnQty += txn.quantity;
              break;
            default:
              break;
          }
          return acc;
        },
        {
          openingQty: 0,
          primaryQty: 0,
          secondaryQty: 0,
          marketReturnQty: 0,
          officeReturnQty: 0,
        }
      )
    : null;

  const filteredOutlets = outlets.filter((outlet) =>
    outlet?.toLowerCase().includes(outletSearch?.toLowerCase())
  );

  // Filter groups based on invoice search
  const filteredGroups = groups.filter((group) =>
    group.invoiceNo.toLowerCase().includes(invoiceSearch.toLowerCase())
  );

  const handleOutletSelect = (outlet) => {
    setSelectedOutlet(outlet);
    setOutletSearch(outlet);
    setShowOutletDropdown(false);
  };

  const handleFilterClick = () => {
    fetchReportData();
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      {!user?.outlet && <AdminSidebar />}
      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto w-full max-w-[1600px]">
          <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
                <CloudCog className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                  Stock Update Transactions
                </h1>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                  Review, edit, and export invoice-level stock updates with
                  warehouse and date filters.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-auto">
              <button
                onClick={() => setExportDropdown(!exportDropdown)}
                className="inline-flex w-full items-center justify-between gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                disabled={!reportData}
              >
                <span>Export All</span>
                <FiChevronDown className="h-4 w-4" />
              </button>
              {exportDropdown && (
                <div className="absolute right-0 z-20 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:w-48">
                  <button
                    onClick={() => {
                      exportToExcel();
                      setExportDropdown(false);
                    }}
                    className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 transition-colors duration-150 hover:bg-slate-100"
                  >
                    Export to Excel
                  </button>
                  <button
                    onClick={() => {
                      exportToPDF();
                      setExportDropdown(false);
                    }}
                    className="block w-full px-4 py-2.5 text-left text-sm text-slate-700 transition-colors duration-150 hover:bg-slate-100"
                  >
                    Export to PDF
                  </button>
                </div>
              )}
            </div>
          </header>

          <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm md:p-6">
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6 items-end">
    {!user?.outlet && (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Warehouse
        </label>
        <select
          value={selectedOutlet}
          onChange={(e) => handleOutletSelect(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Select Warehouse</option>
          {outlets.map((outlet, index) => (
            <option key={index} value={outlet}>
              {outlet}
            </option>
          ))}
        </select>
      </div>
    )}
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Type
      </label>
      <select
        value={selectedType}
        onChange={(e) => setSelectedType(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
      >
        <option value="">All Types</option>
        <option value="opening">Opening</option>
        <option value="primary">Stock In</option>
        <option value="secondary">Sales</option>
        <option value="market return">Transfer from</option>
        <option value="office return">Transfer to</option>
      </select>
    </div>
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Start Date
      </label>
      <input
        type="date"
        value={dateRange.start}
        onChange={(e) =>
          setDateRange({ ...dateRange, start: e.target.value })
        }
        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
        max={dayjs().format("YYYY-MM-DD")}
      />
    </div>
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        End Date
      </label>
      <input
        type="date"
        value={dateRange.end}
        onChange={(e) =>
          setDateRange({ ...dateRange, end: e.target.value })
        }
        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
        max={dayjs().format("YYYY-MM-DD")}
      />
    </div>
    <div className="relative">
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Invoice No
      </label>
      <input
        type="text"
        value={invoiceSearch}
        onChange={(e) => setInvoiceSearch(e.target.value)}
        placeholder="Search Invoice..."
        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
      />
      {/* <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 text-lg" /> */}
    </div>
    <div>
      <button
        onClick={handleFilterClick}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700"
        disabled={loading}
      >
        <FiSearch className="h-4 w-4" />
        Apply Filters
      </button>
    </div>
  </div>
</section>


          {error && (
            <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-sm font-medium text-red-700">{error}</p>
            </div>
          )}

          {!loading && movement && (
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                <p className="text-sm text-slate-500">Opening Qty</p>
                <p className="text-2xl font-semibold tabular-nums text-purple-700">
                  {movement.openingQty}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                <p className="text-sm text-slate-500">Primary Qty</p>
                <p className="text-2xl font-semibold tabular-nums text-blue-700">
                  {movement.primaryQty}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                <p className="text-sm text-slate-500">Secondary Qty</p>
                <p className="text-2xl font-semibold tabular-nums text-orange-700">
                  {movement.secondaryQty}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                <p className="text-sm text-slate-500">Market Return Qty</p>
                <p className="text-2xl font-semibold tabular-nums text-green-700">
                  {movement.marketReturnQty}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md">
                <p className="text-sm text-slate-500">Office Return Qty</p>
                <p className="text-2xl font-semibold tabular-nums text-yellow-700">
                  {movement.officeReturnQty}
                </p>
              </div>
            </div>
          )}

          {loading && (
            <div className="flex justify-center py-12">
              <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-indigo-600" />
            </div>
          )}

          {!loading && filteredGroups.length > 0 && (
            <div className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-slate-700">
                      <th className="p-3 text-left">Invoice No.</th>
                      <th className="p-3 text-left">Date</th>
                      <th className="p-3 text-center">Total Quantity</th>
                      <th className="p-3 text-left">Type</th>
                      <th className="p-3 text-left">Created By</th>
                      <th className="p-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGroups.map((group) => (
                      <tr key={group.invoiceNo} className="border-b transition hover:bg-slate-50">
                        <td className="p-3">
                          <button
                            onClick={() => openViewModal(group)}
                            className="text-blue-600 hover:text-blue-800 font-medium transition"
                          >
                            {group.invoiceNo}
                          </button>
                        </td>
                        <td className="p-3 text-gray-800">
                          {dayjs(group.date).format("YYYY-MM-DD")}
                        </td>
                        <td className="p-3 text-center text-gray-800">
                          {group.totalQty}
                        </td>
                        <td className="p-3 capitalize text-gray-800">
                          {getDisplayType(group.type)}
                        </td>
                        <td className="p-3 text-gray-800">{group.user}</td>
                        <td className="p-3 text-center">
                          <div className="flex justify-center gap-3">
                            {user.role === "ADMIN" && group.invoiceNo !== "No Invoice" && (
                              <>
                                <button
                                  onClick={() => handleEdit(group)}
                                  title="Edit"
                                  className="text-yellow-600 hover:text-yellow-800 transition"
                                >
                                  <FiEdit2 className="text-lg" />
                                </button>
                                <button
                                  onClick={() => onDelete(group.invoiceNo)}
                                  title="Delete"
                                  className="text-red-600 hover:text-red-800 transition"
                                >
                                  <FiTrash2 className="text-lg" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && filteredGroups.length === 0 && selectedOutlet && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
              <h3 className="text-xl font-medium text-slate-900">
                No transactions found
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Try adjusting the filters or invoice search
              </p>
            </div>
          )}

          {(selectedGroup || editingGroup) && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-8 rounded-xl max-w-3xl w-full max-h-[80vh] overflow-y-auto shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-semibold text-gray-800">
                    Invoice No : {(selectedGroup || editingGroup).invoiceNo}
                  </h2>
                  <div className="flex items-center gap-4">
                    <div className="bg-indigo-100 text-indigo-800 px-4 py-2 rounded-lg">
                      <span className="font-semibold">
                        Total Qty: {(selectedGroup || editingGroup).totalQty}
                      </span>
                    </div>
                    {user?.role === "ADMIN" && selectedGroup && selectedGroup.invoiceNo !== "No Invoice" && (
                      <div className="relative">
                        <button
                          onClick={() => setExportDropdown(!exportDropdown)}
                          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm transition-colors"
                        >
                          <FiDownload className="text-lg" />
                          <span>Export</span>
                          <FiChevronDown />
                        </button>
                        {exportDropdown && (
                          <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-10">
                            <button
                              onClick={() => {
                                const group = selectedGroup;
                                const rows = group.items.map((item) => ({
                                  "Invoice No": group.invoiceNo,
                                  Date: dayjs(group.date).format("YYYY-MM-DD"),
                                  Type: getDisplayType(group.type),
                                  Outlet: group.outlet,
                                  "Created By": group.user,
                                  Barcode: item.barcode,
                                  Product: item.productName,
                                  Quantity: item.quantity,
                                }));
                                const wb = XLSX.utils.book_new();
                                const ws = XLSX.utils.json_to_sheet(rows);
                                XLSX.utils.book_append_sheet(wb, ws, "Transaction");
                                XLSX.writeFile(
                                  wb,
                                  `Transaction_${group.invoiceNo}.xlsx`
                                );
                                setExportDropdown(false);
                              }}
                              className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            >
                              Export to Excel
                            </button>
                            <button
                              onClick={() => {
                                const group = selectedGroup;
                                const doc = new jsPDF();
                                doc.setFontSize(16);
                                doc.text(
                                  `Transaction - ${group.invoiceNo}`,
                                  14,
                                  15
                                );
                                doc.setFontSize(10);
                                doc.text(
                                  `Total Quantity: ${group.totalQty}`,
                                  14,
                                  25
                                );
                                const tableData = group.items.map((item) => [
                                  group.invoiceNo,
                                  dayjs(group.date).format("DD MMM YYYY"),
                                  getDisplayType(group.type),
                                  group.outlet,
                                  item.barcode,
                                  item.productName,
                                  item.quantity.toString(),
                                ]);
                                autoTable(doc, {
                                  startY: 35,
                                  head: [
                                    [
                                      "Invoice No",
                                      "Date",
                                      "Type",
                                      "Outlet",
                                      "Barcode",
                                      "Product",
                                      "Qty",
                                    ],
                                  ],
                                  body: tableData,
                                  theme: "grid",
                                  headStyles: { fillColor: [79, 70, 229] },
                                  margin: { top: 35 },
                                });
                                doc.save(`Transaction_${group.invoiceNo}.pdf`);
                                setExportDropdown(false);
                              }}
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
                    {(selectedGroup || editingGroup).outlet}
                  </p>
                  <p>
                    <strong className="text-gray-900">User:</strong>{" "}
                    {(selectedGroup || editingGroup).user}
                  </p>
                  <p>
                    <strong className="text-gray-900">Date:</strong>{" "}
                    {editingGroup ? (
                      <input
                        type="date"
                        name="date"
                        value={editForm.date}
                        onChange={handleEditChange}
                        className="border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500"
                        max={dayjs().format("YYYY-MM-DD")}
                      />
                    ) : (
                      dayjs(selectedGroup.date).format("YYYY-MM-DD HH:mm")
                    )}
                  </p>
                  <p>
                    <strong className="text-gray-900">Type:</strong>{" "}
                    {editingGroup
                      ? getDisplayType(editingGroup.type)
                      : getDisplayType(selectedGroup.type)}
                  </p>
                  <p>
                    <strong className="text-gray-900">Party Name:</strong>{" "}
                    {editingGroup ? (
                      <input
                        type="text"
                        name="partyName"
                        value={editForm.partyName}
                        onChange={handleEditChange}
                        className="border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500"
                      />
                    ) : (
                      selectedGroup.partyName || "N/A"
                    )}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50 text-gray-700">
                        <th className="p-3 text-left">Product</th>
                        <th className="p-3 text-left">Barcode</th>
                        <th className="p-3 text-center">Quantity</th>
                        {editingGroup && (
                          <th className="p-3 text-center">Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {(editingGroup
                        ? editableItems
                        : selectedGroup?.items || []
                      ).map((item, index) => (
                        <tr
                          key={index}
                          className="border-b hover:bg-gray-50 transition"
                        >
                          <td className="p-3 text-gray-800">{item.productName}</td>
                          <td className="p-3 text-gray-800">{item.barcode}</td>
                          <td className="p-3 text-center text-gray-800">
                            {editingGroup ? (
                              <input
                                type="number"
                                min="0"
                                value={item.quantity}
                                onChange={(e) =>
                                  updateEditableItem(index, e.target.value)
                                }
                                className="w-20 border border-gray-300 rounded px-2 py-1 text-center focus:ring-2 focus:ring-blue-500"
                              />
                            ) : (
                              item.quantity
                            )}
                          </td>
                          {editingGroup && (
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
                      ))}
                    </tbody>
                  </table>
                </div>
                {editingGroup && (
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
      </main>
    </div>
  );
};

export default StockTransactionsReport;