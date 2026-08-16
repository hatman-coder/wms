import React, { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import axios, { API_BASE } from "../api/setupAxios";
import {
  User,
  Camera,
  LogOut,
  Loader2,
  Shield,
  Building2,
  Phone,
  BadgeCheck,
} from "lucide-react";

const Profile = () => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("wms-user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!user) {
      navigate("/login");
    }
  }, [user, navigate]);

  const persistUser = (next) => {
    setUser(next);
    localStorage.setItem("wms-user", JSON.stringify(next));
  };

  const uploadProfilePhoto = async (file) => {
    if (!file || !file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be 8MB or smaller.");
      return;
    }

    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const { data } = await axios.post("/api/upload-image", formData);
      const avatarUrl = data.secure_url;

      await axios.put(`/updateUser/${String(user._id)}`, { avatarUrl });

      persistUser({ ...user, avatarUrl });
      toast.success("Profile photo updated");
    } catch (error) {
      console.error("Photo upload:", error);
      if (axios.isAxiosError(error)) {
        const d = error.response?.data;
        const msg =
          d?.message ||
          d?.error?.message ||
          (typeof d?.error === "string" ? d.error : null) ||
          error.message;
        toast.error(`Upload (${error.response?.status || "?"}): ${msg}`);
      } else {
        toast.error(error.message || "Could not update photo");
      }
    } finally {
      setPhotoUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSavePassword = async () => {
    if (!newPassword.trim()) {
      toast.error("Enter a new password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (newPassword.length < 4) {
      toast.error("Password must be at least 4 characters.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await axios.put(`/updateUser/${String(user._id)}`, {
        password: newPassword,
      });

      toast.success(data.message || "Password updated");
      setNewPassword("");
      setConfirmPassword("");
      persistUser({ ...user, password: undefined });
    } catch (error) {
      console.error("Password update:", error);
      toast.error(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("wms-user");
    navigate("/login");
  };

  if (!user) {
    return null;
  }

  const avatarSrc = user.avatarUrl || user.imageUrl || "";
  const displayOutlet =
    user.outlet != null && user.outlet !== ""
      ? String(user.outlet)
      : "—";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-white to-slate-50 px-4 pb-16 pt-8 sm:px-6">
      <div className="mx-auto w-full max-w-lg">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/50">
          <div className="relative h-32 bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900">
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 20% 20%, white 0%, transparent 45%), radial-gradient(circle at 80% 60%, white 0%, transparent 40%)",
              }}
            />
          </div>

          <div className="relative px-6 pb-8 pt-0">
            <div className="-mt-16 flex flex-col items-center">
              <div className="relative">
                <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-slate-100 shadow-lg ring-1 ring-slate-200/80">
                  {photoUploading ? (
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                  ) : avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User
                      className="h-14 w-14 text-slate-300"
                      strokeWidth={1.25}
                    />
                  )}
                </div>
                <button
                  type="button"
                  disabled={photoUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow-md transition hover:bg-indigo-700 disabled:opacity-60"
                  title="Change photo"
                  aria-label="Change profile photo"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadProfilePhoto(f);
                  }}
                />
              </div>

              <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight text-slate-900">
                {user.name || "User"}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <BadgeCheck className="h-4 w-4 shrink-0 text-indigo-500" />
                {user.role || "—"}
              </p>
            </div>

            <dl className="mt-8 space-y-4">
              <div className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Phone
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {user.number != null ? String(user.number) : "—"}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3">
                <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Warehouse / outlet
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {displayOutlet}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-8 border-t border-slate-100 pt-8">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Shield className="h-4 w-4 text-indigo-600" />
                Change password
              </h2>
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="new-password"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    New password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-password"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSavePassword}
                  disabled={loading}
                  className="mt-2 w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Saving…" : "Update password"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
