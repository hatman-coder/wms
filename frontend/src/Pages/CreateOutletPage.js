import { useState } from "react";
import axios from "axios";
import { PlusCircle, Upload } from "lucide-react";
import toast from "react-hot-toast";
import AdminSidebar from "../Component/AdminSidebar";

const CreateOutletPage = () => {
  const [newOutlet, setNewOutlet] = useState({
    name: "",
    proprietorName: "",
    address: "",
    contactNumber: "",
    nidNumber: "",
    binNumber: "",
    tinNumber: "",
    attachment: "",
  });
  const [loading, setLoading] = useState(false);
  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20";

  const handleImageUpload = async (file, fieldName) => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", "ebay-memo");

      const response = await axios.post(
        "https://api.cloudinary.com/v1_1/dodxop7lz/image/upload",
        formData
      );

      setNewOutlet((prev) => ({
        ...prev,
        [fieldName]: response.data.secure_url,
      }));
      toast.success("Image uploaded successfully");
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("Failed to upload image");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newOutlet.name.trim()) {
      toast.error("Outlet name cannot be empty");
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(
        "/add-new-outlet",
        newOutlet
      );

      toast.success(response.data.message || "Outlet created successfully!");
      setNewOutlet({
        name: "",
        proprietorName: "",
        address: "",
        contactNumber: "",
        nidNumber: "",
        binNumber: "",
        tinNumber: "",
        attachment: "",
      });
    } catch (error) {
      console.error("Error creating outlet:", error);
      toast.error(error.response?.data?.message || "Failed to create outlet");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-hidden p-4 md:p-8 lg:p-10">
        <div className="mx-auto w-full max-w-5xl">
          <header className="mb-8 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
              <PlusCircle size={22} />
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Create New Outlet
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">
                Add a new outlet with legal and contact details. Required fields
                help keep billing and reporting clean.
              </p>
            </div>
          </header>

          <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-sm backdrop-blur-sm md:p-8">
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Outlet Name *
                </label>
                <input
                  type="text"
                  value={newOutlet.name}
                  onChange={(e) =>
                    setNewOutlet({ ...newOutlet, name: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Enter outlet name"
                  required
                />
              </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Proprietor Name *
                </label>
                <input
                  type="text"
                  value={newOutlet.proprietorName}
                  onChange={(e) =>
                    setNewOutlet({
                      ...newOutlet,
                      proprietorName: e.target.value,
                    })
                  }
                  className={inputClass}
                  placeholder="Enter proprietor name"
                  required
                />
              </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Address *
                </label>
                <textarea
                  value={newOutlet.address}
                  onChange={(e) =>
                    setNewOutlet({ ...newOutlet, address: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Enter full address"
                  rows={3}
                  required
                />
              </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Contact Number *
                </label>
                <input
                  type="tel"
                  value={newOutlet.contactNumber}
                  onChange={(e) =>
                    setNewOutlet({
                      ...newOutlet,
                      contactNumber: e.target.value,
                    })
                  }
                  className={inputClass}
                  placeholder="Enter contact number"
                  required
                />
              </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  NID Number *
                </label>
                <input
                  type="text"
                  value={newOutlet.nidNumber}
                  onChange={(e) =>
                    setNewOutlet({ ...newOutlet, nidNumber: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Enter NID number"
                  required
                />
              </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  BIN Number
                </label>
                <input
                  type="text"
                  value={newOutlet.binNumber}
                  onChange={(e) =>
                    setNewOutlet({ ...newOutlet, binNumber: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Enter BIN number"
                />
              </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  TIN Number
                </label>
                <input
                  type="text"
                  value={newOutlet.tinNumber}
                  onChange={(e) =>
                    setNewOutlet({ ...newOutlet, tinNumber: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Enter TIN number"
                />
              </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Attachment
                </label>
                <input
                  type="file"
                  onChange={(e) =>
                    handleImageUpload(e.target.files[0], "attachment")
                  }
                  className="hidden"
                  id="attachment"
                />
                <label
                  htmlFor="attachment"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <Upload size={16} />
                  {newOutlet.attachment ? "Change Image" : "Upload Attachment"}
                </label>
                {newOutlet.attachment && (
                  <div className="mt-2">
                    <img
                      src={newOutlet.attachment}
                      alt="Attachment "
                      className="h-20 rounded-lg border border-slate-200"
                    />
                  </div>
                )}
              </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlusCircle size={18} />
                {loading ? "Creating..." : "Create Outlet"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
};

export default CreateOutletPage;
