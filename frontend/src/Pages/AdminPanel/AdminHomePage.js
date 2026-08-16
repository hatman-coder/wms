import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  PackageSearch,
  Boxes,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Undo2,
  Search,
  Calendar,
  Warehouse,
  X,
} from "lucide-react";
import axios from "axios";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf/dist/jspdf.umd.min.js";
import "jspdf-autotable";
import autoTable from "jspdf-autotable";
import dayjs from "dayjs";
import AdminSidebar from "../../Component/AdminSidebar";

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
        className="w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-left text-sm text-slate-500"
      >
        {placeholder}
      </button>
    );
  }

  return (
    <div className="relative w-full">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-left text-sm text-slate-900 shadow-sm transition duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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

export default function AdminHomePage() {
  // Filters
  const [selectedOutlet, setSelectedOutlet] = useState("all");
  const [selectedOutletName, setSelectedOutletName] = useState("All Warehouse");
  const [outlets, setOutlets] = useState([]);
  const [dateRange, setDateRange] = useState(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 29); // last 30 days
    return { from: toYMD(start), to: toYMD(end) };
  });
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [exportDropdown, setExportDropdown] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [brandSearch, setBrandSearch] = useState("");

  // Data state
  const [skuRows, setSkuRows] = useState([]);
  const [source, setSource] = useState("none");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ type: "", details: [] });

  // Fetch outlets
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const response = await axios.get(
          "/getAllUser",
          { params: { role: "WH", outlet: "" } }
        );
        setOutlets(response.data.filter(u => u.outlet));
      } catch (error) {
        console.error("Fetch outlets error:", error);
        setError("Failed to load outlets");
      }
    };
    fetchOutlets();
  }, []);

  // Define filteredCategories and filteredBrands
  const filteredCategories = useMemo(() => {
    if (selectedBrand === "all") {
      return categories;
    }
    const relevantCats = [...new Set(
      skuRows
        .filter(item => item.brand === selectedBrand)
        .map(item => item.category || "Uncategorized")
    )].sort();
    return [{ value: "all", label: "All Categories" }, ...relevantCats.map(c => ({ value: c, label: c }))];
  }, [selectedBrand, categories, skuRows]);

  const filteredBrands = useMemo(() => {
    if (selectedCategory === "all") {
      return brands;
    }
    const relevantBrands = [...new Set(
      skuRows
        .filter(item => item.category === selectedCategory)
        .map(item => item.brand || "Unbranded")
    )].sort();
    return [{ value: "all", label: "All Brands" }, ...relevantBrands.map(b => ({ value: b, label: b }))];
  }, [selectedCategory, brands, skuRows]);

  // Reset selectedCategory if it becomes invalid
  useEffect(() => {
    const catValues = filteredCategories.map(o => o.value);
    if (selectedCategory !== "all" && !catValues.includes(selectedCategory)) {
      setSelectedCategory("all");
    }
  }, [filteredCategories, selectedCategory]);

  // Reset selectedBrand if it becomes invalid
  useEffect(() => {
    const brandValues = filteredBrands.map(o => o.value);
    if (selectedBrand !== "all" && !brandValues.includes(selectedBrand)) {
      setSelectedBrand("all");
    }
  }, [filteredBrands, selectedBrand]);

  const periodDays = useMemo(() => daysBetween(dateRange.from, dateRange.to), [dateRange]);

  const normalizeAreaRows = useCallback((rows) => {
    return rows.map((r) => ({
      barcode: r.barcode,
      productName: r.productName || "Unknown",
      category: r.category || "Uncategorized",
      brand: r.brand || "Unbranded",
      openingStock: num(r.openingStock),
      primary: num(r.primary),
      secondary: num(r.secondary),
      returnQty: num(r.return),
      marketReturn: num(r.marketReturn),
      officeReturn: num(r.officeReturn),
      closingStock: num(r.closingStock),
      primaryStocks: r.primaryStocks || [],
      secondarySales: r.secondarySales || [],
      returnReturns: r.returnReturns || [],
      marketReturnTransfers: r.marketReturnTransfers || [],
      officeReturnTransfers: r.officeReturnTransfers || [],
    }));
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let url;
      let params = {
        startDate: dayjs(dateRange.from).format("YYYY-MM-DD HH:mm:ss"),
        endDate: dayjs(dateRange.to).format("YYYY-MM-DD HH:mm:ss"),
      };

      if (selectedOutlet === "all") {
        url = "/api/area-stock-movement";
        params.areaType = "Zone";
        params.areaValue = "WH";
      } else {
        url = "/api/stock-movement";
        params.outlet = selectedOutletName;
      }

      const res = await axios.get(url, { params });
      const json = res.data;
      if (json?.success) {
        const rows = normalizeAreaRows(json.data || []);
        setSkuRows(rows);
        setSource(selectedOutlet === "all" ? "total" : "outlet");

        const uniqueCategories = [...new Set(rows.map(item => item.category || "Uncategorized"))].sort();
        setCategories([{ value: "all", label: "All Categories" }, ...uniqueCategories.map(c => ({ value: c, label: c }))]);

        const uniqueBrands = [...new Set(rows.map(item => item.brand || "Unbranded"))].sort();
        setBrands([{ value: "all", label: "All Brands" }, ...uniqueBrands.map(b => ({ value: b, label: b }))]);
      } else {
        throw new Error(json?.message || "Invalid response format");
      }
    } catch (e) {
      setError(e.message || "Failed to load data");
      setSkuRows([]);
      setSource("none");
      setCategories([]);
      setBrands([]);
    } finally {
      setLoading(false);
    }
  }, [selectedOutlet, dateRange, normalizeAreaRows]);

  // Fetch when filters change
  useEffect(() => {
    if (dateRange.from && dateRange.to) {
      fetchData();
    }
  }, [fetchData]);

  const filteredSkuRows = useMemo(() => skuRows.filter(r => 
    (selectedCategory === "all" || r.category === selectedCategory) &&
    (selectedBrand === "all" || r.brand === selectedBrand)
  ), [skuRows, selectedCategory, selectedBrand]);

  const categoryRows = useMemo(() => groupByKey(
    filteredSkuRows.filter(r => r.category.toLowerCase().includes(categorySearch.toLowerCase())), 
    "category", 
    periodDays
  ), [filteredSkuRows, periodDays, categorySearch]);

  const brandRows = useMemo(() => groupByKey(
    filteredSkuRows.filter(r => r.brand.toLowerCase().includes(brandSearch.toLowerCase())), 
    "brand", 
    periodDays
  ), [filteredSkuRows, periodDays, brandSearch]);

  const totals = useMemo(() => sumRows(categoryRows), [categoryRows]);

  // Movement & insights
  const topOutwards = useMemo(() => [...filteredSkuRows].sort((a, b) => b.secondary - a.secondary), [filteredSkuRows]);
  const notMoving = useMemo(() => filteredSkuRows.filter((r) => r.primary === 0 && r.secondary === 0).sort((a, b) => a.productName.localeCompare(b.productName)), [filteredSkuRows]);
  const minStock = useMemo(() => [...filteredSkuRows].sort((a, b) => a.closingStock - b.closingStock), [filteredSkuRows]);
  const overStockTop100 = useMemo(() => [...filteredSkuRows].sort((a, b) => b.closingStock - a.closingStock).slice(0, 100), [filteredSkuRows]);
  const outwardsVsStock = useMemo(() => filteredSkuRows.map((r) => outwardsStockRow(r, periodDays)).sort((a, b) => b.coverDays - a.coverDays), [filteredSkuRows, periodDays]);

  const kpis = useMemo(
    () => [
      { key: "opening", label: "Opening Stock", value: totals.opening, icon: Boxes, tone: "from-blue-500/10 to-blue-500/5", text: "text-blue-600" },
      { key: "in", label: "Stock In", value: totals.inwards, icon: TrendingUp, tone: "from-emerald-500/10 to-emerald-500/5", text: "text-emerald-600", clickable: true },
      { key: "out", label: "Stock Out", value: totals.outwards, icon: TrendingDown, tone: "from-rose-500/10 to-rose-500/5", text: "text-rose-600", clickable: true },
      { key: "return", label: "Return In", value: totals.returnQty, icon: Undo2, tone: "from-amber-900/10 to-amber-900/5", text: "text-amber-900", clickable: true },
      { key: "transferIn", label: "Transfer In", value: totals.transferIn, icon: RefreshCw, tone: "from-cyan-500/10 to-cyan-500/5", text: "text-cyan-600", clickable: true },
      { key: "transferOut", label: "Transfer Out", value: totals.transferOut, icon: RefreshCw, tone: "from-red-500/10 to-red-500/5", text: "text-red-600", clickable: true },
      { key: "closing", label: "Closing Stock", value: totals.closing, icon: PackageSearch, tone: "from-violet-500/10 to-violet-500/5", text: "text-violet-700" },
    ],
    [totals]
  );

  const openModal = (type, details) => {
    setModalData({ type, details });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalData({ type: "", details: [] });
  };

  const exportModalToExcel = () => {
    const isDetailsView = modalData.type.includes(" - ");
    const exportType = isDetailsView ? modalData.type.split(" - ")[0] : modalData.type;
    const hasInvoice = ["Stock In", "Sales", "Return"].includes(exportType);
    const isAllOutlets = selectedOutlet === "all";
    let excelData = [];

    if (isDetailsView) {
      const sortedDetails = [...modalData.details].sort((a, b) => new Date(a.date) - new Date(b.date));
      const headers = ["Date", ...(hasInvoice ? ["Invoice"] : []), ...(isAllOutlets ? ["Warehouse"] : []), "Quantity"];
      const dataRows = sortedDetails.map(detail => [
        dayjs(detail.date).format("DD-MM-YYYY"),
        ...(hasInvoice ? [detail.invoice || "N/A"] : []),
        ...(isAllOutlets ? [detail.outlet || "N/A"] : []),
        `${detail.quantity} pcs`
      ]);

      excelData = [
        [modalData.type],
        [],
        headers,
        ...dataRows
      ];
    } else {
      const groupedDetails = modalData.details.reduce((acc, detail) => {
        const key = getDetailKey(exportType, detail);
        if (!acc[key]) {
          acc[key] = { name: key, quantity: 0, details: [] };
        }
        acc[key].quantity += detail.quantity;
        acc[key].details.push(detail);
        return acc;
      }, {});

      const sortedGroups = Object.values(groupedDetails).sort((a, b) => a.name.localeCompare(b.name));
      const groupKey = getGroupKey(exportType);
      const headers = [groupKey, "Quantity"];
      const dataRows = sortedGroups.map(group => [
        group.name,
        `${group.quantity} pcs`
      ]);

      excelData = [
        [modalData.type],
        [],
        headers,
        ...dataRows
      ];
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(excelData);
    XLSX.utils.book_append_sheet(wb, ws, "Details");
    XLSX.writeFile(wb, `${modalData.type.replace(/ /g, "_")}_${dayjs().format("YYYYMMDD")}.xlsx`);
  };

  const getGroupKey = (type) => {
    if (type === "Stock In") return "Product Name";
    if (type === "Sales" || type === "Return") return "Party Name";
    if (type === "Transfer In") return "Source Outlet";
    if (type === "Transfer Out") return "Destination Outlet";
    return "Unknown";
  };

  const getDetailKey = (type, detail) => {
    if (type === "Stock In") return detail.productName;
    if (type === "Sales" || type === "Return") return detail.partyName;
    if (type === "Transfer In") return detail.source;
    if (type === "Transfer Out") return detail.destination;
    return "Unknown";
  };

  const exportToExcel = () => {
    const excelData = [
      [
        `${selectedOutletName} Dashboard Report`,
        "",
        "",
        "",
        "",
        "",
        "",
        `Period: ${
          dayjs(dateRange.from).format("DD-MM-YY") +
          " to " +
          dayjs(dateRange.to).format("DD-MM-YY")
        }`,
      ],
      ["", "", "", "", "", "", "", "", ""],
      [
        "Category",
        "Opening Stock",
        "Stock In",
        "Stock Out",
        "Return In",
        "Transfer In",
        "Transfer Out",
        "Closing Stock",
      ],
    ];

    excelData.push(...categoryRows.map(c => [
      c.key,
      c.opening,
      c.inwards,
      c.outwards,
      c.returnQty,
      c.transferIn,
      c.transferOut,
      c.closing,
    ]));

    excelData.push([
      "Total",
      totals.opening,
      totals.inwards,
      totals.outwards,
      totals.returnQty,
      totals.transferIn,
      totals.transferOut,
      totals.closing,
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(excelData);
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
      { s: { r: 0, c: 7 }, e: { r: 0, c: 8 } },
    ];
    XLSX.utils.book_append_sheet(wb, ws, "Dashboard");
    XLSX.writeFile(
      wb,
      `${selectedOutletName.replace(/ /g, "_")}_Dashboard_${dayjs(dateRange.from).format("YYYYMMDD")}.xlsx`
    );
  };

  const exportToPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
      });

      doc.setFontSize(12);
      doc.text(`${selectedOutletName} Dashboard Report`, 14, 15);
      const pageWidth = doc.internal.pageSize.getWidth();
      doc.text(
        `Period: ${
          dayjs(dateRange.from).format("DD-MM-YY") +
          " to " +
          dayjs(dateRange.to).format("DD-MM-YY")
        }`,
        pageWidth - 75,
        15
      );

      const headers = [[
        "Category",
        "Opening Stock",
        "Stock In",
        "Stock Out",
        "Return In",
        "Transfer In",
        "Transfer Out",
        "Closing Stock",
      ]];

      const data = categoryRows.map(c => [
        c.key,
        c.opening,
        c.inwards,
        c.outwards,
        c.returnQty,
        c.transferIn,
        c.transferOut,
        c.closing,
      ]);

      data.push([
        "Total",
        totals.opening,
        totals.inwards,
        totals.outwards,
        totals.returnQty,
        totals.transferIn,
        totals.transferOut,
        totals.closing,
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
          0: { cellWidth: 30, halign: "left" },
        },
        headStyles: {
          fillColor: [41, 128, 185],
          textColor: 255,
          fontStyle: "bold",
        },
      });

      const fileName = `${selectedOutletName.replace(/ /g, "_")}_Dashboard_${dayjs(dateRange.from).format("YYYYMMDD")}.pdf`;
      doc.save(fileName);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Failed to generate PDF. Please try again.");
    }
  };

  // UI
  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto w-full max-w-[1600px]">
          <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
                <PackageSearch className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                  Warehouse Dashboard
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">
                  Analyze stock movement, category and brand inventory, and SKU
                  level details from one unified dashboard.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-auto">
            <button
              onClick={() => setExportDropdown(!exportDropdown)}
              className="inline-flex w-full items-center justify-between gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              disabled={skuRows.length === 0}
            >
              Export
              <svg
                className="h-4 w-4"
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

        {/* Filters */}
        <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm md:p-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <div className="w-full">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Warehouse
            </label>
            <div className="relative">
              <Warehouse className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={selectedOutlet}
                onChange={(e) => {
                  const id = e.target.value;
                  const selected = outlets.find((u) => u._id === id);
                  setSelectedOutlet(id);
                  setSelectedOutletName(selected ? selected.outlet : "All Warehouse");
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-9 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="all">All Warehouse</option>
                {outlets.map((u, index) => (
                  <option key={index} value={u._id}>
                    {u.outlet}
                  </option>
                ))}
              </select>
              <svg
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
            </div>
          </div>

          <div className="w-full">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Category
            </label>
            <SearchableSelect
              options={filteredCategories}
              selectedValue={selectedCategory}
              onChange={setSelectedCategory}
              placeholder="Select Category"
              disabled={categories.length === 0}
            />
          </div>

          <div className="w-full">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Brand
            </label>
            <SearchableSelect
              options={filteredBrands}
              selectedValue={selectedBrand}
              onChange={setSelectedBrand}
              placeholder="Select Brand"
              disabled={brands.length === 0}
            />
          </div>

          <div className="w-full xl:col-span-2">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Date Range
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) =>
                  setDateRange({ ...dateRange, from: e.target.value })
                }
                className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              />
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) =>
                  setDateRange({ ...dateRange, to: e.target.value })
                }
                className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
          <div className="w-full xl:col-span-1">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-transparent">
              Apply
            </label>
            <button
              onClick={fetchData}
              className="h-[42px] w-full rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700"
            >
              Apply Filter
            </button>
          </div>
          </div>
        </section>

        {error && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
            <p className="text-sm font-medium text-red-700">{String(error)}</p>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-4 mb-6">
          {kpis.map(({ key, clickable, ...kpi }) => (
            <KpiCard 
              key={key} 
              {...kpi} 
              onClick={clickable ? () => {
                if (key === "in") openModal("Stock In", filteredSkuRows.flatMap(item => item.primaryStocks || []));
                if (key === "out") openModal("Sales", filteredSkuRows.flatMap(item => item.secondarySales || []));
                if (key === "return") openModal("Return", filteredSkuRows.flatMap(item => item.returnReturns || []));
                if (key === "transferIn") openModal("Transfer In", filteredSkuRows.flatMap(item => item.marketReturnTransfers || []));
                if (key === "transferOut") openModal("Transfer Out", filteredSkuRows.flatMap(item => item.officeReturnTransfers || []));
              } : undefined} 
            />
          ))}
        </div>

        {/* Inventory Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <Card 
            title="Inventory by Category" 
            subtitle="Opening / In / Out / Transfer In / Out / Return / Closing"
            searchValue={categorySearch}
            onSearchChange={setCategorySearch}
          >
            <div className="h-96 overflow-y-scroll relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <table className="min-w-full text-sm divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                      <th className="py-3 px-4 text-left font-medium text-gray-900">Category</th>
                      <th className="py-3 px-4 text-right font-medium text-gray-900">Opening</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Stock In</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Stock Out</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Return In</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Transfer In</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Transfer Out</th>
                      <th className="py-3 px-4 text-right font-medium text-gray-900">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {categoryRows.map((c) => (
                      <tr key={c.key} className="hover:bg-gray-50">
                        <td className="py-3 px-4 text-left">{c.key}</td>
                        <td className="py-3 px-4 text-right">{fmt(c.opening)}</td>
                        <td className="py-3 px-4 text-right">{fmt(c.inwards)}</td>
                        <td className="py-3 px-4 text-right">{fmt(c.outwards)}</td>
                        <td className="py-3 px-4 text-right">{fmt(c.returnQty)}</td>
                        <td className="py-3 px-4 text-right">{fmt(c.transferIn)}</td>
                        <td className="py-3 px-4 text-right">{fmt(c.transferOut)}</td>
                        <td className="py-3 px-4 text-right font-medium">{fmt(c.closing)}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold bg-gray-50">
                      <td className="py-3 px-4 text-left">Total</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.opening)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.inwards)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.outwards)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.returnQty)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.transferIn)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.transferOut)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.closing)}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </Card>

          <Card 
            title="Inventory by Brand" 
            subtitle="Opening / In / Out / Transfer In / Out / Return / Closing"
            searchValue={brandSearch}
            onSearchChange={setBrandSearch}
          >
            <div className="h-96 overflow-y-scroll relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <table className="min-w-full text-sm divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                      <th className="py-3 px-4 text-left font-medium text-gray-900">Brand</th>
                      <th className="py-3 px-4 text-right font-medium text-gray-900">Opening</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Stock In</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Stock Out</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Return In</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Transfer In</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Transfer Out</th>
                      <th className="py-3 px-4 text-right font-medium text-gray-900">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {brandRows.map((b) => (
                      <tr key={b.key} className="hover:bg-gray-50">
                        <td className="py-3 px-4 text-left">{b.key}</td>
                        <td className="py-3 px-4 text-right">{fmt(b.opening)}</td>
                        <td className="py-3 px-4 text-right">{fmt(b.inwards)}</td>
                        <td className="py-3 px-4 text-right">{fmt(b.outwards)}</td>
                        <td className="py-3 px-4 text-right">{fmt(b.returnQty)}</td>
                        <td className="py-3 px-4 text-right">{fmt(b.transferIn)}</td>
                        <td className="py-3 px-4 text-right">{fmt(b.transferOut)}</td>
                        <td className="py-3 px-4 text-right font-medium">{fmt(b.closing)}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold bg-gray-50">
                      <td className="py-3 px-4 text-left">Total</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.opening)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.inwards)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.outwards)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.returnQty)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.transferIn)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.transferOut)}</td>
                      <td className="py-3 px-4 text-right">{fmt(totals.closing)}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>

        {/* Movement blocks */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          <Card title="Top Movement SKUs" subtitle="By outwards (secondary) pcs">
            <div className="h-80 overflow-y-auto relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {topOutwards.map((m) => (
                    <li key={m.barcode} className="py-3 px-4 flex items-center justify-between hover:bg-gray-50">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{m.productName}</div>
                        {/* <div className="text-xs text-gray-500">{m.barcode}</div> */}
                      </div>
                      <div className="text-sm font-semibold text-gray-900">{fmt(m.secondary)} pcs</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card title="Not Moving SKUs" subtitle="No In/Out">
            <div className="h-80 overflow-y-auto relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {notMoving.map((sku) => (
                    <li key={sku.barcode} className="py-3 px-4 flex items-center justify-between hover:bg-gray-50">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{sku.productName}</div>
                        {/* <div className="text-xs text-gray-500">{sku.barcode}</div> */}
                      </div>
                      <span className="text-xs text-gray-500 ms-6">no activity</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card title="Minimum Stock SKUs" subtitle="Lowest on-hand">
            <div className="h-80 overflow-y-auto relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {minStock.map((s) => (
                    <li key={s.barcode} className="py-3 px-4 flex items-center justify-between hover:bg-gray-50">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{s.productName}</div>
                        {/* <div className="text-xs text-gray-500">{s.barcode}</div> */}
                      </div>
                      <div className="text-sm font-semibold text-gray-900">{fmt(s.closingStock)} pcs</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Overstock & Outwards vs Stock */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <Card title="Overstock (Top 100 SKUs)" subtitle="Sorted by closing stock">
            <div className="h-96 overflow-y-auto relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <table className="min-w-full text-sm divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                      {/* <th className="py-3 px-4 text-left font-medium text-gray-900">SKU</th> */}
                      <th className="py-3 px-4 text-left font-medium text-gray-900">Product</th>
                      <th className="py-3 px-4 text-right font-medium text-gray-900">On-hand (pcs)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {overStockTop100.map((o) => (
                      <tr key={o.barcode} className="hover:bg-gray-50">
                        {/* <td className="py-3 px-4 text-left">{o.barcode}</td> */}
                        <td className="py-3 px-4 text-left">{o.productName}</td>
                        <td className="py-3 px-4 text-right font-medium">{fmt(o.closingStock)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>

          <Card title="Outwards vs Stock" subtitle={`Outwards vs stock over ${periodDays} days`}>
            <div className="h-96 overflow-y-auto relative">
              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <table className="min-w-full text-sm divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                      {/* <th className="py-3 px-4 text-left font-medium text-gray-900">SKU</th> */}
                      <th className="py-3 px-4 text-left font-medium text-gray-900">Product</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">On-hand</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Outwards (period)</th>
                      <th className="py-3 px-4 text-center font-medium text-gray-900">Stock/Out</th>
                      <th className="py-3 px-4 text-right font-medium text-gray-900">Cover (days)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {outwardsVsStock.map((r) => (
                      <tr key={r.barcode} className="hover:bg-gray-50">
                        {/* <td className="py-3 px-4 text-left">{r.barcode}</td> */}
                        <td className="py-3 px-4 text-left">{r.productName}</td>
                        <td className="py-3 px-4 text-right">{fmt(r.onhand)}</td>
                        <td className="py-3 px-4 text-right">{fmt(r.outwards)}</td>
                        <td className="py-3 px-4 text-right">{r.ratio}</td>
                        <td className="py-3 px-4 text-right font-medium">{r.coverDays} d</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>

        {/* Modal */}
        {modalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col">
              <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-xl font-bold text-gray-900">{modalData.type} Details</h3>
                <div className="flex gap-2">
                  {modalData.details.length > 0 && (
                    <button
                      onClick={exportModalToExcel}
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition-colors duration-200 flex items-center gap-1"
                    >
                      Export to Excel
                    </button>
                  )}
                  <button
                    onClick={closeModal}
                    className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors duration-200"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div className="px-6 py-4 overflow-auto flex-1">
                {modalData.details.length > 0 ? (
                  (() => {
                    const groupedDetails = modalData.details.reduce((acc, detail) => {
                      const key = getDetailKey(modalData.type, detail);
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
                        <table className="min-w-full divide-y divide-gray-200 mb-6">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="py-3 px-4 text-left font-medium text-gray-900">{getGroupKey(modalData.type)}</th>
                              <th className="py-3 px-4 text-right font-medium text-gray-900">Quantity</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {sortedGroups.map((group) => (
                              <tr 
                                key={group.name} 
                                className="hover:bg-gray-50 cursor-pointer"
                                onClick={() => openModal(
                                  `${modalData.type} - ${group.name}`,
                                  group.details
                                )}
                              >
                                <td className="py-3 px-4 text-left">{group.name}</td>
                                <td className="py-3 px-4 text-right">{group.quantity} pcs</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {modalData.type.includes(" - ") && (
                          <div>
                            <h4 className="text-lg font-semibold mb-2 text-gray-900">Transaction Details:</h4>
                            <table className="min-w-full divide-y divide-gray-200">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="py-3 px-4 text-left font-medium text-gray-900">Date</th>
                                  {(modalData.type.includes("Sales") || modalData.type.includes("Return") || modalData.type.includes("Stock In")) && (
                                    <th className="py-3 px-4 text-left font-medium text-gray-900">Invoice</th>
                                  )}
                                  {selectedOutlet === "all" && (
                                    <th className="py-3 px-4 text-left font-medium text-gray-900">Warehouse</th>
                                  )}
                                  <th className="py-3 px-4 text-right font-medium text-gray-900">Quantity</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-200">
                                {modalData.details.map((detail, index) => (
                                  <tr key={index} className="hover:bg-gray-50">
                                    <td className="py-3 px-4 text-left">
                                      {dayjs(detail.date).format("DD-MM-YYYY")}
                                    </td>
                                    {(modalData.type.includes("Sales") || modalData.type.includes("Return") || modalData.type.includes("Stock In")) && (
                                      <td className="py-3 px-4 text-left">{detail.invoice}</td>
                                    )}
                                    {selectedOutlet === "all" && (
                                      <td className="py-3 px-4 text-left">{detail.outlet}</td>
                                    )}
                                    <td className="py-3 px-4 text-right">{detail.quantity} pcs</td>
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
                  <p className="text-gray-500">No details available.</p>
                )}
              </div>
            </div>
          </div>
        )}
        </div>
      </main>
    </div>
  );
}

// Helpers
function groupByKey(rows, key, periodDays) {
  const map = {};
  for (const r of rows) {
    const k = r[key] || "Unknown";
    if (!map[k]) map[k] = { 
      key: k, 
      opening: 0, 
      inwards: 0, 
      outwards: 0, 
      returnQty: 0, 
      transferIn: 0, 
      transferOut: 0, 
      closing: 0 
    };
    map[k].opening += r.openingStock;
    map[k].inwards += r.primary;
    map[k].outwards += r.secondary;
    map[k].returnQty += r.returnQty;
    map[k].transferIn += r.marketReturn;
    map[k].transferOut += r.officeReturn;
    map[k].closing += r.closingStock;
  }
  return Object.values(map).sort((a, b) => b.closing - a.closing);
}

function sumRows(rows) {
  return rows.reduce(
    (acc, r) => {
      acc.opening += r.opening;
      acc.inwards += r.inwards;
      acc.outwards += r.outwards;
      acc.returnQty += r.returnQty;
      acc.transferIn += r.transferIn;
      acc.transferOut += r.transferOut;
      acc.closing += r.closing;
      return acc;
    },
    { opening: 0, inwards: 0, outwards: 0, returnQty: 0, transferIn: 0, transferOut: 0, closing: 0 }
  );
}

function outwardsStockRow(r, days) {
  const onhand = num(r.closingStock);
  const outwards = num(r.secondary);
  const daily = outwards > 0 && days > 0 ? outwards / days : 0;
  const coverDays = daily > 0 ? Math.round(onhand / daily) : Infinity;
  return {
    barcode: r.barcode,
    productName: r.productName,
    onhand,
    outwards,
    ratio: outwards > 0 ? (onhand / outwards).toFixed(1) + "x" : "∞",
    coverDays: isFinite(coverDays) ? coverDays : 9999,
  };
}

function fmt(n) {
  return Number(n || 0).toLocaleString();
}

function num(v) {
  const n = Number(v || 0);
  return Number.isFinite(n) ? n : 0;
}

function toYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysBetween(fromYMD, toYMD) {
  const from = new Date(fromYMD + "T00:00:00");
  const to = new Date(toYMD + "T23:59:59");
  const ms = Math.max(1, to.getTime() - from.getTime());
  return Math.ceil(ms / (24 * 3600 * 1000));
}

// UI Primitives
function Card({ title, subtitle, className = "", children, searchValue, onSearchChange }) {
  return (
    <div className={`bg-white rounded-2xl shadow-md border border-gray-200 ${className}`}>
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {onSearchChange && (
            <div className="relative w-48">
              <input
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={`Search ${title.split(" by ")[1] || "items"}...`}
                className="w-full px-3 py-2 border rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            </div>
          )}
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}

function KpiCard({ label, value, icon: Icon, tone, text, onClick }) {
  return (
    <div 
      className={`rounded-2xl border border-gray-200 bg-gradient-to-br ${tone} p-4 shadow-md ${onClick ? "cursor-pointer hover:shadow-lg transition-shadow" : ""}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-600 text-center">{label}</p>
          <p className={`mt-1 text-2xl font-bold tracking-tight ${text}`}>{typeof value === "number" ? fmt(value) : value}</p>
        </div>
        <div className={`p-2 rounded-xl ${text.replace("text-", "bg-")}/10`}>
          <Icon className={`h-5 w-5 ${text}`} />
        </div>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full ${text.replace("text-", "bg-")}`} style={{ width: "60%" }} />
      </div>
    </div>
  );
}