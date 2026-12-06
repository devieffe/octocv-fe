import React, { useEffect, useRef } from "react";
import { useTheme } from "../context/ThemeContext";

const TURNSTILE_SCRIPT_ID = "cf-turnstile-script";
const TURNSTILE_SITE_KEY =
  (import.meta.env.REACT_APP_TURNSTILE_SITE_KEY || "").trim() ||
  "1x00000000000000000000AA";

const TurnstileWidget = ({ onVerify, className = "" }) => {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    let active = true;

    const renderWidget = () => {
      if (!active || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current !== null) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // A widget that already unmounted can throw; keep going.
        }
        widgetIdRef.current = null;
      }

      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          theme: isDark ? "dark" : "light",
          callback: (token) => onVerifyRef.current?.(token),
          "expired-callback": () => onVerifyRef.current?.(""),
          "error-callback": () => onVerifyRef.current?.(""),
        });
      } catch {
        onVerifyRef.current?.("");
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID);
      if (!script) {
        script = document.createElement("script");
        script.id = TURNSTILE_SCRIPT_ID;
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderWidget);
      return () => {
        active = false;
        script.removeEventListener("load", renderWidget);
        if (widgetIdRef.current !== null && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Script load cleanup: the widget may already be gone.
          }
          widgetIdRef.current = null;
        }
      };
    }

    return () => {
      active = false;
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Effect teardown: removal can fail after Turnstile has reset.
        }
        widgetIdRef.current = null;
      }
    };
  }, [isDark]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`hidden ${className}`}
    />
  );
};

export default TurnstileWidget;
