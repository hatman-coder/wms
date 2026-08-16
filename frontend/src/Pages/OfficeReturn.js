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
  StockSelect,
  StockImportToolbar,
  StockProductSearch,
  StockTable,
  StockTableRow,
  StockTableCell,
  StockNumberInput,
  StockDeleteButton,
  StockSubmitBar,
} from "../Component/StockOperation/ui";

export default function OfficeReturn({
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
  const [transferToOutlet, setTransferToOutlet] = useState("");
  const [isInvoiceFromExcel, setIsInvoiceFromExcel] = useState(false);
  const isAdminPanel = !!allProducts;
  const outlets = ["Redline Depot", "Northstar Hub", "Green Valley Hub"];

  const isPromoValid = (product) => {
    if (!product.promoStartDate || !product.promoEndDate) return false;
    const today = dayjs();
    const startDate = dayjs(product.promoStartDate);
    const endDate = dayjs(product.promoEndDate);
    return today.isAfter(startDate) && today.isBefore(endDate);
  };

  const getCurrentDP = (product) => {
    const priceLabel = user.pricelabel;
    const outletDP = product.priceList?.[priceLabel]?.dp;
    return isPromoValid(product) ? product.promoDP : outletDP ?? product.dp;
  };

  const getCurrentTP = (product) => {
    const priceLabel = user.pricelabel;
    const outletTP = product.priceList?.[priceLabel]?.tp;
    return isPromoValid(product) ? product.promoTP : outletTP ?? product.tp;
  };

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
          officeReturn: 0,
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
          if (!row["Product Name"]) continue;

          // Skip rows with quantity 0
          const returnQty = parseInt(row["Return Quantity"] || 0);
          if (returnQty <= 0) {
            errorCount++;
            continue;
          }

          let product;
          if (isAdminPanel) {
            // Find product in allProducts for admin panel
            product = allProducts.find((p) => p.name === row["Product Name"]);
          } else {
            // API call for non-admin
            const productResponse = await axios.get(
              "/search-product",
              {
                params: {
                  search: row["Product Name"],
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

          const encodedOutlet = encodeURIComponent(user.outlet);
          const stockRes = await axios.get(
            `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
          );

          const currentStock = stockRes.data?.stock?.currentStock ?? 0;
          const currentStockDP = stockRes.data?.stock?.currentStockValueDP ?? 0;
          const currentStockTP = stockRes.data?.stock?.currentStockValueTP ?? 0;
          const currentDP = getCurrentDP(product);
          const currentTP = getCurrentTP(product);

          if (returnQty > currentStock) {
            errorCount++;
            toast.error(
              `Insufficient stock for ${product.name}. Available: ${currentStock}`
            );
            continue;
          }

          setCart((prev) => [
            ...prev.filter((item) => item.barcode !== product.barcode),
            {
              ...product,
              openingStock: currentStock,
              officeReturn: returnQty,
              currentDP,
              currentTP,
              currentStockDP,
              currentStockTP,
              editableDP: currentDP,
              editableTP: currentTP,
              total: returnQty * currentDP,
            },
          ]);

          successCount++;
        } catch (error) {
          console.error(`Error processing row:`, error);
          errorCount++;
        }
      }

      if (successCount > 0) {
        toast.success(`Imported ${successCount} products successfully`);
      }
      // if (errorCount > 0) {
      //   toast.error(`Failed to import ${errorCount} products`);
      // }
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

  const downloadDemoFile = () => {
    try {
      let productsToExport = [];

      if (isAdminPanel && allProducts && allProducts.length > 0) {
        // Use allProducts in admin panel
        productsToExport = [
          { "Invoice No": "" }, // Instruction row for invoice
          ...allProducts.map((product) => ({
            "Invoice No": "",
            "Product Name": product.name,
            "Return Quantity": "0",
          })),
        ];
      } else {
        // Fallback to sample data in non-admin
        productsToExport = [
          { "Invoice No": "" },
          {
            "Invoice No": "",
            "Product Name": "Sample Product",
            "Return Quantity": "0",
          },
          {
            "Invoice No": "",
            "Product Name": "Another Product",
            "Return Quantity": "0",
          },
        ];
      }

      const worksheet = XLSX.utils.json_to_sheet(productsToExport);
      // Auto-size columns
      const wscols = [
        { wch: 20 }, // Invoice No
        { wch: 40 }, // Product Name
        { wch: 18 }, // Return Quantity
      ];
      worksheet["!cols"] = wscols;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Transfer_stock");
      XLSX.writeFile(workbook, "Transfer_stock.xlsx");
    } catch (error) {
      console.error("Error generating template:", error);
      toast.error("Failed to generate template");
    }
  };

  const updateOfficeReturnValue = (barcode, value) => {
    const returnValue = parseInt(value) || 0;
    setCart((prev) =>
      prev.map((item) => {
        if (item.barcode === barcode) {
          // Ensure return quantity doesn't exceed current stock
          const validReturn = Math.min(returnValue, item.openingStock);
          return {
            ...item,
            officeReturn: validReturn,
            total: validReturn * item.editableDP,
          };
        }
        return item;
      })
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
              field === "editableDP"
                ? newValue * item.officeReturn
                : item.total,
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
    if (cart.length === 0) return toast.error("No products added");
    if (!transferToOutlet) {
      toast.error("Please select a destination outlet");
      return;
    }
    if (
      cart.some(
        (item) =>
          item.officeReturn <= 0 || item.officeReturn > item.openingStock
      )
    ) {
      toast.error("Invalid return quantities");
      return;
    }
    if (!invoiceNo) {
      toast.error("Please provide Invoice no.");
      return;
    }
    setIsSubmitting(true);
    try {
      const requestData = {
        type: "office return",
        invoiceNo: invoiceNo,
        outlet: user.outlet,
        transferToOutlet,
        asm: user.asm,
        rsm: user.rsm,
        zone: user.zone,
        user: user.name,
        userID: user._id,
        date: dayjs(selectedDate).format("YYYY-MM-DD HH:mm:ss"),
        items: cart.map((item) => ({
          barcode: item.barcode,
          qty: item.officeReturn,
          dp: item.editableDP,
          tp: item.editableTP,
        })),
        status: "pending",
      };
      const response = await axios.post(
        "/primary-request",
        requestData
      );
      if (response.data.success) {
        toast.success("Transfer request submitted for verification!");
        setCart([]);
        setSearch("");
        setSearchResults([]);
        setInvoiceNo("");
        setTransferToOutlet("");
        setIsInvoiceFromExcel(false);
        getStockValue(user.outlet);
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
        <div className="mt-4">
          <StockSelect
            label="Transfer to"
            value={transferToOutlet}
            onChange={(e) => setTransferToOutlet(e.target.value)}
            disabled={isSubmitting}
          >
            <option value="">Select destination outlet</option>
            {outlets
              .filter((outlet) => outlet !== user.outlet)
              .map((outlet) => (
                <option key={outlet} value={outlet}>
                  {outlet}
                </option>
              ))}
          </StockSelect>
        </div>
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
          { key: "return", label: "Return", align: "center" },
          { key: "actions", label: "", align: "center" },
        ]}
      >
        {cart.map((item) => (
          <StockTableRow key={item.barcode}>
            <StockTableCell className="max-w-[180px] font-medium">{item.name}</StockTableCell>
            <StockTableCell align="center">{item.openingStock}</StockTableCell>
            <StockTableCell align="center">
              <StockNumberInput
                type="number"
                value={item.officeReturn}
                onChange={(e) => updateOfficeReturnValue(item.barcode, e.target.value)}
                min="0"
                max={item.openingStock}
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
        totalValue={`${cart.reduce((sum, item) => sum + item.officeReturn, 0)} PCS`}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </StockOperationShell>
  );
}
