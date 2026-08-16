import React, { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

const LoginForm = () => {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await axios.post("/login", {
        phone_number: formData.email,
        password: formData.password,
      });

      const user = response.data.user;
      const token = response.data.token;
      localStorage.setItem("wms-user", JSON.stringify(user));
      if (token) localStorage.setItem("wms-token", token);
      localStorage.setItem(
        "attendance-user",
        JSON.stringify({ _id: user.attendance_id })
      );

      toast.success(response.data.message || "Login successful", {
        duration: 3000,
      });

      setIsLoading(false);
      navigate("/home");
    } catch (error) {
      toast.error(
        error.response
          ? error.response.data.message ||
              error.response.data.detail ||
              "Login failed"
          : "Something went wrong!",
        {
          duration: 3000,
        }
      );

      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="w-full max-w-md bg-white p-8 rounded-md shadow-lg mx-6">
        <h2 className="text-2xl font-bold mb-6 text-center text-[#002B54]">
          WH Management System
        </h2>
        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#002B54]"
              placeholder="Enter your email"
              required
            />
          </div>

          <div>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#002B54]"
              placeholder="Enter your password"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#002B54] text-white py-3 rounded-md hover:bg-[#003a70] transition disabled:opacity-60"
          >
            {isLoading ? "Signing in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginForm;
