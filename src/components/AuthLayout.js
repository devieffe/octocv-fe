import React from "react";
import { useOutlet } from "react-router-dom";
import AuthTopBar from "./AuthTopBar";

const AuthLayout = () => {
  const outlet = useOutlet();

  return (
    <>
      <AuthTopBar />
      {outlet}
    </>
  );
};

export default AuthLayout;
