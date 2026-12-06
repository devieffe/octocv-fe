export const SECTION_PATHS = {
  hero: "/",
  features: "/features",
  "how-it-works": "/how-it-works",
  about: "/about",
  faq: "/faq",
  project: "/project",
};

export const SECTION_IDS_BY_PATH = {
  "/": "hero",
  "/features": "features",
  "/how-it-works": "how-it-works",
  "/about": "about",
  "/faq": "faq",
  "/project": "partnership",
};

export const sectionPathForId = (id) =>
  (id === "partnership" ? SECTION_PATHS.project : SECTION_PATHS[id]) || null;
