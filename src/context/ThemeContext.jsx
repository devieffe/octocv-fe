import { createContext, useContext, useLayoutEffect, useState } from "react";

const ThemeContext = createContext({ theme: "dark", toggleTheme: () => {} });
const themePalette = {
  dark: {
    rootBackground: "#020617",
    appBackground: "#020617",
    foreground: "#f8fafc",
    colorScheme: "dark",
  },
  light: {
    rootBackground: "#ffffff",
    appBackground: "#f8fafc",
    foreground: "#0f172a",
    colorScheme: "light",
  },
};

const readCookie = (name) => {
  const m = document.cookie.match(new RegExp("(^|;)\\s*" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
};

const writeCookie = (name, value) => {
  const exp = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)};expires=${exp};path=/;SameSite=Lax`;
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const savedTheme =
        localStorage.getItem("octocv_theme") ||
        readCookie("octocv_theme");
      if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  useLayoutEffect(() => {
    const root = document.documentElement;
    const colors = themePalette[theme];
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = colors.colorScheme;
    root.style.backgroundColor = colors.rootBackground;

    document.body.style.backgroundColor = colors.rootBackground;
    document.body.style.color = colors.foreground;
    document.body.style.removeProperty("transition");

    const metaThemeColor = document.querySelector("meta[name='theme-color']:not([media])");
    if (metaThemeColor) metaThemeColor.setAttribute("content", colors.rootBackground);

    try {
      localStorage.setItem("octocv_theme", theme);
      writeCookie("octocv_theme", theme);
    } catch (_) {}

    // Apply the new colors without animating each route/component independently.
    void root.offsetHeight;
    const transitionTimer = window.setTimeout(() => {
      root.classList.remove("theme-switching");
    }, 50);

    return () => {
      window.clearTimeout(transitionTimer);
      root.classList.remove("theme-switching");
    };
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <div
        className="app-shell"
        data-theme={theme}
        style={{
          backgroundColor: themePalette[theme].appBackground,
          color: themePalette[theme].foreground,
        }}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
