import { useState, useEffect, useCallback } from "react";
import { Link, useLocation, matchPath } from "react-router-dom";
import {
  Menu,
  X,
  Package,
  Users,
  Layers,
  ChevronDown,
  Grid,
  Box,
  PlusCircle,
  Edit3,
  Home,
  ShoppingCart,
  HelpCircle,
  Edit2Icon,
  SectionIcon,
} from "lucide-react";
import { BiCategoryAlt } from "react-icons/bi";
import { BsShop } from "react-icons/bs";
import { FaTrademark } from "react-icons/fa";

const AdminSidebar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("wms-user"));
  // Main layout shows Header on stock-movement routes; sit below it on mobile
  const mobileMenuTopClass =
    user &&
    (location.pathname.startsWith("/stock-movement") ||
      location.pathname === "/stock-movement-update")
      ? "top-16"
      : "top-4";

  // Auto-close only on small phones, not tablets.
  const closeSidebar = useCallback(() => {
    if (window.innerWidth < 640) {
      setIsOpen(false);
    }
  }, []);

  // Close sidebar when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isOpen && !event.target.closest(".sidebar-container")) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Close drawer on window resize if it becomes tablet/desktop view
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 640) {
        setIsOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleDropdown = (dropdownName) => {
    setActiveDropdown(activeDropdown === dropdownName ? null : dropdownName);
  };

  const isActive = (path, exact = true) => {
    return exact
      ? location.pathname === path
      : matchPath({ path: `${path}/*` }, location.pathname);
  };

  const navItems = [
    {
      name: "Manage Stock",
      path: "/admin/manage-stock",
      icon: <Layers size={20} />,
    },
    // {
    //   name: "Promotion Plan",
    //   path: "/admin/promotion",
    //   icon: <Gift size={20} />,
    // },
    // {
    //   name: "Accounts",
    //   path: "/admin/money-transaction",
    //   icon: <DollarSign size={20} />,
    // },
    // {
    //   name: "TA/DA Report",
    //   path: "/admin/tada",
    //   icon: <BiSolidReport size={20} />,
    // },
    // {
    //   name: "Salary Sheet",
    //   path: "/admin/salary",
    //   icon: <FileText size={20} />,
    // },
    // {
    //   name: "Order Requests",
    //   path: "/admin/order-requests",
    //   icon: <ListOrderedIcon size={20} />,
    // },
  ];

  const dropdowns = [
    {
      name: "dashboard",
      title: "Dashboard",
      icon: <Grid size={20} />,
      items: [
        { name: "WH DHASBOARD", path: "/admin", icon: <ShoppingCart size={16} /> },
        // {
        //   name: "Attendance",
        //   path: "https://rl.luvit.com.bd/admin-panel",
        //   icon: <Clock size={16} />,
        //   external: true,
        // },
      ],
    },
    // {
    //   name: "target",
    //   title: "Target",
    //   icon: <Target size={20} />,
    //   items: [
    //     {
    //       name: "Sale Target",
    //       path: "/admin/monthly-target",
    //       icon: <Target size={16} />,
    //     },
    //     {
    //       name: "Category Wise Target",
    //       path: "/admin/category-target",
    //       icon: <BiCategoryAlt size={16} />,
    //     },
    //     {
    //       name: "Brand Wise Target",
    //       path: "/admin/brand-target",
    //       icon: <Package size={16} />,
    //     },
    //   ],
    // },
    // In the dropdowns array, update the "create" and "alter" sections:
    {
      name: "create",
      title: "Create",
      icon: <PlusCircle size={20} />,
      items: [
        {
          name: "Product",
          path: "/admin/create-product",
          icon: <Package size={16} />,
        },
        {
          name: "Category",
          path: "/admin/create-category",
          icon: <BiCategoryAlt size={16} />,
        },
        {
          name: "Brand",
          path: "/admin/create-brand",
          icon: <FaTrademark size={16} />,
        },
        { name: "User", path: "/admin/create-user", icon: <Users size={16} /> },
        {
          name: "Outlet",
          path: "/admin/create-outlet",
          icon: <BsShop size={16} />,
        },
        // {
        //   name: "Price Level",
        //   path: "/admin/create-pricelevel",
        //   icon: <DollarSign size={16} />,
        // }, 
      ],
    },
    {
      name: "alter",
      title: "Alter",
      icon: <Edit3 size={20} />,
      items: [
        {
          name: "Products",
          path: "/admin/alter-products",
          icon: <Package size={16} />,
        },
        {
          name: "Category",
          path: "/admin/alter-categories",
          icon: <BiCategoryAlt size={16} />,
        },
        {
          name: "Brand",
          path: "/admin/alter-brands",
          icon: <FaTrademark size={16} />,
        },
        {
          name: "Users",
          path: "/admin/alter-users",
          icon: <Users size={16} />,
        },
        {
          name: "Outlets",
          path: "/admin/alter-outlets",
          icon: <BsShop size={16} />,
        },
        // {
        //   name: "Price Levels",
        //   path: "/admin/alter-pricelevels",
        //   icon: <DollarSign size={16} />,
        // },
      ],
    },
    // {
    //   name: "salesMovement",
    //   title: "Sales Movement",
    //   icon: <BarChart2 size={20} />,
    //   items: [
    //     {
    //       name: "User Wise",
    //       path: "/admin/sales-movement/dealer-wise",
    //       icon: <Users size={16} />,
    //     },
    //     {
    //       name: "Brand Wise",
    //       path: "/admin/sales-movement/brand-wise",
    //       icon: <Package size={16} />,
    //     },
    //     {
    //       name: "Product Wise",
    //       path: "/admin/sales-movement/product-wise",
    //       icon: <Box size={16} />,
    //     },
    //     {
    //       name: "Category Wise",
    //       path: "/admin/sales-movement/category-wise",
    //       icon: <BiCategoryAlt size={16} />,
    //     },
    //   ],
    // },
    {
      name: "stockMovement",
      title: "Stock Movement",
      icon: <Box size={20} />,
      items: [
        {
          name: "Warehouse Wise",
          path: "/stock-movement/dealer",
          icon: <Users size={16} />,
        },
        {
          name: "Department Wise",
          path: "/stock-movement/department",
          icon: <SectionIcon size={16} />,
        },
        {
          name: "Full Summary",
          path: "/stock-movement/group",
          icon: <BsShop size={16} />,
        },
        {
          name: "Stock Update",
          path: "/stock-movement-update",
          icon: <Edit2Icon size={16} />,
        },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`sm:hidden fixed ${mobileMenuTopClass} left-4 z-50 bg-gray-800 text-white p-2 rounded-md shadow-lg hover:bg-gray-700 transition-colors duration-200`}
        aria-label="Toggle menu"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Sidebar */}
      <div
        className={`fixed top-0 left-0 h-[100vh] w-72 shrink-0 border-r border-slate-700/70 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-slate-100 p-5 shadow-2xl shadow-slate-950/40 transform transition-transform duration-300 ease-in-out z-40
        ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } sm:translate-x-0 sm:sticky sm:top-0 sm:z-0`}
      >
        <div className="flex flex-col h-full">
          {/* Logo/Header */}
          <div className="mb-8">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Home size={24} className="text-blue-400" />
              <span>Admin Panel</span>
            </h2>
            <p className="mt-1 text-sm text-slate-400">Management Console</p>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto">
            <ul className="space-y-1">
              {/* Dropdown Menus */}
              {dropdowns.map((dropdown) => (
                <li key={dropdown.name}>
                  <button
                    className={`flex w-full items-center justify-between rounded-xl px-4 py-3 transition-all duration-200 ${
                      activeDropdown === dropdown.name ||
                      dropdown.items.some((item) => isActive(item.path))
                        ? "bg-slate-700/70 text-white shadow-sm ring-1 ring-slate-600/80"
                        : "text-slate-200 hover:bg-slate-700/60 hover:text-white"
                    }`}
                    onClick={() => toggleDropdown(dropdown.name)}
                  >
                    <span className="flex items-center gap-3">
                      {dropdown.icon}
                      {dropdown.title}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${
                        activeDropdown === dropdown.name ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {(activeDropdown === dropdown.name ||
                    dropdown.items.some((item) => isActive(item.path))) && (
                    <ul className="ml-8 mt-1 space-y-1 border-l border-slate-600/80 pl-3 py-1">
                      {dropdown.items.map((item) => (
                        <li key={item.path}>
                          {item.external ? (
                            <a
                              href={item.path}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 transition-colors duration-200 hover:bg-slate-700/60 hover:text-white"
                            >
                              {item.icon}
                              {item.name}
                            </a>
                          ) : (
                            <Link
                              to={item.path}
                              onClick={closeSidebar}
                              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors duration-200 ${
                                isActive(item.path)
                                  ? "bg-slate-700/60 font-medium text-blue-300"
                                  : "text-slate-300 hover:bg-slate-700/60 hover:text-white"
                              }`}
                            >
                              {item.icon}
                              {item.name}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}

              {/* Static Navigation Items */}
              {navItems.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={closeSidebar}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
                      isActive(item.path, true)
                        ? "bg-blue-900/25 text-blue-300 ring-1 ring-blue-500/30"
                        : "text-slate-200 hover:bg-slate-700/60 hover:text-white"
                    }`}
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Bottom Section */}
          <div className="mt-auto border-t border-slate-700/80 pt-4">
            {/* <Link
              to="/admin"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-slate-200 transition-colors duration-200 hover:bg-slate-700/60 hover:text-white"
            >
              <Settings size={20} />
              <span>Settings</span>
            </Link> */}
            <Link
              to="/admin"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-slate-200 transition-colors duration-200 hover:bg-slate-700/60 hover:text-white"
            >
              <HelpCircle size={20} />
              <span>Help & Support</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 sm:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
};

export default AdminSidebar;
