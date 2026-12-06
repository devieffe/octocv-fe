import React, { useMemo } from "react";

const AuthCardBackground = ({ isDark }) => {
  const animationDelays = useMemo(
    () => ({
      one: `${-Math.random() * 14}s`,
      two: `${-Math.random() * 18}s`,
      three: `${-Math.random() * 22}s`,
    }),
    []
  );

  const glowThemeClass = isDark ? "hero-ambient-glow--dark" : "hero-ambient-glow--light";
  const dotThemeClass = isDark ? "hero-dots-overlay--dark" : "hero-dots-overlay--light";

  return (
    <div className="auth-card-visual" aria-hidden="true">
      <div
        className={`hero-ambient-glow hero-ambient-glow--one auth-card-glow auth-card-glow--one ${glowThemeClass}`}
        style={{ animationDelay: animationDelays.one }}
      />
      <div
        className={`hero-ambient-glow hero-ambient-glow--two auth-card-glow auth-card-glow--two ${glowThemeClass}`}
        style={{ animationDelay: animationDelays.two }}
      />
      <div
        className={`hero-ambient-glow hero-ambient-glow--three auth-card-glow auth-card-glow--three ${glowThemeClass}`}
        style={{ animationDelay: animationDelays.three }}
      />
      <div className={`hero-dots-overlay ${dotThemeClass}`} />
    </div>
  );
};

export default AuthCardBackground;
