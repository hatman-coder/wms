import React, { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "../Component/Header";

const Main = () => {
  const { pathname } = useLocation();
  const user = JSON.parse(localStorage.getItem("wms-user"));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div>
      {user && <Header />}
      <Outlet></Outlet>
      {/* {pathname.includes("/admin") || <BottomBar />} */}
    </div>
  );
};

export default Main;
