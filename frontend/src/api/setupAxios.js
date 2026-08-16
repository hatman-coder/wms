import axios from "axios";

/**
 * Dev (CRA on :4000/:3000): always use same-origin + setupProxy.js → Django :5000.
 * Prod: set REACT_APP_API_URL to your API host.
 */
function resolveApiBase() {
  if (typeof window !== "undefined") {
    const port = window.location.port;
    if (port === "4000" || port === "3000") {
      return "";
    }
  }
  if (process.env.NODE_ENV === "development") {
    return "";
  }
  return process.env.REACT_APP_API_URL || "";
}

const API_BASE = resolveApiBase();

axios.defaults.baseURL = API_BASE;

axios.interceptors.request.use((config) => {
  // Never hit :5000 directly from the browser in local dev (avoids CORS).
  if (typeof window !== "undefined") {
    const port = window.location.port;
    if (port === "4000" || port === "3000") {
      config.baseURL = "";
    }
  }
  if (typeof config.url === "string") {
    config.url = config.url.replace(/^https?:\/\/localhost:5000/, "");
  }
  const token = localStorage.getItem("wms-token");
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Token ${token}`;
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/signup") {
        console.warn("[API] 401 — log in again");
      }
    }
    return Promise.reject(error);
  }
);

export default axios;
export { API_BASE };
