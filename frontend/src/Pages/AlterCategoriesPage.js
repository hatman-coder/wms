import { useState, useEffect } from "react";
import axios from "axios";
import { Edit3, Shapes, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import AdminSidebar from "../Component/AdminSidebar";

const AlterCategoriesPage = () => {
  const [categories, setCategories] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editedName, setEditedName] = useState("");
  const [loading, setLoading] = useState(false);
  const [updatingProducts, setUpdatingProducts] = useState(false);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        "/all-category"
      );
      setCategories(response.data);
    } catch (error) {
      console.error("Error fetching categories:", error);
      toast.error("Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (id, oldName) => {
    if (!editedName.trim()) {
      toast.error("Category name cannot be empty");
      return;
    }

    if (editedName === oldName) {
      setEditingId(null);
      return;
    }

    try {
      setLoading(true);
      setUpdatingProducts(true);

      // 1. First update the category name
      await axios.put(`/categories/${id}`, {
        name: editedName,
      });

      // 2. Then update all products with this category
      await axios.put("/update-products-category", {
        oldCategory: oldName,
        newCategory: editedName,
      });

      toast.success("Category and related products updated successfully!");
      setEditingId(null);
      fetchCategories();
    } catch (error) {
      console.error("Error updating category:", error);
      toast.error(error.response?.data?.error || "Failed to update category");
    } finally {
      setLoading(false);
      setUpdatingProducts(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto max-w-[1200px]">
          <header className="mb-6 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
              <Shapes className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Alter Categories
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Rename categories and sync the update to all related products.
              </p>
            </div>
          </header>

          <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm md:p-6">
          {loading && !updatingProducts ? (
            <div className="flex items-center justify-center gap-2 py-16 text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              Loading categories...
            </div>
          ) : categories.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No categories found
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="border-b border-slate-200 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Category Name
                    </th>
                    <th className="border-b border-slate-200 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {categories.map((category) => (
                    <tr key={category._id} className="hover:bg-slate-50/70">
                      <td className="border-b border-slate-100 px-4 py-3">
                        {editingId === category._id ? (
                          <input
                            type="text"
                            value={editedName}
                            onChange={(e) => setEditedName(e.target.value)}
                            className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                            disabled={updatingProducts}
                          />
                        ) : (
                          <span className="text-sm font-medium text-slate-800">
                            {category.name}
                          </span>
                        )}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3">
                        {editingId === category._id ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() =>
                                handleUpdate(category._id, category.name)
                              }
                              disabled={updatingProducts}
                              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                                updatingProducts
                                  ? "cursor-not-allowed bg-slate-300 text-slate-500"
                                  : "bg-emerald-600 text-white hover:bg-emerald-700"
                              }`}
                            >
                              {updatingProducts ? "Updating..." : "Save"}
                            </button>
                            <button
                              onClick={() => {
                                setEditingId(null);
                                setEditedName("");
                              }}
                              disabled={updatingProducts}
                              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingId(category._id);
                              setEditedName(category.name);
                            }}
                            className="rounded-lg p-1.5 text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                            disabled={updatingProducts}
                            title="Edit category"
                          >
                            <Edit3 size={18} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {updatingProducts && (
            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
              Updating products with new category name...
            </div>
          )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default AlterCategoriesPage;
