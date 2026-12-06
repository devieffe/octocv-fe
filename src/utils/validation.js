const BLOCKED_NAME_WORDS = new Set([
  "test",
  "testing",
  "tester",
  "asdf",
  "asdfg",
  "qwer",
  "qwerty",
  "zxcv",
  "zxcvb",
  "admin",
  "root",
  "user",
  "null",
  "none",
  "undefined",
  "anonymous",
  "anon",
  "nobody",
  "someone",
  "fake",
  "name",
  "firstname",
  "lastname",
  "fullname",
  "abcd",
  "abcdef",
  "xyz",
  "foobar",
  "foo",
  "bar",
  "lol",
  "haha",
  "hehe",
  "blabla",
  "blah",
]);

/**
 * Validate a merged Full Name string, rejecting digits, symbols, single-word
 * entries, placeholder words, and keyboard-mash / repeated-character nonsense.
 * Returns `true` if valid or an error message string otherwise.
 */
export function validateFullName(rawValue) {
  const value = (rawValue || "").trim().replace(/\s+/g, " ");
  if (!value) {
    return "Full name is required";
  }
  if (value.length > 80) {
    return "Full name must be 80 characters or fewer";
  }
  if (!/^[\p{L}'\- ]+$/u.test(value)) {
    return "Please enter a real name (letters, spaces, hyphens, or apostrophes only)";
  }

  const parts = value.split(" ").filter(Boolean);
  if (parts.length < 2) {
    return "Please enter both your first and last name";
  }

  for (const part of parts) {
    const lettersOnly = part.replace(/['-]/g, "");
    if (lettersOnly.length < 2 || part.length > 40) {
      return "Each name part must be between 2 and 40 characters";
    }

    const lower = lettersOnly.toLowerCase();
    if (BLOCKED_NAME_WORDS.has(lower)) {
      return "Please enter your real personal name";
    }
    if (/(.)\1{2,}/u.test(lower)) {
      return "Name cannot contain 3 or more repeated letters in a row";
    }
    if (/^(.{1,2})\1{2,}$/u.test(lower)) {
      return "Please enter a valid personal name";
    }
    if (
      lettersOnly.length >= 4 &&
      !/[aeiouyàáâãäåæèéêëìíîïòóôõöøùúûüýÿ]/i.test(lower)
    ) {
      return "Please enter a valid personal name";
    }
    if (/[bcdfghjklmnpqrstvwxz]{5,}/i.test(lower)) {
      return "Please enter a valid personal name";
    }
  }

  return true;
}

/**
 * Split a validated Full Name into `{ first_name, last_name }` for the API.
 */
export function splitFullName(rawValue) {
  const cleaned = (rawValue || "").trim().replace(/\s+/g, " ");
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length === 0) {
    return { first_name: "", last_name: "" };
  }
  if (parts.length === 1) {
    return { first_name: parts[0], last_name: "" };
  }
  return {
    first_name: parts[0],
    last_name: parts.slice(1).join(" "),
  };
}

/**
 * Validate password length (>= 6 characters).
 */
export function validatePasswordLength(value) {
  if (!value) {
    return "Password is required";
  }
  if (value.length < 6) {
    return "Password must be at least 6 characters";
  }
  return true;
}

/**
 * Generate a cryptographically random strong password (default 14 chars).
 */
export function generateStrongPassword(length = 14) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*_-+=";
  const all = upper + lower + digits + symbols;

  const pick = (charset) => {
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return charset[arr[0] % charset.length];
    }
    return charset[Math.floor(Math.random() * charset.length)];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j =
      typeof window !== "undefined" && window.crypto?.getRandomValues
        ? (() => {
            const arr = new Uint32Array(1);
            window.crypto.getRandomValues(arr);
            return arr[0] % (i + 1);
          })()
        : Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}
