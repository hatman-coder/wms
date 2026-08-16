import React, { useState, useEffect, useMemo, useCallback } from "react";
import axios from "axios";
import dayjs from "dayjs";
import AdminSidebar from "../../Component/AdminSidebar";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf/dist/jspdf.umd.min.js";
import "jspdf-autotable";
import autoTable from "jspdf-autotable";

const GroupStockMovementReport = () => {
  const [exportDropdown, setExportDropdown] = useState(false);
  const [dateRange, setDateRange] = useState({
    start: dayjs().startOf("month").format("YYYY-MM-DD"),
    end: dayjs().endOf("month").format("YYYY-MM-DD"),
  });
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ type: "", details: [] });

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      if (!dateRange.start || !dateRange.end) {
        throw new Error("Please select both start and end dates");
      }

      const params = {
        areaType: "Zone",
        areaValue: "WH",
        startDate: dayjs(dateRange.start).format("YYYY-MM-DD HH:mm:ss"),
        endDate: dayjs(dateRange.end).format("YYYY-MM-DD HH:mm:ss"),
      };

      const response = await axios.get(
        "/api/area-stock-movement",
        { params }
      );

      if (response.data?.success) {
        const filteredData = response.data.data.filter((item) => {
          return (
            (item.openingStock && item.openingStock !== 0) ||
            (item.primary && item.primary !== 0) ||
            (item.secondary && item.secondary !== 0) ||
            (item.officeReturn && item.officeReturn !== 0) ||
            (item.marketReturn && item.marketReturn !== 0) ||
            (item.return && item.return !== 0)
          );
        });

        const uniqueCategories = [...new Set(
          filteredData.map(item => item.category || "Uncategorized")
        )].sort();
        setCategories([{ value: "all", label: "All Categories" }, ...uniqueCategories.map(c => ({ value: c, label: c }))]);

        const uniqueBrands = [...new Set(
          filteredData.map(item => item.brand || "Unbranded")
        )].sort();
        setBrands([{ value: "all", label: "All Brands" }, ...uniqueBrands.map(b => ({ value: b, label: b }))]);

        const sortedData = [...filteredData].sort((a, b) =>
          a.productName.localeCompare(b.productName)
        );
        setReportData(sortedData);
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
      setReportData([]);
      setCategories([]);
      setBrands([]);
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const filteredCategories = useMemo(() => {
    if (selectedBrand === "all") {
      return categories;
    }
    const relevantCats = [...new Set(
      reportData
        .filter(item => item.brand === selectedBrand)
        .map(item => item.category || "Uncategorized")
    )].sort();
    return [{ value: "all", label: "All Categories" }, ...relevantCats.map(c => ({ value: c, label: c }))];
  }, [selectedBrand, categories, reportData]);

  const filteredBrands = useMemo(() => {
    if (selectedCategory === "all") {
      return brands;
    }
    const relevantBrands = [...new Set(
      reportData
        .filter(item => item.category === selectedCategory)
        .map(item => item.brand || "Unbranded")
    )].sort();
    return [{ value: "all", label: "All Brands" }, ...relevantBrands.map(b => ({ value: b, label: b }))];
  }, [selectedCategory, brands, reportData]);

  useEffect(() => {
    const catValues = filteredCategories.map(o => o.value);
    if (selectedCategory !== "all" && !catValues.includes(selectedCategory)) {
      setSelectedCategory("all");
    }
  }, [filteredCategories, selectedCategory]);

  useEffect(() => {
    const brandValues = filteredBrands.map(o => o.value);
    if (selectedBrand !== "all" && !brandValues.includes(selectedBrand)) {
      setSelectedBrand("all");
    }
  }, [filteredBrands, selectedBrand]);

  const handleFilterClick = () => {
    fetchReportData();
  };

  const openModal = (type, details) => {
    setModalData({ type, details });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalData({ type: "", details: [] });
  };

  const exportToExcel = () => {
    const filteredData = reportData.filter(item =>
      (selectedCategory === "all" || item.category === selectedCategory) &&
      (selectedBrand === "all" || item.brand === selectedBrand)
    );

    const sortedData = [...filteredData].sort((a, b) =>
      a.productName.localeCompare(b.productName)
    );

    const excelData = [
      [
        `All Warehouses Combined Stock Movement`,
        "",
        "",
        "",
        "",
        "",
        "",
        `Period: ${
          dayjs(dateRange.start).format("DD-MM-YY") +
          " to " +
          dayjs(dateRange.end).format("DD-MM-YY")
        }`,
      ],
      ["", "", "", "", "", "", "", "", ""],
      [
        "Sl",
        "Products Name",
        "Category",
        "Opening Stock",
        "Stock In",
        "Stock Out",
        "Return In",
        "Transfers",
        "",
        "Closing Stock",
      ],
      ["", "", "", "", "", "", "", "In", "Out", ""],
      ...sortedData.map((item, index) => [
        index + 1,
        item.productName,
        item.category,
        item.openingStock,
        item.primary,
        item.secondary,
        item.return,
        item.marketReturn,
        item.officeReturn,
        item.openingStock +
          item.primary +
          item.return +
          item.marketReturn -
          item.secondary -
          item.officeReturn,
      ]),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(excelData);

    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
      { s: { r: 0, c: 7 }, e: { r: 0, c: 9 } },
      { s: { r: 2, c: 7 }, e: { r: 2, c: 8 } },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Stock Movement");
    XLSX.writeFile(
      wb,
      `All_Warehouses_Stock_Movement_${dateRange.start}.xlsx`
    );
  };

  const exportToPDF = () => {
    const filteredData = reportData.filter(item =>
      (selectedCategory === "all" || item.category === selectedCategory) &&
      (selectedBrand === "all" || item.brand === selectedBrand)
    );

    const sortedData = [...filteredData].sort((a, b) =>
      a.productName.localeCompare(b.productName)
    );

    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
      });

      doc.setFontSize(12);
      doc.text(`All Warehouses Combined Stock Movement`, 14, 15);
      
      const pageWidth = doc.internal.pageSize.getWidth();
      doc.text(
        `Period: ${
          dayjs(dateRange.start).format("DD-MM-YY") +
          " to " +
          dayjs(dateRange.end).format("DD-MM-YY")
        }`,
        pageWidth - 75,
        15
      );

      const headers = [
        [
          "Sl",
          "Products Name",
          "Category",
          "Opening Stock",
          "Stock In",
          "Stock Out",
          "Return In",
          {
            content: "Transfers",
            colSpan: 2,
          },
          "Closing Stock",
        ],
        ["", "", "", "", "", "", "", "In", "Out", ""],
      ];

      const data = sortedData.map((item, index) => [
        index + 1,
        item.productName || "",
        item.category || "",
        item.openingStock || 0,
        item.primary || 0,
        item.secondary || 0,
        item.return || 0,
        item.marketReturn || 0,
        item.officeReturn || 0,
        (item.openingStock +
          item.primary +
          item.return +
          item.marketReturn -
          item.secondary -
          item.officeReturn) || 0,
      ]);

      data.push([
        "",
        "TOTAL",
        "",
        totals.openingQty || 0,
        totals.primaryQty || 0,
        totals.secondaryQty || 0,
        totals.returnQty || 0,
        totals.stockTransferInQty || 0,
        totals.stockTransferOutQty || 0,
        (totals.openingQty +
          totals.primaryQty +
          totals.returnQty +
          totals.stockTransferInQty -
          totals.secondaryQty -
          totals.stockTransferOutQty) || 0,
      ]);

      autoTable(doc, {
        head: headers,
        body: data,
        startY: 30,
        margin: { horizontal: 10 },
        styles: {
          fontSize: 8,
          cellPadding: 2,
          overflow: "linebreak",
          halign: "center",
        },
        columnStyles: {
          0: { cellWidth: 8, halign: "center" },
          1: { cellWidth: 25, halign: "left" },
          2: { cellWidth: 20, halign: "left" },
        },
        headStyles: {
          fillColor: [41, 128, 185],
          textColor: 255,
          fontStyle: "bold",
        },
        didParseCell: function (data) {
          if (
            data.section === "head" &&
            data.row.index === 0 &&
            data.column.dataKey === 7
          ) {
            data.cell.colSpan = 2;
          }
        },
      });

      const fileName = `All_Warehouses_Stock_Report_${
        dayjs(dateRange.start).format("YYYY-MM-DD") +
          " to " +
          dayjs(dateRange.end).format("YYYY-MM-DD") || dayjs().format("MMMM")
      }_${dayjs().format("YYYYMMDD")}.pdf`;
      doc.save(fileName);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Failed to generate PDF. Please try again.");
    }
  };

  // Filter data by category and brand
  const filteredData = reportData.filter(item =>
    (selectedCategory === "all" || item.category === selectedCategory) &&
    (selectedBrand === "all" || item.brand === selectedBrand)
  );

  // Calculate totals for filtered data
  const totals = filteredData.reduce(
    (acc, item) => {
      acc.openingQty += item.openingStock || 0;
      acc.primaryQty += item.primary || 0;
      acc.secondaryQty += item.secondary || 0;
      acc.returnQty += item.return || 0;
      acc.stockTransferInQty += item.marketReturn || 0;
      acc.stockTransferOutQty += item.officeReturn || 0;
      return acc;
    },
    {
      openingQty: 0,
      primaryQty: 0,
      secondaryQty: 0,
      returnQty: 0,
      stockTransferInQty: 0,
      stockTransferOutQty: 0,
    }
  );

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />

      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto w-full max-w-[1600px]">
        <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
              <span className="text-xl font-semibold">FS</span>
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Full Stock Movement Report
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Combined warehouse stock movement summary with category and brand filters.
              </p>
            </div>
          </div>
          <div className="relative">
            <button
              onClick={() => setExportDropdown(!exportDropdown)}
              className="inline-flex h-[42px] items-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              disabled={reportData.length === 0}
            >
              Export
              <svg
                className="w-4 h-4 ml-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {exportDropdown && (
              <div className="absolute right-0 z-10 mt-2 w-48 rounded-xl border border-slate-200 bg-white shadow-lg">
                <div className="py-1">
                  <button
                    onClick={() => {
                      exportToExcel();
                      setExportDropdown(false);
                    }}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100"
                  >
                    Export to Excel
                  </button>
                  <button
                    onClick={() => {
                      exportToPDF();
                      setExportDropdown(false);
                    }}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100"
                  >
                    Export to PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Filters */}
        <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm md:p-6">
          <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-3">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Category
              </label>
          <SearchableSelect
            options={filteredCategories}
            selectedValue={selectedCategory}
            onChange={setSelectedCategory}
            placeholder="Select Category"
            disabled={filteredCategories.length === 0}
          />
            </div>

            <div className="lg:col-span-3">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Brand
              </label>
          <SearchableSelect
            options={filteredBrands}
            selectedValue={selectedBrand}
            onChange={setSelectedBrand}
            placeholder="Select Brand"
            disabled={filteredBrands.length === 0}
          />
            </div>

            <div className="lg:col-span-4">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Date Range
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) =>
                  setDateRange({ ...dateRange, start: e.target.value })
                }
                  className="h-[42px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              />
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) =>
                  setDateRange({ ...dateRange, end: e.target.value })
                }
                  className="h-[42px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            </div>
            <div className="lg:col-span-2">
            <button
              onClick={handleFilterClick}
                className="h-[42px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Apply Filter
            </button>
            </div>
          </div>
        </section>

        {/* Error Message */}
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
            <p className="text-sm text-rose-700">{error}</p>
          </div>
        )}

        {/* Summary Cards */}
        {!loading && filteredData.length > 0 && (
          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-7">
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Opening Stock</p>
              <p className="text-2xl font-semibold text-purple-700">
                {totals.openingQty}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Stock In</p>
              <p
                className="text-2xl font-semibold text-green-700 cursor-pointer"
                onClick={() => openModal("Stock In", filteredData.flatMap(item => item.primaryStocks || []))}
              >
                {totals.primaryQty}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Stock Out</p>
              <p
                className="text-2xl font-semibold text-blue-700 cursor-pointer"
                onClick={() => openModal("Sales", filteredData.flatMap(item => item.secondarySales || []))}
              >
                {totals.secondaryQty}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Return In</p>
              <p
                className="text-2xl font-semibold text-orange-700 cursor-pointer"
                onClick={() => openModal("Return", filteredData.flatMap(item => item.returnReturns || []))}
              >
                {totals.returnQty}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Transfer In</p>
              <p
                className="text-2xl font-semibold text-yellow-700 cursor-pointer"
                onClick={() => openModal("Transfer In", filteredData.flatMap(item => item.marketReturnTransfers || []))}
              >
                {totals.stockTransferInQty}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Transfer Out</p>
              <p
                className="text-2xl font-semibold text-red-700 cursor-pointer"
                onClick={() => openModal("Transfer Out", filteredData.flatMap(item => item.officeReturnTransfers || []))}
              >
                {totals.stockTransferOutQty}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <p className="text-sm text-gray-600">Closing Stock</p>
              <p className="text-2xl font-semibold text-indigo-700">
                {totals.openingQty +
                  totals.primaryQty +
                  totals.returnQty +
                  totals.stockTransferInQty -
                  totals.secondaryQty -
                  totals.stockTransferOutQty}
              </p>
            </div>
          </div>
        )}

        {/* Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <h3 className="text-xl font-bold mb-4">{modalData.type} Details</h3>
              {modalData.details.length > 0 ? (
                (() => {
                  // Group details by productName for Stock In, otherwise by party/source/destination
                  const groupedDetails = modalData.details.reduce((acc, detail) => {
                    const key = modalData.type === "Stock In"
                      ? detail.productName 
                      : modalData.type === "Sales" || modalData.type === "Return"
                        ? detail.partyName
                        : modalData.type === "Transfer In"
                          ? detail.source
                          : detail.destination;
                    if (!acc[key]) {
                      acc[key] = {
                        name: key,
                        quantity: 0,
                        details: []
                      };
                    }
                    acc[key].quantity += detail.quantity;
                    acc[key].details.push(detail);
                    return acc;
                  }, {});

                  const sortedGroups = Object.values(groupedDetails).sort((a, b) => 
                    a.name.localeCompare(b.name)
                  );

                  return (
                    <div>
                      <table className="min-w-full border mb-4">
                        <thead>
                          <tr className="bg-gray-100">
                            <th className="border p-2 text-left">
                              {modalData.type === "Stock In" ? "Product Name" :
                               modalData.type === "Sales" || modalData.type === "Return" ? "Party Name" : 
                               modalData.type === "Transfer In" ? "Source Outlet" : 
                               "Destination Outlet"}
                            </th>
                            <th className="border p-2 text-right">Quantity</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedGroups.map((group) => (
                            <tr 
                              key={group.name} 
                              className="hover:bg-gray-50 cursor-pointer"
                              onClick={() => openModal(
                                `${modalData.type} - ${group.name}`,
                                group.details
                              )}
                            >
                              <td className="border p-2">{group.name}</td>
                              <td className="border p-2 text-right">{group.quantity} pcs</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      {modalData.type.includes(" - ") && (
                        <div className="mt-4">
                          <h4 className="font-bold mb-2">Transaction Details:</h4>
                          <table className="min-w-full border">
                            <thead>
                              <tr className="bg-gray-100">
                                <th className="border p-2 text-left">Date</th>
                                {(modalData.type.includes("Sales") || modalData.type.includes("Return") || modalData.type.includes("Stock In")) && (
                                  <th className="border p-2 text-left">Invoice</th>
                                )}
                                <th className="border p-2 text-left">Warehouse</th>
                                <th className="border p-2 text-right">Quantity</th>
                              </tr>
                            </thead>
                            <tbody>
                              {modalData.details.map((detail, index) => (
                                <tr key={index} className="hover:bg-gray-50">
                                  <td className="border p-2">
                                    {dayjs(detail.date).format("DD-MM-YYYY")}
                                  </td>
                                  {(modalData.type.includes("Sales") || modalData.type.includes("Return") || modalData.type.includes("Stock In")) && (
                                    <td className="border p-2">{detail.invoice}</td>
                                  )}
                                  <td className="border p-2">{detail.outlet}</td>
                                  <td className="border p-2 text-right">{detail.quantity} pcs</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <p>No details available.</p>
              )}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={closeModal}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        )}

        {/* Report Table */}
        {!loading && filteredData.length > 0 && (
          <div
            className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm"
            style={{ maxHeight: "95vh" }}
          >
            <table className="min-w-full border">
              <thead className="sticky top-[-1px] bg-white z-10">
                <tr>
                  <th colSpan="10" className="bg-gray-200 px-4 py-2 text-left">
                    All Warehouses Combined Stock Movement
                  </th>
                </tr>
                <tr>
                  <th colSpan="10" className="bg-gray-200 px-4 py-3 text-left">
                    Period: {dayjs(dateRange.start).format("DD-MM-YY")} to{" "}
                    {dayjs(dateRange.end).format("DD-MM-YY")}
                    {selectedCategory !== "all" && ` | Category: ${selectedCategory}`}
                    {selectedBrand !== "all" && ` | Brand: ${selectedBrand}`}
                  </th>
                </tr>
                <tr className="bg-gray-100">
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Sl
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Products Name
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Category
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Opening Stock
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Stock In
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Stock Out
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Return In
                  </th>
                  <th
                    colSpan="2"
                    className="p-2 text-center sticky top-22 bg-gray-100"
                  >
                    Transfers
                  </th>
                  <th rowSpan="2" className="p-2 sticky top-22 bg-gray-100">
                    Closing Stock
                  </th>
                </tr>
                <tr className="bg-gray-100 sticky top-32">
                  <th className="border p-2">In</th>
                  <th className="border p-2">Out</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item, index) => (
                  <tr key={item.barcode} className="hover:bg-gray-50">
                    <td className="border p-2">{index + 1}</td>
                    <td className="border p-2">{item.productName}</td>
                    <td className="border p-2">{item.category}</td>
                    <td className="border p-2 text-right">
                      {item.openingStock} pcs
                    </td>
                    <td 
                      className="border p-2 text-right bg-green-50 cursor-pointer"
                      onClick={() => openModal("Stock In", item.primaryStocks || [])}
                    >
                      {item.primary} pcs
                    </td>
                    <td 
                      className="border p-2 text-right bg-blue-50 cursor-pointer"
                      onClick={() => openModal("Sales", item.secondarySales || [])}
                    >
                      {item.secondary} pcs
                    </td>
                    <td 
                      className="border p-2 text-right bg-orange-50 cursor-pointer"
                      onClick={() => openModal("Return", item.returnReturns || [])}
                    >
                      {item.return} pcs
                    </td>
                    <td
                      className="border p-2 text-right bg-yellow-50 cursor-pointer"
                      onClick={() => openModal("Transfer In", item.marketReturnTransfers || [])}
                    >
                      {item.marketReturn} pcs
                    </td>
                    <td
                      className="border p-2 text-right bg-red-50 cursor-pointer"
                      onClick={() => openModal("Transfer Out", item.officeReturnTransfers || [])}
                    >
                      {item.officeReturn} pcs
                    </td>
                    <td className="border p-2 text-right">
                      {item.openingStock +
                        item.primary +
                        item.return +
                        item.marketReturn -
                        item.secondary -
                        item.officeReturn} pcs
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-[-1px] bg-gray-100">
                <tr className="font-bold">
                  <td className="p-2" colSpan="3">
                    Total
                  </td>
                  <td className="p-2 text-right">{totals.openingQty}</td>
                  <td 
                    className="p-2 text-right bg-green-50 cursor-pointer"
                    onClick={() => openModal("Stock In", filteredData.flatMap(item => item.primaryStocks || []))}
                  >
                    {totals.primaryQty}
                  </td>
                  <td 
                    className="p-2 text-right bg-blue-50 cursor-pointer"
                    onClick={() => openModal("Sales", filteredData.flatMap(item => item.secondarySales || []))}
                  >
                    {totals.secondaryQty}
                  </td>
                  <td 
                    className="p-2 text-right bg-orange-50 cursor-pointer"
                    onClick={() => openModal("Return", filteredData.flatMap(item => item.returnReturns || []))}
                  >
                    {totals.returnQty}
                  </td>
                  <td
                    className="p-2 text-right bg-yellow-50 cursor-pointer"
                    onClick={() => openModal("Transfer In", filteredData.flatMap(item => item.marketReturnTransfers || []))}
                  >
                    {totals.stockTransferInQty}
                  </td>
                  <td
                    className="p-2 text-right bg-red-50 cursor-pointer"
                    onClick={() => openModal("Transfer Out", filteredData.flatMap(item => item.officeReturnTransfers || []))}
                  >
                    {totals.stockTransferOutQty}
                  </td>
                  <td className="p-2 text-right">
                    {totals.openingQty +
                      totals.primaryQty +
                      totals.returnQty +
                      totals.stockTransferInQty -
                      totals.secondaryQty -
                      totals.stockTransferOutQty}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {!loading && filteredData.length === 0 && reportData.length > 0 && (
          <div className="text-center py-8 text-gray-500">
            No data available for selected filters
          </div>
        )}

        {!loading && reportData.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No data available for selected period
          </div>
        )}
      </div>
      </main>
    </div>
  );
};

const SearchableSelect = ({ options, selectedValue, onChange, placeholder, disabled }) => {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const filteredOptions = options.filter(opt =>
    opt.label.toLowerCase().includes(search.toLowerCase())
  );

  const currentLabel = options.find(opt => opt.value === selectedValue)?.label || placeholder;

  if (disabled) {
    return (
      <button 
        disabled 
        className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-100 px-4 text-left text-sm text-slate-500"
      >
        {placeholder}
      </button>
    );
  }

  return (
    <div className="relative w-full">
      <button
        onClick={() => setOpen(!open)}
        className="flex h-[42px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-left text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
      >
        <span className="truncate">{currentLabel}</span>
        <svg
          className="w-4 h-4 ml-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d={open ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"}
          />
        </svg>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full border-b border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <ul>
            {filteredOptions.length > 0 ? (
              filteredOptions.map(opt => (
                <li
                  key={opt.value}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setSearch("");
                  }}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer transition-colors duration-150 truncate"
                >
                  {opt.label}
                </li>
              ))
            ) : (
              <li className="px-4 py-2 text-gray-500">No options found</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

export default GroupStockMovementReport;