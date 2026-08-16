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
  StockImportToolbar,
  StockProductSearch,
  StockTable,
  StockTableRow,
  StockTableCell,
  StockNumberInput,
  StockDeleteButton,
  StockSubmitBar,
} from "../Component/StockOperation/ui";

export default function Return({
  user,
  stock,
  setStock,
  getStockValue,
  allProducts,
}) {
  const [search, setSearch] = useState("");
  const [searchType, setSearchType] = useState("name");
  const [cart, setCart] = useState([]);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [partyName, setPartyName] = useState("");
  const [route, setRoute] = useState("");
  const [memo, setMemo] = useState(""); // Changed from menu to memo for consistency
  const [searchResults, setSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [importFile, setImportFile] = useState(null);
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

  const handleSearch = async (query) => {
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }

    setSearch(query);
    if (query.length > 2) {
      setIsLoading(true);
      try {
        const response = await axios.get(
          "/search-product",
          {
            params: { search: query, type: searchType },
          }
        );
        setSearchResults(response.data);
      } catch (error) {
        console.error("Error fetching search results:", error);
        toast.error("Failed to search products");
      } finally {
        setIsLoading(false);
      }
    } else {
      setSearchResults([]);
    }
  };

  const addToCart = async (product) => {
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

      const existingItem = cart.find(
        (item) => item._id === productWithStock._id
      );

      if (existingItem) {
        setCart(
          cart.map((item) =>
            item._id === productWithStock._id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        );
      } else {
        setCart([...cart, productWithStock]);
      }
    } catch (error) {
      console.error("Error fetching outlet stock:", error);
      toast.error("Failed to fetch stock. Please try again.");
    }
    setSearch("");
    setSearchResults([]);
  };

  const updateQuantity = (id, newQuantity) => {
    const item = cart.find((item) => item._id === id);
    if (!item) return;

    const parsedQuantity = parseInt(newQuantity);
    if (isNaN(parsedQuantity) || parsedQuantity < 1) return;

    setCart(
      cart.map((item) =>
        item._id === id ? { ...item, quantity: parsedQuantity } : item
      )
    );
  };

  const removeFromCart = (id) => {
    setCart(cart.filter((item) => item._id !== id));
  };

  const handleFileUpload = (e) => {
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      e.target.value = "";
      return;
    }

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
          const workbook = XLSX.read(data, {
            type: "array",
            cellDates: true,
            dateNF: "yyyy-mm-dd",
          });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(firstSheet, { raw: false });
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
    const groups = new Map();
    let errorCount = 0;

    try {
      for (const row of data) {
        const invoice = row["Invoice No"]?.toString().trim();
        if (!invoice) continue;

        const dateStr = row["Date"];
        const date = dateStr
          ? dayjs(String(dateStr), "YYYY-MM-DD").isValid()
            ? dayjs(String(dateStr), "YYYY-MM-DD").format("YYYY-MM-DD")
            : null
          : null;

        const party = row["Party Name"]?.toString().trim();
        const productName = row["Product Name"];
        const quantity = parseInt(row["Quantity"] || 0);

        if (!productName || quantity <= 0) {
          errorCount++;
          continue;
        }

        if (!groups.has(invoice)) {
          groups.set(invoice, { date, party, items: [] });
        }

        groups.get(invoice).items.push({ productName, quantity });
      }

      let submitted = 0;

      for (const [invoice, { date, party, items }] of groups) {
        if (!date || !party || items.length === 0) continue;

        let cartItems = [];

        for (const { productName, quantity } of items) {
          try {
            let product;
            if (isAdminPanel) {
              product = allProducts.find((p) => p.name === productName);
            } else {
              const productResponse = await axios.get(
                "/search-product",
                {
                  params: {
                    search: productName,
                    type: "name",
                  },
                }
              );
              product = productResponse.data[0];
            }

            if (!product) {
              toast.error(
                `Product not found: ${productName} for invoice ${invoice}`
              );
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

            cartItems.push({
              barcode: product.barcode,
              quantity,
              currentStock: outletStock,
              dp: currentDP,
              tp: currentTP,
            });
          } catch (error) {
            console.error(
              `Error processing product ${productName} for invoice ${invoice}:`,
              error
            );
            errorCount++;
          }
        }

        if (cartItems.length === 0) continue;

        const requestData = {
          type: "return",
          invoiceNo: invoice,
          partyName: party,
          outlet: isWarehouseUser ? selectedOutlet : user.outlet,
          asm: user.asm,
          rsm: user.rsm,
          som: user.som,
          zone: user.zone,
          user: user.name,
          userID: user._id,
          date: date
            ? dayjs(date).format("YYYY-MM-DD HH:mm:ss")
            : dayjs().format("YYYY-MM-DD HH:mm:ss"),
          route: "",
          memo: "",
          items: cartItems,
        };

        try {
          const response = await axios.post(
            "/primary-request",
            requestData
          );
          if (response.data.success) {
            submitted++;
          } else {
            toast.error(`Failed to submit invoice ${invoice}`);
          }
        } catch (err) {
          toast.error(`Error submitting invoice ${invoice}: ${err.message}`);
        }
      }

      toast.success(`Submitted ${submitted} requests successfully`);
      if (errorCount > 0) {
        toast.warn(`${errorCount} rows/products skipped`);
      }

      // Set invoice and party name from the first valid group
      const firstGroup = groups.entries().next().value;
      if (firstGroup) {
        const [invoice, { party }] = firstGroup;
        setInvoiceNo(invoice);
        setPartyName(party);
        setIsInvoiceFromExcel(true);
        setIsPartyFromExcel(true);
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
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }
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
        productsToExport = [
          {
            Date: "",
            "Invoice No": "",
            "Party Name": "",
            "Product Name": "",
            Quantity: "",
          },
          ...allProducts.map((product) => ({
            Date: "",
            "Invoice No": "",
            "Party Name": "",
            "Product Name": product.name,
            Quantity: "0",
          })),
        ];
      } else {
        productsToExport = [
          {
            Date: "",
            "Invoice No": "",
            "Party Name": "",
            "Product Name": "",
            Quantity: "",
          },
          {
            Date: "",
            "Invoice No": "",
            "Party Name": "",
            "Product Name": "Sample Product",
            Quantity: "0",
          },
          {
            Date: "",
            "Invoice No": "",
            "Party Name": "",
            "Product Name": "Another Product",
            Quantity: "0",
          },
        ];
      }

      const worksheet = XLSX.utils.json_to_sheet(productsToExport);
      const wscols = [
        { wch: 20 }, // Date
        { wch: 20 }, // Invoice No
        { wch: 30 }, // Party Name
        { wch: 40 }, // Product Name
        { wch: 18 }, // Quantity
      ];
      worksheet["!cols"] = wscols;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Return_Sales");
      XLSX.writeFile(workbook, "Return_Sales_Template.xlsx");
    } catch (error) {
      console.error("Error generating template:", error);
      toast.error("Failed to generate template");
    }
  };

  const handleSubmit = async () => {
    if (cart.length === 0) {
      toast.error("No item selected");
      return;
    }
    if (!invoiceNo || !partyName) {
      toast.error("Please provide Invoice no. and party name");
      return;
    }
    if (isWarehouseUser && !selectedOutlet) {
      toast.error("Please select an outlet first");
      return;
    }
    setIsSubmitting(true);

    try {
      const outletToUse = isWarehouseUser ? selectedOutlet : user.outlet;

      const requestData = {
        type: "return",
        invoiceNo: invoiceNo,
        partyName: partyName,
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
        items: cart.map((item) => ({
          barcode: item.barcode,
          quantity: item.quantity,
          currentStock: item.stock,
          dp: item.currentDP,
          tp: item.currentTP,
        })),
      };

      const response = await axios.post(
        "/primary-request",
        requestData
      );

      if (response.data.success) {
        toast.success("Return request submitted for verification!");
        setCart([]);
        setSearch("");
        setSearchResults([]);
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

      <StockImportToolbar
        onDownloadTemplate={downloadDemoFile}
        onFileChange={handleFileUpload}
        onBulkImport={handleBulkImport}
        importLoading={importLoading}
        importFile={importFile}
        bulkLabel="Import & Submit"
        disabled={isWarehouseUser && !selectedOutlet}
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
        {cart.map((item) => (
          <StockTableRow key={item._id}>
            <StockTableCell className="max-w-[180px] font-medium">{item.name}</StockTableCell>
            <StockTableCell align="center">{item.stock}</StockTableCell>
            <StockTableCell align="center">
              <StockNumberInput
                type="number"
                min="1"
                value={item.quantity}
                onChange={(e) => updateQuantity(item._id, e.target.value)}
              />
            </StockTableCell>
            <StockTableCell align="center">
              <StockDeleteButton onClick={() => removeFromCart(item._id)} />
            </StockTableCell>
          </StockTableRow>
        ))}
      </StockTable>

      <StockSubmitBar
        totalLabel="Total quantity"
        totalValue={`${cart.reduce((sum, item) => sum + item.quantity, 0)} PCS`}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        disabled={isWarehouseUser && !selectedOutlet}
      />
    </StockOperationShell>
  );
}