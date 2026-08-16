import { useEffect, useState } from "react";
import axios from "axios";
import { Pencil, X, ChevronDown, Calendar, Loader, Users } from "lucide-react";
import toast from "react-hot-toast";
import AdminSidebar from "../Component/AdminSidebar";

const AlterUsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [dropdownData] = useState({
    roles: ["WH", "ASM", "RSM", "SOM", "ADMIN"],
    pricelabel: [],
    groups: ["AMD","GVI","RL"],
    zones: ["WH"],
    outlets: ["Redline Depot", "Northstar Hub", "Green Valley Hub"],
    asms: [],
    rsms: [],
    soms: [],
    nidTypes: ["NID", "BC"],
    bloodGroups: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    maritalStatuses: ["Single", "Married", "Divorced", "Widowed"],
    educationalQualifications: [
      "SSC",
      "HSC",
      "Diploma",
      "Bachelor",
      "Master",
      "PhD",
    ],
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await axios.get("/getAllUser");
      setUsers(response.data);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Failed to load users.");
    } finally {
      setLoading(false);
    }
  };
  // const fetchDropdownData = async () => {
  //   try {
  //     const groups = await axios.get(
  //       "/get-user-field-values?field=group"
  //     );
  //     const zones = await axios.get(
  //       "/get-user-field-values?field=zone"
  //     );
  //     const outlets = await axios.get("/get-outlets");
  //     const asms = await axios.get(
  //       "/get-user-field-values?field=asm"
  //     );
  //     const rsms = await axios.get(
  //       "/get-user-field-values?field=rsm"
  //     );
  //     const soms = await axios.get(
  //       "/get-user-field-values?field=som"
  //     );
  //     await fetchPriceLevels(); // Add this line

  //     setDropdownData((prev) => ({
  //       ...prev,
  //       groups: groups.data,
  //       zones: zones.data,
  //       outlets: outlets.data,
  //       asms: asms.data,
  //       rsms: rsms.data,
  //       soms: soms.data,
  //     }));
  //   } catch (error) {
  //     console.error("Error fetching dropdown data:", error);
  //   }
  // };

  useEffect(() => {
    fetchUsers();
    // fetchDropdownData();
  }, []);

  const handleInputChange = (e, field) => {
    setEditingUser({ ...editingUser, [field]: e.target.value });
  };
  const handleUpdateUser = async () => {
    try {
      setLoading(true);
      await axios.put(
        `/updateUser/${editingUser._id}`,
        editingUser
      );
      toast.success("User updated successfully!");
      setEditingUser(null);
      fetchUsers();
    } catch (error) {
      console.error("Error updating user:", error);
      toast.error(error.response?.data?.message || "Failed to update user.");
    } finally {
      setLoading(false);
    }
  };

  // Helper component for dropdown fields
  const DropdownField = ({ label, field, options }) => (
    <div className="mb-4">
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <div className="relative">
        <select
          value={editingUser[field] || ""}
          onChange={(e) => handleInputChange(e, field)}
          className="h-[42px] w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/50 px-3 pr-9 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Select {label}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
    </div>
  );

  // Helper component for date fields
  const DateField = ({ label, field }) => (
    <div className="mb-4">
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <div className="relative">
        <input
          type="date"
          value={editingUser[field] || ""}
          onChange={(e) => handleInputChange(e, field)}
          className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
        />
        <Calendar className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-auto p-4 md:p-8 lg:p-10">
        <div className="mx-auto max-w-[1400px]">
          <header className="mb-6 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Alter Users
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review and update account, personal, and employment details.
              </p>
            </div>
          </header>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm">
            {loading && !editingUser ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
              </div>
            ) : users.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No users found</p>
            ) : (
              <table className="w-full border-collapse">
                <thead className="bg-slate-50">
                  <tr className="text-left">
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Name</th>
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Phone</th>
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Password</th>
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Role</th>
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Outlet</th>
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                    <th className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user._id} className="hover:bg-slate-50/70">
                      <td className="p-3 border-b border-slate-100">{user.name}</td>
                      <td className="p-3 border-b border-slate-100">{user.number}</td>
                      <td className="p-3 border-b border-slate-100">{user.password}</td>
                      <td className="p-3 border-b border-slate-100">{user.role}</td>
                      <td className="p-3 border-b border-slate-100">{user.outlet || "-"}</td>
                      <td className="p-3 border-b border-slate-100">
                        <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">
                          Active
                        </span>
                      </td>
                      <td className="p-3 border-b border-slate-100">
                        <button
                          onClick={() => setEditingUser(user)}
                          className="rounded-lg p-1 text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                          title="Edit"
                        >
                          <Pencil size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Pencil size={20} /> Edit User
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h4 className="font-medium text-gray-800 border-b pb-2">
                  Basic Information
                </h4>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={editingUser.name}
                    onChange={(e) => handleInputChange(e, "name")}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={editingUser.number}
                    onChange={(e) => handleInputChange(e, "number")}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password *
                  </label>
                  <input
                    type="text"
                    value={editingUser.password}
                    onChange={(e) => handleInputChange(e, "password")}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <DropdownField
                  label="Role *"
                  field="role"
                  options={dropdownData.roles}
                />

                <DropdownField
                  label="Group"
                  field="group"
                  options={dropdownData.groups}
                />

                <DropdownField
                  label="Zone"
                  field="zone"
                  options={dropdownData.zones}
                />

                <DropdownField
                  label="Outlet"
                  field="outlet"
                  options={dropdownData.outlets}
                />

                <DropdownField
                  label="Pricelabel"
                  field="pricelabel"
                  options={dropdownData.pricelabel}
                />

                <DropdownField
                  label="ASM"
                  field="asm"
                  options={dropdownData.asms}
                />

                <DropdownField
                  label="RSM"
                  field="rsm"
                  options={dropdownData.rsms}
                />

                <DropdownField
                  label="SOM"
                  field="som"
                  options={dropdownData.soms}
                />
              </div>

              {/* Personal & Other Information */}
              <div className="space-y-4">
                <h4 className="font-medium text-gray-800 border-b pb-2">
                  Personal Details
                </h4>

                <DropdownField
                  label="NID/BC Type"
                  field="nidType"
                  options={dropdownData.nidTypes}
                />

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    NID Number
                  </label>
                  <input
                    type="text"
                    value={editingUser.nidNumber || ""}
                    onChange={(e) => handleInputChange(e, "nidNumber")}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <DateField label="Date of Birth" field="dateOfBirth" />

                <DropdownField
                  label="Blood Group"
                  field="bloodGroup"
                  options={dropdownData.bloodGroups}
                />

                <DropdownField
                  label="Marital Status"
                  field="maritalStatus"
                  options={dropdownData.maritalStatuses}
                />

                {editingUser.maritalStatus === "Married" && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Spouse Name
                      </label>
                      <input
                        type="text"
                        value={editingUser.spouseName || ""}
                        onChange={(e) => handleInputChange(e, "spouseName")}
                        className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>

                    <DateField label="Marriage Date" field="marriageDate" />
                  </>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Present Address
                  </label>
                  <textarea
                    value={editingUser.presentAddress || ""}
                    onChange={(e) => handleInputChange(e, "presentAddress")}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                  />
                </div>

                <DropdownField
                  label="Educational Qualification"
                  field="educationalQualification"
                  options={dropdownData.educationalQualifications}
                />

                <h4 className="font-medium text-gray-800 border-b pb-2 mt-4">
                  Employment Details
                </h4>

                <DateField label="Joining Date" field="joiningDate" />

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Present Salary
                  </label>
                  <input
                    type="number"
                    value={editingUser.presentSalary || ""}
                    onChange={(e) => handleInputChange(e, "presentSalary")}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <h4 className="font-medium text-gray-800 border-b pb-2 mt-4">
                  Contact Details
                </h4>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Personal Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={editingUser.personalMobileNumber || ""}
                    onChange={(e) =>
                      handleInputChange(e, "personalMobileNumber")
                    }
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Family Contact Number
                  </label>
                  <input
                    type="tel"
                    value={editingUser.familyContactNumber || ""}
                    onChange={(e) =>
                      handleInputChange(e, "familyContactNumber")
                    }
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Relation With Contact Person
                  </label>
                  <input
                    type="text"
                    value={editingUser.relationWithContactPerson || ""}
                    onChange={(e) =>
                      handleInputChange(e, "relationWithContactPerson")
                    }
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 border rounded-md text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateUser}
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-md flex items-center gap-2 hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader className="animate-spin h-4 w-4" />
                    Updating...
                  </>
                ) : (
                  "Update User"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlterUsersPage;
