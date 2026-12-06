const numberPattern = /(?<!\w)\d+(?:[.,]\d+)*%?(?!\w)/g;
const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const urlPattern = /(?:(?:https?:\/\/)?(?:www\.)?)[a-z0-9.-]+\.[a-z]{2,}(?:\/[^\s,;]*)?/gi;
const acronymPattern = /\b[A-Z]{2,}\b/g;

export function buildLocalCvPrompt(source, role, section) {
  return [
    `Improve this CV ${section} for a ${role} role.`,
    "Use only facts present in the source text.",
    "Do not add or infer employers, dates, numbers, technologies, credentials, metrics, or achievements.",
    "Keep all numbers, names, and technical acronyms unchanged.",
    "Return only the revised CV text.",
    `Source: ${source}`,
  ].join("\n");
}

export function keepFactSafeRewrite(source, candidate) {
  const original = String(source || "").trim();
  const rewritten = String(candidate || "").trim();
  if (!original || !rewritten || rewritten.length > Math.max(400, original.length * 3)) return original;

  const sorted = (matches) => matches.sort((a, b) => a.localeCompare(b));
  const originalNumbers = sorted(original.match(numberPattern) || []);
  const rewrittenNumbers = sorted(rewritten.match(numberPattern) || []);
  if (originalNumbers.join("|") !== rewrittenNumbers.join("|")) return original;

  for (const pattern of [emailPattern, urlPattern]) {
    const originalValues = original.match(pattern) || [];
    const rewrittenValues = rewritten.match(pattern) || [];
    if (originalValues.some((value) => !rewritten.toLowerCase().includes(value.toLowerCase()))) return original;
    if (rewrittenValues.some((value) => !original.toLowerCase().includes(value.toLowerCase()))) return original;
  }

  const originalAcronyms = new Set((original.match(acronymPattern) || []).map((value) => value.toLowerCase()));
  const rewrittenAcronyms = new Set((rewritten.match(acronymPattern) || []).map((value) => value.toLowerCase()));
  if ([...originalAcronyms].some((value) => !rewrittenAcronyms.has(value))) return original;
  if ([...rewrittenAcronyms].some((value) => !originalAcronyms.has(value))) return original;
  return rewritten;
}
