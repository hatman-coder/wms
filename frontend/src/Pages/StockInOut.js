import { useState, useEffect } from "react";
import dayjs from "dayjs";
import axios from "axios";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  StockOperationShell,
  StockCard,
  StockFormRow,
  StockInput,
  StockSelect,
  StockSectionLabel,
  StockImportToolbar,
  StockProductSearch,
  StockTable,
  StockTableRow,
  StockTableCell,
  StockNumberInput,
  StockDeleteButton,
  StockSubmitBar,
} from "../Component/StockOperation/ui";

export default function StockInOut({
  user,
  stock,
  setStock,
  getStockValue,
  allProducts,
}) {
  const [inSearch, setInSearch] = useState("");
  const [outSearch, setOutSearch] = useState("");
  const [searchType, setSearchType] = useState("name");
  const [inCart, setInCart] = useState([]);
  const [outCart, setOutCart] = useState([]);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [partyName, setPartyName] = useState("");
  const [route, setRoute] = useState("");
  const [memo, setMemo] = useState("");
  const [inSearchResults, setInSearchResults] = useState([]);
  const [outSearchResults, setOutSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [inImportFile, setInImportFile] = useState(null);
  const [outImportFile, setOutImportFile] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const [isInvoiceFromExcel, setIsInvoiceFromExcel] = useState(false);
  const [isPartyFromExcel, setIsPartyFromExcel] = useState(false);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [outlets, setOutlets] = useState([]);
  const navigate = useNavigate();
  const isAdminPanel = !!allProducts;
  const isWarehouseUser = !user?.outlet;

  useEffect(() => {
    if (!user) {
      navigate("/login");
    } else if (isWarehouseUser) {
      fetchOutlets();
    }
  }, [user]);

  const fetchOutlets = async () => {
    try {
      const response = await axios.get("/get-outlets");
      setOutlets(response.data);
    } catch (error) {
      console.error("Error fetching outlets:", error);
      toast.error("Failed to load outlets");
    }
  };

  const isPromoValid = (product) => {
    if (!product.promoStartDate || !product.promoEndDate) return false;
    const today = dayjs();
    const startDate = dayjs(product.promoStartDate);
    const endDate = dayjs(product.promoEndDate);
    return today.isAfter(startDate) && today.isBefore(endDate);
  };

  const getCurrentTP = (product) => {
    const priceLabel = user.pricelabel;
    const outletTP = product.priceList?.[priceLabel]?.tp;
    return isPromoValid(product) ? product.promoTP : outletTP ?? product.tp;
  };

  const getCurrentDP = (product) => {
    const priceLabel = user.pricelabel;
    const outletDP = product.priceList?.[priceLabel]?.dp;
    return isPromoValid(product) ? product.promoDP : outletDP ?? product.dp;
  };

  const handleSearch = async (query, type) => {
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }
    if (type === "in") {
      setInSearch(query);
      setInSearchResults([]);
    } else {
      setOutSearch(query);
      setOutSearchResults([]);
    }
    if (query.length > 2) {
      setIsLoading(true);
      try {
        const response = await axios.get("/search-product", {
          params: { search: query, type: searchType },
        });
        if (type === "in") {
          setInSearchResults(response.data);
        } else {
          setOutSearchResults(response.data);
        }
      } catch (error) {
        console.error("Error fetching search results:", error);
        toast.error("Failed to search products");
      } finally {
        setIsLoading(false);
      }
    }
  };

  const addToInCart = async (product) => {
    const alreadyAdded = inCart.find((item) => item.barcode === product.barcode);
    if (alreadyAdded) {
      toast.error("Already added to stock in cart!");
      return;
    }
    try {
      const outletToUse = isWarehouseUser ? selectedOutlet : user.outlet;
      const encodedOutlet = encodeURIComponent(outletToUse);
      const stockRes = await axios.get(
        `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
      );
      const currentStock = stockRes.data?.stock?.currentStock ?? 0;
      const currentStockDP = stockRes.data?.stock?.currentStockValueDP ?? 0;
      const currentStockTP = stockRes.data?.stock?.currentStockValueTP ?? 0;
      const currentDP = getCurrentDP(product);
      const currentTP = getCurrentTP(product);

      setInCart((prev) => [
        ...prev,
        {
          ...product,
          openingStock: currentStock,
          primary: 1,
          currentDP,
          currentTP,
          currentStockDP,
          currentStockTP,
          editableDP: currentDP,
          editableTP: currentTP,
          total: currentDP,
        },
      ]);
      setInSearch("");
    } catch (err) {
      console.error("Stock fetch error:", err);
      toast.error("Failed to fetch stock. Please try again.");
    }
  };

  const addToOutCart = async (product) => {
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }
    try {
      const outletToUse = isWarehouseUser ? selectedOutlet : user.outlet;
      const encodedOutlet = encodeURIComponent(outletToUse);
      const stockResponse = await axios.get(
        `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
      );
      const outletStock = stockResponse.data?.stock?.currentStock ?? 0;
      const currentTP = getCurrentTP(product);
      const currentDP = getCurrentDP(product);
      const productWithStock = {
        ...product,
        stock: outletStock,
        currentDP,
        currentTP,
        quantity: 1,
      };
      const existingItem = outCart.find((item) => item._id === productWithStock._id);
      if (existingItem) {
        setOutCart(
          outCart.map((item) =>
            item._id === productWithStock._id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        );
      } else {
        setOutCart([...outCart, productWithStock]);
      }
    } catch (error) {
      console.error("Error fetching outlet stock:", error);
      toast.error("Failed to fetch stock. Please try again.");
    }
    setOutSearch("");
    setOutSearchResults([]);
  };

  const updateInQuantity = (barcode, value) => {
    const newValue = parseInt(value) || 0;
    if (newValue < 1) return;
    setInCart((prev) =>
      prev.map((item) =>
        item.barcode === barcode
          ? { ...item, primary: newValue, total: newValue * item.editableDP }
          : item
      )
    );
  };

  const updateOutQuantity = (id, newQuantity) => {
    const item = outCart.find((item) => item._id === id);
    if (!item) return;
    const parsedQuantity = parseInt(newQuantity);
    if (isNaN(parsedQuantity) || parsedQuantity < 1) return;
    setOutCart(
      outCart.map((item) => (item._id === id ? { ...item, quantity: parsedQuantity } : item))
    );
  };

  const removeFromInCart = (barcode) => {
    setInCart((prev) => prev.filter((item) => item.barcode !== barcode));
  };

  const removeFromOutCart = (id) => {
    setOutCart(outCart.filter((item) => item._id !== id));
  };

  const handleInFileUpload = (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;
    setInImportFile(uploadedFile);
  };

  const handleOutFileUpload = (e) => {
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      e.target.value = "";
      return;
    }
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;
    setOutImportFile(uploadedFile);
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

  const processInExcelData = async (data) => {
    setImportLoading(true);
    let successCount = 0;
    let errorCount = 0;
    const addedBarcodes = new Set();
    try {
      const invoiceFromExcel = data[0]["Invoice No"]?.toString().trim();
      if (invoiceFromExcel) {
        setInvoiceNo(invoiceFromExcel);
        setIsInvoiceFromExcel(true);
      }
      for (const row of data) {
        if (!row["Barcode"] && !row["Product Name"]) continue;
        const primaryQty = parseInt(row["Primary Quantity"] || 0);
        if (primaryQty <= 0) {
          errorCount++;
          continue;
        }
        let product;
        if (isAdminPanel) {
          product = allProducts.find((p) => {
            const excelName = row["Product Name"]?.toString().trim().toLowerCase();
            const excelBarcode = row["Barcode"]?.toString().trim();
            const dbName = p.name?.toString().trim().toLowerCase();
            const dbBarcode = p.barcode?.toString().trim();
            return (
              (excelBarcode && dbBarcode === excelBarcode) ||
              (excelName && (dbName === excelName && dbBarcode))
            );
          });
        } else {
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
        if (!product || addedBarcodes.has(product.barcode)) {
          errorCount++;
          continue;
        }
        addedBarcodes.add(product.barcode);
        const outletToUse = isWarehouseUser ? selectedOutlet : user.outlet;
        const encodedOutlet = encodeURIComponent(outletToUse);
        const stockRes = await axios.get(
          `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
        );
        const currentStock = stockRes.data?.stock?.currentStock ?? 0;
        const currentStockDP = stockRes.data?.stock?.currentStockValueDP ?? 0;
        const currentStockTP = stockRes.data?.stock?.currentStockValueTP ?? 0;
        const currentDP = row["DP"] || getCurrentDP(product);
        const currentTP = row["TP"] || getCurrentTP(product);
        setInCart((prev) => [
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
      }
      if (successCount > 0) {
        toast.success(`Added ${successCount} products to stock in cart.`);
      }
      if (errorCount > 0) {
        toast.error(`Failed to process ${errorCount} rows`);
      }
    } catch (error) {
      console.error("Error processing file:", error);
      toast.error("Failed to process the file");
    } finally {
      setImportLoading(false);
      setInImportFile(null);
      document.getElementById("in-import-file").value = "";
    }
  };

  const processOutExcelData = async (data) => {
    setImportLoading(true);
    let successCount = 0;
    let errorCount = 0;
    try {
      const invoiceFromExcel = data[0]["Invoice No"]?.toString().trim();
      const partyFromExcel = data[0]["Party Name"]?.toString().trim();
      if (invoiceFromExcel) {
        setInvoiceNo(invoiceFromExcel);
        setIsInvoiceFromExcel(true);
      }
      if (partyFromExcel) {
        setPartyName(partyFromExcel);
        setIsPartyFromExcel(true);
      }
      for (const row of data) {
        if (!row["Product Name"]) continue;
        const quantity = parseInt(row["Quantity"] || 0);
        if (quantity <= 0) {
          errorCount++;
          continue;
        }
        let product;
        if (isAdminPanel) {
          product = allProducts.find((p) => p.name === row["Product Name"]);
        } else {
          const productResponse = await axios.get(
            "/search-product",
            {
              params: { search: row["Product Name"], type: "name" },
            }
          );
          product = productResponse.data[0];
        }
        if (!product) {
          errorCount++;
          continue;
        }
        const outletToUse = isWarehouseUser ? selectedOutlet : user.outlet;
        const encodedOutlet = encodeURIComponent(outletToUse);
        const stockRes = await axios.get(
          `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
        );
        const outletStock = stockRes.data?.stock?.currentStock ?? 0;
        const currentDP = getCurrentDP(product);
        const currentTP = getCurrentTP(product);
        setOutCart((prev) => [
          ...prev.filter((item) => item.barcode !== product.barcode),
          {
            ...product,
            stock: outletStock,
            quantity,
            currentDP,
            currentTP,
          },
        ]);
        successCount++;
      }
      if (successCount > 0) {
        toast.success(`Imported ${successCount} products to stock out cart`);
      }
    } catch (error) {
      console.error("Error processing file:", error);
      toast.error("Failed to process the file");
    } finally {
      setImportLoading(false);
      setOutImportFile(null);
      document.getElementById("out-import-file").value = "";
    }
  };

  const handleInBulkImport = async () => {
    if (!inImportFile) {
      toast.error("Please select a stock in file first");
      return;
    }
    try {
      const data = await readExcelFile(inImportFile);
      await processInExcelData(data);
    } catch (error) {
      console.error("Import error:", error);
      toast.error("Failed to import stock in file");
    }
  };

  const handleOutBulkImport = async () => {
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }
    if (!outImportFile) {
      toast.error("Please select a stock out file first");
      return;
    }
    try {
      const data = await readExcelFile(outImportFile);
      await processOutExcelData(data);
    } catch (error) {
      console.error("Import error:", error);
      toast.error("Failed to import stock out file");
    }
  };

  const downloadInDemoFile = async () => {
    try {
      let productsToExport = [];
      if (isAdminPanel && allProducts && allProducts.length > 0) {
        productsToExport = [
          { "Invoice No": "" },
          ...allProducts.map((product) => ({
            "Invoice No": "",
            "Product Name": product.name,
            Barcode: product.barcode,
            "Primary Quantity": "0",
          })),
        ];
      } else {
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
      const wscols = [
        { wch: 20 }, // Invoice No
        { wch: 40 }, // Product Name
        { wch: 15 }, // Barcode
        { wch: 18 }, // Primary Quantity
      ];
      worksheet["!cols"] = wscols;
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Stock_In");
      XLSX.writeFile(workbook, "Stock_In_Template.xlsx");
    } catch (error) {
      console.error("Error generating template:", error);
      toast.error("Failed to generate stock in template");
    }
  };

  const downloadOutDemoFile = () => {
    try {
      let productsToExport = [];
      if (isAdminPanel && allProducts && allProducts.length > 0) {
        productsToExport = [
          { "Invoice No": "", "Party Name": "" },
          ...allProducts.map((product) => ({
            "Invoice No": "",
            "Party Name": "",
            "Product Name": product.name,
            Quantity: "0",
          })),
        ];
      } else {
        productsToExport = [
          { "Invoice No": "", "Party Name": "" },
          {
            "Invoice No": "",
            "Party Name": "",
            "Product Name": "Sample Product",
            Quantity: "0",
          },
          {
            "Invoice No": "",
            "Party Name": "",
            "Product Name": "Another Product",
            Quantity: "0",
          },
        ];
      }
      const worksheet = XLSX.utils.json_to_sheet(productsToExport);
      const wscols = [
        { wch: 20 }, // Invoice No
        { wch: 30 }, // Party Name
        { wch: 40 }, // Product Name
        { wch: 18 }, // Quantity
      ];
      worksheet["!cols"] = wscols;
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Stock_Out");
      XLSX.writeFile(workbook, "Stock_Out_Template.xlsx");
    } catch (error) {
      console.error("Error generating template:", error);
      toast.error("Failed to generate stock out template");
    }
  };

  const handleSubmit = async () => {
    if (inCart.length === 0 && outCart.length === 0) {
      toast.error("No items selected in either cart");
      return;
    }
    if (!invoiceNo) {
      toast.error("Please provide Invoice no.");
      return;
    }
    if (outCart.length > 0 && !partyName) {
      toast.error("Please provide Party name for stock out");
      return;
    }
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }
    setIsSubmitting(true);
    try {
      const outletToUse = isWarehouseUser ? selectedOutlet : user.outlet;
      let success = true;

      // Submit Stock In (Primary) request if inCart is not empty
      if (inCart.length > 0) {
        const stockInRequestData = {
          type: "primary",
          invoiceNo,
          outlet: outletToUse,
          asm: user.asm,
          rsm: user.rsm,
          zone: user.zone,
          user: user.name,
          userID: user._id,
          date: dayjs(selectedDate).format("YYYY-MM-DD HH:mm:ss"),
          items: inCart.map((item) => ({
            barcode: item.barcode,
            quantity: item.primary,
            dp: item.editableDP,
            tp: item.editableTP,
            currentStock: item.openingStock,
          })),
        };
        const stockInResponse = await axios.post(
          "/primary-request",
          stockInRequestData
        );
        if (!stockInResponse.data.success) {
          success = false;
          toast.error("Failed to submit stock in request.");
        }
      }

      // Submit Stock Out (Secondary) request if outCart is not empty
      if (outCart.length > 0) {
        const stockOutRequestData = {
          type: "secondary",
          invoiceNo,
          partyName,
          outlet: outletToUse,
          asm: user.asm,
          rsm: user.rsm,
          som: user.som,
          zone: user.zone,
          user: user.name,
          userID: user._id,
          date: dayjs(selectedDate).format("YYYY-MM-DD HH:mm:ss"),
          route,
          memo,
          items: outCart.map((item) => ({
            barcode: item.barcode,
            quantity: item.quantity,
            currentStock: item.stock,
            dp: item.currentDP,
            tp: item.currentTP,
          })),
        };
        const stockOutResponse = await axios.post(
          "/primary-request",
          stockOutRequestData
        );
        if (!stockOutResponse.data.success) {
          success = false;
          toast.error("Failed to submit stock out request.");
        }
      }

      if (success) {
        toast.success("Stock in/out requests submitted for verification!");
        setInCart([]);
        setOutCart([]);
        setInSearch("");
        setOutSearch("");
        setInSearchResults([]);
        setOutSearchResults([]);
        setInvoiceNo("");
        setPartyName("");
        setRoute("");
        setMemo("");
        setIsInvoiceFromExcel(false);
        setIsPartyFromExcel(false);
        if (!isWarehouseUser) {
          getStockValue(user.outlet);
        }
      } else {
        throw new Error("One or more submissions failed");
      }
    } catch (err) {
      console.error("Submission error:", err);
      toast.error("Failed to submit one or more requests.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StockOperationShell embedded={isAdminPanel} wide>
      <StockCard>
        <StockFormRow cols={isWarehouseUser ? 3 : 1}>
          <StockInput
            label="Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={dayjs().format("YYYY-MM-DD")}
          />
          {isWarehouseUser && (
            <StockSelect
              label="Outlet"
              value={selectedOutlet}
              onChange={(e) => setSelectedOutlet(e.target.value)}
            >
              <option value="">Select outlet</option>
              {outlets.map((outlet) => (
                <option key={outlet} value={outlet}>
                  {outlet}
                </option>
              ))}
            </StockSelect>
          )}
        </StockFormRow>
        <StockFormRow className="mt-4">
          <StockInput
            label="Invoice No."
            type="text"
            value={invoiceNo}
            onChange={(e) => {
              setInvoiceNo(e.target.value);
              setIsInvoiceFromExcel(false);
            }}
            placeholder="Invoice No."
            title={isInvoiceFromExcel ? "Invoice No. set from Excel file" : ""}
          />
          <StockInput
            label="Party Name"
            type="text"
            value={partyName}
            onChange={(e) => {
              setPartyName(e.target.value);
              setIsPartyFromExcel(false);
            }}
            placeholder="Party Name"
            title={isPartyFromExcel ? "Party Name set from Excel file" : ""}
          />
        </StockFormRow>
      </StockCard>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-5">
          <h3 className="text-sm font-semibold text-emerald-700">Stock In</h3>
          <StockImportToolbar
            importInputId="in-import-file"
            onDownloadTemplate={downloadInDemoFile}
            onFileChange={handleInFileUpload}
            onBulkImport={handleInBulkImport}
            importLoading={importLoading}
            importFile={inImportFile}
          />
          <StockProductSearch
            search={inSearch}
            onSearchChange={setInSearch}
            searchType={searchType}
            onSearchTypeChange={setSearchType}
            onSearch={(value) => handleSearch(value, "in")}
            searchResults={inSearchResults}
            isLoading={isLoading}
            onSelectProduct={addToInCart}
            isPromoValid={isPromoValid}
            placeholder="Search product for stock in..."
            disabled={isWarehouseUser && !selectedOutlet}
          />
          <StockTable
            columns={[
              { key: "product", label: "Product" },
              { key: "stock", label: "Stock", align: "center" },
              { key: "primary", label: "Primary", align: "center" },
              { key: "actions", label: "", align: "center" },
            ]}
          >
            {inCart.map((item) => (
              <StockTableRow key={item.barcode}>
                <StockTableCell className="max-w-[160px] font-medium">{item.name}</StockTableCell>
                <StockTableCell align="center">{item.openingStock}</StockTableCell>
                <StockTableCell align="center">
                  <StockNumberInput
                    type="number"
                    value={item.primary}
                    onChange={(e) => updateInQuantity(item.barcode, e.target.value)}
                  />
                </StockTableCell>
                <StockTableCell align="center">
                  <StockDeleteButton onClick={() => removeFromInCart(item.barcode)} />
                </StockTableCell>
              </StockTableRow>
            ))}
          </StockTable>
          <StockCard>
            <StockSectionLabel>Stock in total</StockSectionLabel>
            <p className="text-xl font-semibold text-slate-900">
              {inCart.reduce((sum, item) => sum + item.primary, 0)} PCS
            </p>
          </StockCard>
        </div>

        <div className="space-y-5">
          <h3 className="text-sm font-semibold text-rose-700">Stock Out</h3>
          <StockImportToolbar
            importInputId="out-import-file"
            onDownloadTemplate={downloadOutDemoFile}
            onFileChange={handleOutFileUpload}
            onBulkImport={handleOutBulkImport}
            importLoading={importLoading}
            importFile={outImportFile}
            disabled={isWarehouseUser && !selectedOutlet}
          />
          <StockProductSearch
            search={outSearch}
            onSearchChange={setOutSearch}
            searchType={searchType}
            onSearchTypeChange={setSearchType}
            onSearch={(value) => handleSearch(value, "out")}
            searchResults={outSearchResults}
            isLoading={isLoading}
            onSelectProduct={addToOutCart}
            isPromoValid={isPromoValid}
            placeholder="Search product for stock out..."
            disabled={isWarehouseUser && !selectedOutlet}
          />
          <StockTable
            columns={[
              { key: "product", label: "Product" },
              { key: "stock", label: "Stock", align: "center" },
              { key: "qty", label: "Quantity", align: "center" },
              { key: "actions", label: "", align: "center" },
            ]}
          >
            {outCart.map((item) => (
              <StockTableRow key={item._id}>
                <StockTableCell className="max-w-[160px] font-medium">{item.name}</StockTableCell>
                <StockTableCell align="center">{item.stock}</StockTableCell>
                <StockTableCell align="center">
                  <StockNumberInput
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => updateOutQuantity(item._id, e.target.value)}
                  />
                </StockTableCell>
                <StockTableCell align="center">
                  <StockDeleteButton onClick={() => removeFromOutCart(item._id)} />
                </StockTableCell>
              </StockTableRow>
            ))}
          </StockTable>
          <StockCard>
            <StockSectionLabel>Stock out total</StockSectionLabel>
            <p className="text-xl font-semibold text-slate-900">
              {outCart.reduce((sum, item) => sum + item.quantity, 0)} PCS
            </p>
          </StockCard>
        </div>
      </div>

      <StockSubmitBar
        totalLabel="Combined total"
        totalValue={`${
          inCart.reduce((sum, item) => sum + item.primary, 0) +
          outCart.reduce((sum, item) => sum + item.quantity, 0)
        } PCS`}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        disabled={isWarehouseUser && !selectedOutlet}
      />
    </StockOperationShell>
  );
}