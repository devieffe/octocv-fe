import React, { useEffect } from "react";
import Navbar from "./Home/Home.Navbar";
import Hero from "./Home/Home.Hero";
import Stats from "./Home/Home.Stats";
import Features from "./Home/Home.Features";
import HowItWorks from "./Home/Home.HowItWorks";
import About from "./Home/Home.About";
import FAQ from "./Home/Home.FAQ";
import Partnership from "./Home/Home.Partnership";
import CTA from "./Home/Home.CTA";
import Footer from "./Home/Home.Footer";
import { useTheme } from "../context/ThemeContext";

const softenWord = (word) => {
  if (word.length < 4) return word;
  let out = "";
  for (let i = 0; i < word.length; i += 1) {
    if (i >= 2 && word.length - i >= 2) out += "\u00AD";
    out += word[i];
  }
  return out;
};

const HomePage = () => {
  const { theme } = useTheme();

  useEffect(() => {
    const root = document.querySelector(".landing-page");
    if (!root) return undefined;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let current = walker.nextNode();
    while (current) {
      nodes.push(current);
      current = walker.nextNode();
    }
    nodes.forEach((textNode) => {
      const parent = textNode.parentElement;
      const copy = parent?.closest("p, span");
      if (!copy || copy.closest("h1, h2, h3, h4, h5, h6, button, a")) return;
      const value = textNode.nodeValue;
      if (!value || value.includes("\u00AD")) return;
      textNode.nodeValue = value.replace(/[A-Za-z]{4,}/g, softenWord);
    });
    return undefined;
  }, [theme]);

  return (
    <div className={`landing-page ${theme === "dark" ? "bg-slate-950 text-white" : "bg-white text-slate-900"}`}>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero />
        <Stats />
        <Features />
        <HowItWorks />
        {/* <DashboardToolkit /> */}
        <About />
        <FAQ />
        <Partnership />
        <CTA />
      </main>
      <Footer />
    </div>
  );
};

export default HomePage;
