import { useState, useEffect } from "react";
import axios from "axios";
import { Edit3, BadgeDollarSign, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import AdminSidebar from "../../Component/AdminSidebar";

const AlterBrandsPage = () => {
  const [brands, setBrands] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editedName, setEditedName] = useState("");
  const [loading, setLoading] = useState(false);
  const [updatingProducts, setUpdatingProducts] = useState(false);

  const fetchBrands = async () => {
    try {
      setLoading(true);
      const response = await axios.get("/all-brands");
      setBrands(response.data);
    } catch (error) {
      console.error("Error fetching brands:", error);
      toast.error("Failed to load brands");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (id, oldName) => {
    if (!editedName.trim()) {
      toast.error("Brand name cannot be empty");
      return;
    }

    if (editedName === oldName) {
      setEditingId(null);
      return;
    }

    try {
      setLoading(true);
      setUpdatingProducts(true);

      // 1. First update the brand name
      await axios.put(`/brands/${id}`, {
        name: editedName,
      });

      // 2. Then update all products with this brand
      await axios.put("/update-products-brand", {
        oldBrand: oldName,
        newBrand: editedName,
      });

      toast.success("Brand and related products updated successfully!");
      setEditingId(null);
      fetchBrands();
    } catch (error) {
      console.error("Error updating brand:", error);
      toast.error(error.response?.data?.error || "Failed to update brand");
    } finally {
      setLoading(false);
      setUpdatingProducts(false);
    }
  };

  useEffect(() => {
    fetchBrands();
  }, []);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto max-w-[1200px]">
          <header className="mb-6 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
              <BadgeDollarSign className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Alter Brands
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Update brand names and sync related products automatically.
              </p>
            </div>
          </header>

          <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm md:p-6">
          {loading && !updatingProducts ? (
            <div className="flex items-center justify-center gap-2 py-16 text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              Loading brands...
            </div>
          ) : brands.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No brands found
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="border-b border-slate-200 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Brand Name
                    </th>
                    <th className="border-b border-slate-200 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {brands.map((brand) => (
                    <tr key={brand._id} className="hover:bg-slate-50/70">
                      <td className="border-b border-slate-100 px-4 py-3">
                        {editingId === brand._id ? (
                          <input
                            type="text"
                            value={editedName}
                            onChange={(e) => setEditedName(e.target.value)}
                            className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                            disabled={updatingProducts}
                          />
                        ) : (
                          <span className="text-sm font-medium text-slate-800">
                            {brand.name}
                          </span>
                        )}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3">
                        {editingId === brand._id ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleUpdate(brand._id, brand.name)}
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
                              setEditingId(brand._id);
                              setEditedName(brand.name);
                            }}
                            className="rounded-lg p-1.5 text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                            disabled={updatingProducts}
                            title="Edit brand"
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
              Updating products with new brand name...
            </div>
          )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default AlterBrandsPage;
