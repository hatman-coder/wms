import { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import {
  StockOperationShell,
  StockCard,
  StockFormRow,
  StockInput,
  StockImportToolbar,
  StockProductSearch,
  StockTable,
  StockTableRow,
  StockTableCell,
  StockNumberInput,
  StockDeleteButton,
  StockSubmitBar,
} from "../Component/StockOperation/ui";

export default function Primary({
  user,
  stock,
  getStockValue,
  currentDue,
  allProducts,
}) {
  const [search, setSearch] = useState("");
  const [searchType, setSearchType] = useState("name");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    dayjs().format("YYYY-MM-DD")
  );
  const [importFile, setImportFile] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const [isInvoiceFromExcel, setIsInvoiceFromExcel] = useState(false);

  const isAdminPanel = !!allProducts;

  const isPromoValid = (product) => {
    if (!product.promoStartDate || !product.promoEndDate) return false;
    const today = dayjs();
    const startDate = dayjs(product.promoStartDate);
    const endDate = dayjs(product.promoEndDate);
    return today.isAfter(startDate) && today.isBefore(endDate);
  };

  const getCurrentDP = (product) =>
    isPromoValid(product) ? product.promoDP : product.dp;
  const getCurrentTP = (product) =>
    isPromoValid(product) ? product.promoTP : product.tp;

  const handleSearch = async (query) => {
    setSearch(query);
    if (query.length > 2) {
      setIsLoading(true);
      try {
        const response = await axios.get(
          "/search-product",
          { params: { search: query, type: searchType } }
        );
        setSearchResults(response.data);
      } catch (error) {
        console.error("Search error:", error);
        toast.error("Failed to search products");
      } finally {
        setIsLoading(false);
      }
    } else {
      setSearchResults([]);
    }
  };

  const addToCart = async (product) => {
    const alreadyAdded = cart.find((item) => item.barcode === product.barcode);
    if (alreadyAdded) {
      toast.error("Already added to cart!");
      return;
    }

    try {
      const encodedOutlet = encodeURIComponent(user.outlet);
      const stockRes = await axios.get(
        `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
      );

      const currentStock = stockRes.data?.stock?.currentStock ?? 0;
      const currentStockDP = stockRes.data?.stock?.currentStockValueDP ?? 0;
      const currentStockTP = stockRes.data?.stock?.currentStockValueTP ?? 0;
      const currentDP = getCurrentDP(product);
      const currentTP = getCurrentTP(product);

      setCart((prev) => [
        ...prev,
        {
          ...product,
          openingStock: currentStock,
          primary: 0,
          currentDP,
          currentTP,
          currentStockDP,
          currentStockTP,
          editableDP: currentDP,
          editableTP: currentTP,
          total: 0,
        },
      ]);
      setSearch("");
    } catch (err) {
      console.error("Stock fetch error:", err);
      toast.error("Failed to fetch stock. Please try again.");
    }
  };

  // Excel Import Functions
  const handleFileUpload = (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;
    setImportFile(uploadedFile);
  };

  const readExcelFile = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: "array", cellDates: true });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(firstSheet);
          resolve(jsonData);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsArrayBuffer(file);
    });
  };

  const processExcelData = async (data) => {
    setImportLoading(true);
    let successCount = 0;
    let errorCount = 0;
    const addedBarcodes = new Set(); // Track unique products

    try {
      // Check for invoice number in the first row
      const invoiceFromExcel = data[0]["Invoice No"]?.toString().trim();
      if (invoiceFromExcel) {
        setInvoiceNo(invoiceFromExcel);
        setIsInvoiceFromExcel(true);
      }

      for (const row of data) {
        try {
          // Skip empty rows or instruction rows
          if (!row["Barcode"] && !row["Product Name"]) continue;

          // Skip rows with quantity 0
          const primaryQty = parseInt(row["Primary Quantity"] || 0);
          if (primaryQty <= 0) continue;

          let product;
          if (isAdminPanel) {
            // More flexible matching for admin panel
            product = allProducts.find((p) => {
              const excelName = row["Product Name"]
                ?.toString()
                .trim()
                .toLowerCase();
              const excelBarcode = row["Barcode"]?.toString().trim();
              const dbName = p.name?.toString().trim().toLowerCase();
              const dbBarcode = p.barcode?.toString().trim();

              return (
                (excelBarcode && dbBarcode === excelBarcode) ||
                (excelName && (dbName === excelName && dbBarcode))
              );
            });
          } else {
            // API call for non-admin (unchanged)
            const productResponse = await axios.get(
              "/search-product",
              {
                params: {
                  search: row["Barcode"] || row["Product Name"],
                  type: "name",
                },
              }
            );
            product = productResponse.data[0];
          }

          if (!product) {
            errorCount++;
            continue;
          }

          // Skip if this product was already added (duplicate in Excel)
          if (addedBarcodes.has(product.barcode)) {
            continue;
          }
          addedBarcodes.add(product.barcode);

          const encodedOutlet = encodeURIComponent(user.outlet);
          const stockRes = await axios.get(
            `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
          );

          const currentStock = stockRes.data?.stock?.currentStock ?? 0;
          const currentStockDP = stockRes.data?.stock?.currentStockValueDP ?? 0;
          const currentStockTP = stockRes.data?.stock?.currentStockValueTP ?? 0;
          const currentDP = row["DP"] || getCurrentDP(product);
          const currentTP = row["TP"] || getCurrentTP(product);

          setCart((prev) => [
            ...prev.filter((item) => item.barcode !== product.barcode),
            {
              ...product,
              openingStock: currentStock,
              primary: primaryQty,
              currentDP,
              currentTP,
              currentStockDP,
              currentStockTP,
              editableDP: currentDP,
              editableTP: currentTP,
              total: primaryQty * currentDP,
            },
          ]);

          successCount++;
        } catch (error) {
          console.error(`Error processing row:`, error);
          errorCount++;
        }
      }

      if (successCount > 0) {
        toast.success(
            `Added ${addedBarcodes.size} products to cart.`
        );
      }
      if (errorCount > 0) {
        toast.error(`Failed to process ${errorCount} rows`);
      }
    } catch (error) {
      console.error("Error processing file:", error);
      toast.error("Failed to process the file");
    } finally {
      setImportLoading(false);
      setImportFile(null);
      document.getElementById("import-file").value = "";
    }
  };

  const handleBulkImport = async () => {
    if (!importFile) {
      toast.error("Please select a file first");
      return;
    }
    try {
      const data = await readExcelFile(importFile);
      await processExcelData(data);
    } catch (error) {
      console.error("Import error:", error);
      toast.error("Failed to import file");
    }
  };

  const downloadDemoFile = async () => {
    try {
      let productsToExport = [];

      if (isAdminPanel) {
        // Use allProducts in admin panel
        productsToExport = [
          { "Invoice No": "" }, // Instruction row for invoice
          ...allProducts.map((product) => ({
            "Invoice No": "",
            "Product Name": product.name,
            Barcode: product.barcode,
            "Primary Quantity": "0",
          })),
        ];
      } else {
        // Fallback to sample data in non-admin
        productsToExport = [
          { "Invoice No": "" },
          {
            "Invoice No": "",
            "Product Name": "Sample Product",
            Barcode: "123456",
            "Primary Quantity": "0",
          },
          {
            "Invoice No": "",
            "Product Name": "Another Product",
            Barcode: "789012",
            "Primary Quantity": "0",
          },
        ];
      }

      const worksheet = XLSX.utils.json_to_sheet(productsToExport);

      // Auto-size columns
      const wscols = [
        { wch: 20 }, // Invoice No
        { wch: 40 }, // Product Name
        { wch: 15 }, // Barcode
        { wch: 18 }, // Primary Quantity
        { wch: 10 }, // DP
        { wch: 10 }, // TP
      ];
      worksheet["!cols"] = wscols;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Primary Stock");
      XLSX.writeFile(workbook, "Primary_Stock_Template.xlsx");
    } catch (error) {
      console.error("Error generating template:", error);
      toast.error("Failed to generate template");
    }
  };

  const updatePrimaryValue = (barcode, value) => {
    const newValue = parseInt(value) || 0;
    setCart((prev) =>
      prev.map((item) =>
        item.barcode === barcode
          ? {
              ...item,
              primary: newValue,
              total: newValue * item.editableDP,
            }
          : item
      )
    );
  };

  const handlePriceChange = (barcode, field, value) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.barcode === barcode) {
          const newValue = parseFloat(value) || 0;
          return {
            ...item,
            [field]: newValue,
            total:
              field === "editableDP" ? newValue * item.primary : item.total,
          };
        }
        return item;
      })
    );
  };

  const removeFromCart = (barcode) => {
    setCart((prev) => prev.filter((item) => item.barcode !== barcode));
  };

  const handleSubmit = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty!");
      return;
    }
    if (!invoiceNo) {
      toast.error("Please provide Invoice no.");
      return;
    }
    setIsSubmitting(true);

    try {
      const requestData = {
        type: "primary",
        invoiceNo,
        outlet: user.outlet,
        asm: user.asm,
        rsm: user.rsm,
        zone: user.zone,
        user: user.name,
        userID: user._id,
        date: dayjs(selectedDate).format("YYYY-MM-DD HH:mm:ss"),
        items: cart.map((item) => ({
          barcode: item.barcode,
          quantity: item.primary,
          dp: item.editableDP,
          tp: item.editableTP,
          currentStock: item.openingStock,
        })),
      };

      const response = await axios.post(
        "/primary-request",
        requestData
      );

      if (response.data.success) {
        toast.success("Primary stock request submitted for verification!");
        getStockValue(user.outlet);
        setCart([]);
        setSearch("");
        setSearchResults([]);
        setInvoiceNo("");
        setIsInvoiceFromExcel(false);
      } else {
        throw new Error("Submission failed");
      }
    } catch (err) {
      console.error("Submission error:", err);
      toast.error("Failed to submit request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StockOperationShell embedded={isAdminPanel}>
      <StockCard>
        <StockFormRow>
          <StockInput
            label="Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={dayjs().format("YYYY-MM-DD")}
          />
          <StockInput
            label="Invoice No."
            type="text"
            value={invoiceNo}
            onChange={(e) => {
              setInvoiceNo(e.target.value);
              setIsInvoiceFromExcel(false);
            }}
            placeholder="Invoice No."
            disabled={isInvoiceFromExcel}
            title={isInvoiceFromExcel ? "Invoice No. set from Excel file" : ""}
          />
        </StockFormRow>
      </StockCard>

      <StockImportToolbar
        onDownloadTemplate={downloadDemoFile}
        onFileChange={handleFileUpload}
        onBulkImport={handleBulkImport}
        importLoading={importLoading}
        importFile={importFile}
      />

      <StockProductSearch
        search={search}
        onSearchChange={setSearch}
        searchType={searchType}
        onSearchTypeChange={setSearchType}
        onSearch={handleSearch}
        searchResults={searchResults}
        isLoading={isLoading}
        onSelectProduct={addToCart}
        isPromoValid={isPromoValid}
      />

      <StockTable
        columns={[
          { key: "product", label: "Product" },
          { key: "stock", label: "Stock", align: "center" },
          { key: "primary", label: "Primary", align: "center" },
          { key: "actions", label: "", align: "center" },
        ]}
      >
        {cart.map((item) => (
          <StockTableRow key={item.barcode}>
            <StockTableCell className="max-w-[180px] font-medium">
              {item.name}
            </StockTableCell>
            <StockTableCell align="center">{item.openingStock}</StockTableCell>
            <StockTableCell align="center">
              <StockNumberInput
                type="number"
                value={item.primary}
                onChange={(e) => updatePrimaryValue(item.barcode, e.target.value)}
              />
            </StockTableCell>
            <StockTableCell align="center">
              <StockDeleteButton onClick={() => removeFromCart(item.barcode)} />
            </StockTableCell>
          </StockTableRow>
        ))}
      </StockTable>

      <StockSubmitBar
        totalLabel="Total quantity"
        totalValue={`${cart.reduce((sum, item) => sum + item.primary, 0)} PCS`}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </StockOperationShell>
  );
}
