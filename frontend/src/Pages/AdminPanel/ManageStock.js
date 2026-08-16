import React, { useEffect, useState } from "react";
import axios from "axios";
import AdminSidebar from "../../Component/AdminSidebar";
import {
  FiUser,
  FiLoader,
  FiPackage,
  FiTrendingUp,
  FiTrendingDown,
  FiRefreshCw,
  FiRepeat,
  FiLayers,
  FiCornerUpLeft,
} from "react-icons/fi";
import OpeningStock from "../OpeningStock";
import Primary from "../Primary";
import Secondary from "../Secondary";
import OfficeReturn from "../OfficeReturn";
import MarketReturn from "../MarketReturn";
import TransferProduct from "../TransferProduct";
import Return from "../Return";
import StockInOut from "../StockInOut";

const OPERATIONS = [
  { id: "opening", label: "Opening Stock", icon: FiLayers },
  { id: "primary", label: "Stock In", icon: FiTrendingUp },
  { id: "secondary", label: "Stock Out", icon: FiTrendingDown },
  { id: "officeReturn", label: "Stock Transfer", icon: FiRefreshCw },
  { id: "return", label: "Return", icon: FiCornerUpLeft },
  { id: "conversion", label: "Conversion", icon: FiRepeat },
  { id: "stockinout", label: "Stock In/Out", icon: FiPackage },
  { id: "ssd", label: "SSD", icon: FiTrendingDown },
];

const ManageStock = () => {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedTab, setSelectedTab] = useState("");
  const [stock, setStock] = useState(0);
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);

  useEffect(() => {
    fetchUsers();
    fetchAllProducts();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get("/getAllUser");
      setUsers(response.data);
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllProducts = async () => {
    try {
      setProductsLoading(true);
      const response = await axios.get("/all-products");
      setProducts(response.data);
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedUser?.outlet) {
      getStockValue(selectedUser.outlet);
    }
  }, [selectedUser]);

  const getStockValue = async (outletName) => {
    try {
      const encodedOutletName = encodeURIComponent(outletName);
      const response = await axios.get(`/api/stock-value/${encodedOutletName}`);
      setStock({
        dp: response.data.totalCurrentDP,
        tp: response.data.totalCurrentTP,
      });
    } catch (error) {
      console.error("Error fetching stock data:", error);
    }
  };

  const activeOperation = OPERATIONS.find((op) => op.id === selectedTab);

  const renderContent = () => {
    if (!selectedUser) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-16 text-center">
          <FiUser className="mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">Select a user to begin</p>
          <p className="mt-1 text-xs text-slate-400">
            Choose a warehouse user above, then pick a stock operation.
          </p>
        </div>
      );
    }

    if (productsLoading) {
      return (
        <div className="flex flex-col items-center justify-center py-16">
          <FiLoader className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="mt-3 text-sm text-slate-500">Loading product catalog...</p>
        </div>
      );
    }

    const commonProps = {
      user: selectedUser,
      stock,
      setStock,
      getStockValue,
      allProducts: products,
    };

    switch (selectedTab) {
      case "opening":
        return <OpeningStock {...commonProps} />;
      case "primary":
        return <Primary {...commonProps} />;
      case "secondary":
        return <Secondary {...commonProps} />;
      case "ssd":
        return <Secondary {...commonProps} />;
      case "officeReturn":
        return <OfficeReturn {...commonProps} />;
      case "marketReturn":
        return <MarketReturn {...commonProps} />;
      case "return":
        return <Return {...commonProps} />;
      case "conversion":
        return <TransferProduct {...commonProps} />;
      case "stockinout":
        return <StockInOut {...commonProps} />;
      default:
        return (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-16 text-center">
            <FiPackage className="mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">Pick an operation</p>
            <p className="mt-1 text-xs text-slate-400">
              Select one of the stock operations above to open the form.
            </p>
          </div>
        );
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />

      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto max-w-[1400px] space-y-6">
          <header className="flex items-start gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Manage Stock
              </h1>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                Select a user and stock operation to create accurate stock movements from one place.
              </p>
            </div>
          </header>

          <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm md:p-6">
            <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-6">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Select User
                </label>
                <div className="relative">
                  <FiUser className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    value={selectedUser ? selectedUser._id : ""}
                    onChange={(e) => {
                      const userId = e.target.value;
                      const user = users.find((u) => u._id === userId);
                      setSelectedUser(user || null);
                      setSelectedTab("");
                    }}
                    className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">Choose a user...</option>
                    {users
                      .filter((u) => u.role !== "ADMIN")
                      .map((user) => (
                        <option key={user._id} value={user._id}>
                          {user.outlet} ({user.name}) — {user.role}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {selectedUser && (
                <div className="lg:col-span-6">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Selected outlet
                  </p>
                  <div className="flex h-[42px] items-center rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 text-sm font-medium text-indigo-900">
                    {selectedUser.outlet}
                    <span className="ml-2 text-indigo-600/70">· {selectedUser.name}</span>
                  </div>
                </div>
              )}
            </div>

            {loading && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600">
                <FiLoader className="h-4 w-4 animate-spin text-indigo-600" />
                Loading users...
              </div>
            )}
          </section>

          {selectedUser && (
            <>
              <section className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Total DP Stock Value
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900">
                    {Number(stock?.dp || 0).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Total TP Stock Value
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900">
                    {Number(stock?.tp || 0).toLocaleString()}
                  </p>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm md:p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Stock operation
                </p>
                <div className="flex flex-wrap gap-2">
                  {OPERATIONS.map(({ id, label, icon: Icon }) => {
                    const active = selectedTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedTab(id)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                          active
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-500/25"
                            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-col gap-1 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-indigo-50/40 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
                  <FiPackage className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Operation Details</h2>
                  <p className="text-xs text-slate-500">
                    {activeOperation
                      ? activeOperation.label
                      : selectedUser
                        ? "Choose an operation above"
                        : "Waiting for user selection"}
                  </p>
                </div>
              </div>
              {activeOperation && selectedUser && (
                <span className="inline-flex w-fit items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                  {activeOperation.label}
                </span>
              )}
            </div>

            <div className="p-4 md:p-6 lg:p-8">{renderContent()}</div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default ManageStock;
