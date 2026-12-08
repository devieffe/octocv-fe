import React from "react";
import { useOutlet } from "react-router-dom";
import AuthTopBar from "./AuthTopBar";
import PageFade from "./PageFade";

const AuthLayout = () => {
  const outlet = useOutlet();

  return (
    <>
      <AuthTopBar />
      <PageFade>{outlet}</PageFade>
    </>
  );
};

export default AuthLayout;
