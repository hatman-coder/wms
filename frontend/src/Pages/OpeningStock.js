import React, { useState } from "react";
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

export default function OpeningStock({
  user,
  stock,
  getStockValue,
  allProducts,
}) {
  const [search, setSearch] = useState("");
  const [searchType, setSearchType] = useState("name");
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    dayjs().format("YYYY-MM-DD")
  );
  const [importFile, setImportFile] = useState(null);
  const [importLoading, setImportLoading] = useState(false);

  const isAdminPanel = !!allProducts; // Determine if we're in admin panel (has allProducts)

  const isPromoValid = (product) => {
    if (!product.promoStartDate || !product.promoEndDate) return false;
    const today = dayjs();
    const startDate = dayjs(product.promoStartDate);
    const endDate = dayjs(product.promoEndDate);
    return today.isAfter(startDate) && today.isBefore(endDate);
  };

  const getCurrentDP = (product) => {
    return isPromoValid(product) ? product.promoDP : product.dp;
  };

  const getCurrentTP = (product) => {
    return isPromoValid(product) ? product.promoTP : product.tp;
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
      // Encode the outlet name for URL
      const encodedOutlet = encodeURIComponent(user.outlet);
      const stockRes = await axios.get(
        `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
      );

      // Default to 0 if any values are undefined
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
          newStock: currentStock,
          currentDP,
          currentTP,
          currentStockDP,
          currentStockTP,
          editableDP: currentDP,
          editableTP: currentTP,
          canEdit: currentStock === 0,
          total: currentStock * currentDP,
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
      for (const row of data) {
        try {
          // Skip empty rows or instruction rows
          if (!row["Barcode"] && !row["Product Name"]) continue;

          // Skip rows with quantity 0
          const openingQty = parseInt(row["Opening Quantity"] || 0);
          if (openingQty <= 0) continue;

          let product;
          if (isAdminPanel) {
            // Find product in allProducts for admin panel
            product = allProducts.find(
              (p) =>
                p.barcode && p.name === row["Product Name"]
            );
          } else {
            // API call for non-admin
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

          const encodedOutlet = encodeURIComponent(user.outlet);
          const stockRes = await axios.get(
            `/outlet-stock?barcode=${product.barcode}&outlet=${encodedOutlet}`
          );

          const currentStock = stockRes.data.stock.currentStock || 0;
          const currentStockDP = stockRes.data.stock.currentStockValueDP || 0;
          const currentStockTP = stockRes.data.stock.currentStockValueTP || 0;
          const currentDP = row["DP"] || getCurrentDP(product);
          const currentTP = row["TP"] || getCurrentTP(product);

          setCart((prev) => [
            ...prev.filter((item) => item.barcode !== product.barcode),
            {
              ...product,
              openingStock: currentStock,
              newStock: openingQty,
              currentDP,
              currentTP,
              currentStockDP,
              currentStockTP,
              editableDP: currentDP,
              editableTP: currentTP,
              canEdit: currentStock === 0,
              total: openingQty * currentDP,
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
      if (errorCount > 0) {
        toast.error(`Failed to import ${errorCount} products`);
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
        productsToExport = allProducts.map((product) => ({
          "Product Name": product.name,
          "Opening Quantity": "0",
          // DP: product.dp,
          // TP: product.tp,
        }));
      } else {
        // Fallback to sample data in non-admin
        productsToExport = [
          {
            "Product Name": "Sample Product",
            "Opening Quantity": "0",
          },
          {
            "Product Name": "Another Product",
            "Opening Quantity": "0",
          },
        ];
      }

      const worksheet = XLSX.utils.json_to_sheet(productsToExport);

      // // Add instructions
      // XLSX.utils.sheet_add_aoa(
      //   worksheet,
      //   [
      //     [
      //       "IMPORTANT: Maintain this exact format. Only edit the values (not column names)",
      //     ],
      //     ["1. Set 'Opening Quantity' to desired value (0 will be ignored)"],
      //     ["2. DP/TP are optional - will use current prices if omitted"],
      //     [
      //       "3. Only products with zero current stock can be edited after import",
      //     ],
      //   ],
      //   { origin: -1 }
      // );

      // Auto-size columns
      const wscols = [
        { wch: 15 }, // Barcode
        { wch: 40 }, // Product Name
        { wch: 18 }, // Opening Quantity
        { wch: 10 }, // DP
        { wch: 10 }, // TP
      ];
      worksheet["!cols"] = wscols;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Opening Stock");
      XLSX.writeFile(workbook, "Opening_Stock_Template.xlsx");
    } catch (error) {
      console.error("Error generating template:", error);
      toast.error("Failed to generate template");
    }
  };

  const updateStockValue = (barcode, value) => {
    const newValue = parseInt(value) || 0;
    setCart((prev) =>
      prev.map((item) =>
        item.barcode === barcode
          ? {
              ...item,
              newStock: newValue,
              total: newValue * item.editableDP,
            }
          : item
      )
    );
  };

  const handlePriceChange = (barcode, field, value) => {
    setCart((prev) =>
      prev.map((item) =>
        item.barcode === barcode
          ? {
              ...item,
              [field]: parseFloat(value) || 0,
              total:
                item.newStock *
                (field === "editableDP"
                  ? parseFloat(value) || 0
                  : item.editableDP),
            }
          : item
      )
    );
  };

  const removeFromCart = (barcode) => {
    setCart((prev) => prev.filter((item) => item.barcode !== barcode));
  };
  console.log(cart);

  const handleSubmit = async () => {
    if (cart.length === 0) return;
    setIsSubmitting(true);

    try {
      // Then process all stock updates
      const requests = cart.map(async (item) => {
        if (item.canEdit) {
          await axios.put("/update-outlet-stock", {
            barcode: item.barcode,
            outlet: user.outlet,
            newStock: item.newStock,
            currentStockValueDP: item.newStock * item.editableDP,
            currentStockValueTP: item.newStock * item.editableTP,
            openingStockValueDP: item.newStock * item.editableDP,
            openingStockValueTP: item.newStock * item.editableTP,
          });

          await axios.post("/stock-transactions", {
            barcode: item.barcode,
            outlet: user.outlet,
            type: "opening",
            quantity: item.newStock,
            date: dayjs(selectedDate).format("YYYY-MM-DD HH:mm:ss"),
            asm: user.asm,
            rsm: user.rsm,
            zone: user.zone,
            user: user.name,
            userID: user._id,
            dp: item.editableDP,
            tp: item.editableTP,
            transfered_to: "",
            transfered_from: "",
          });
        }
      });

      await Promise.all(requests);
      toast.success("Opening stocks updated!");
      getStockValue(user.outlet);
      setCart([]);
      setSearch("");
      setSearchResults([]);
    } catch (err) {
      console.error("Bulk update error:", err);
      toast.error("Failed to update stocks.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StockOperationShell embedded={isAdminPanel}>
      <StockCard>
        <StockFormRow cols={1}>
          <StockInput
            label="Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={dayjs().format("YYYY-MM-DD")}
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
          { key: "opening", label: "Opening Stock", align: "center" },
          { key: "total", label: "Total", align: "center" },
          { key: "actions", label: "", align: "center" },
        ]}
      >
        {cart.map((item) => (
          <StockTableRow key={item.barcode}>
            <StockTableCell className="max-w-[180px] font-medium">
              {item.name}
            </StockTableCell>
            <StockTableCell align="center">
              <StockNumberInput
                type="number"
                value={item.newStock}
                onChange={(e) => updateStockValue(item.barcode, e.target.value)}
                disabled={!item.canEdit}
              />
            </StockTableCell>
            <StockTableCell align="center">{item.newStock} PCS</StockTableCell>
            <StockTableCell align="center">
              <StockDeleteButton onClick={() => removeFromCart(item.barcode)} />
            </StockTableCell>
          </StockTableRow>
        ))}
      </StockTable>

      <StockSubmitBar
        totalLabel="Total quantity"
        totalValue={`${cart.reduce((sum, item) => sum + item.newStock, 0)} PCS`}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </StockOperationShell>
  );
}