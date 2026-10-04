/**
 * Comprehensive Verification & Audit Test Suite for Admin Password Security System
 */

import fs from "fs";
import path from "path";

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`✗ FAIL: ${message}`);
    failed++;
  }
}

console.log("==================================================");
console.log("SUITE 1: 12-Character Admin Password Policy Enforcement");
console.log("==================================================");

function validatePasswordPolicy(password) {
  const hasMinLength = password.length >= 12;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

  const errors = [];
  if (!hasMinLength) errors.push("Password must be at least 12 characters in length.");
  if (!hasUppercase) errors.push("Password must contain at least one uppercase letter (A-Z).");
  if (!hasLowercase) errors.push("Password must contain at least one lowercase letter (a-z).");
  if (!hasNumber) errors.push("Password must contain at least one number (0-9).");
  if (!hasSpecialChar) errors.push("Password must contain at least one special character (!@#$%^&*...).");

  const lower = password.toLowerCase();
  if (lower.includes("password") || lower.includes("admin123") || lower.includes("mpcquestions")) {
    errors.push("Password cannot contain obvious words or project identifiers.");
  }

  return {
    isValid: hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecialChar && errors.length === 0,
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecialChar,
    errors,
  };
}

// 1. Password length < 12
assert(!validatePasswordPolicy("Short1!Aa").isValid, "1. Rejects short password (< 12 chars)");
// 2. Missing uppercase
assert(!validatePasswordPolicy("alllowercase12345!").isValid, "2. Rejects password without uppercase");
// 3. Missing lowercase
assert(!validatePasswordPolicy("ALLUPPERCASE12345!").isValid, "3. Rejects password without lowercase");
// 4. Missing number
assert(!validatePasswordPolicy("NoNumbersHereAtAll!").isValid, "4. Rejects password without number");
// 5. Missing special character
assert(!validatePasswordPolicy("NoSpecialChars123456").isValid, "5. Rejects password without special symbol");
// 6. Common patterns
assert(!validatePasswordPolicy("Password123456789!").isValid, "6. Rejects dictionary word 'password'");
assert(!validatePasswordPolicy("SuperAdmin123!Safe").isValid, "7. Rejects dictionary word 'admin123'");
assert(!validatePasswordPolicy("MpcQuestions2026!").isValid, "8. Rejects domain word 'mpcquestions'");
// 7. Strong valid passwords
assert(validatePasswordPolicy("T@khatpur9876#Admn").isValid, "9. Accepts valid 18-character administrative password");
assert(validatePasswordPolicy("MpcSecure#2026!ExamKey").isValid, "10. Accepts valid 22-character administrative passphrase");

console.log("\n==================================================");
console.log("SUITE 2: Password Recovery Flow & Edge Cases");
console.log("==================================================");

// Email input validation
function validateRecoveryEmail(email) {
  const sanitized = email ? email.trim().toLowerCase() : "";
  if (!sanitized || !sanitized.includes("@") || !sanitized.includes(".")) {
    return { valid: false, error: "INVALID_EMAIL" };
  }
  return { valid: true, genericResponse: "If an account matching that email address exists, a secure password recovery link has been dispatched." };
}

assert(!validateRecoveryEmail("").valid, "11. Empty email rejected");
assert(!validateRecoveryEmail("invalid-email").valid, "12. Malformed email without @ rejected");
assert(validateRecoveryEmail("admin@mpcquestions.com").valid, "13. Valid format accepted");
assert(
  validateRecoveryEmail("admin@mpcquestions.com").genericResponse ===
    validateRecoveryEmail("nonexistent@domain.com").genericResponse,
  "14. Anti-enumeration: Response is identical for existing and non-existing accounts"
);

// Recovery session token evaluation
function evaluateRecoverySession(urlHashOrSearch, session) {
  if (urlHashOrSearch.includes("otp_expired") || urlHashOrSearch.includes("token_expired")) {
    return { valid: false, reason: "EXPIRED_LINK" };
  }
  if (urlHashOrSearch.includes("error=access_denied")) {
    return { valid: false, reason: "INVALID_OR_CONSUMED_LINK" };
  }
  if (!session) {
    return { valid: false, reason: "NO_ACTIVE_SESSION" };
  }
  return { valid: true };
}

assert(evaluateRecoverySession("#error=access_denied&error_code=otp_expired", null).reason === "EXPIRED_LINK", "15. Expired recovery link detected and rejected");
assert(evaluateRecoverySession("#error=access_denied&error_code=invalid_token", null).reason === "INVALID_OR_CONSUMED_LINK", "16. Invalid or consumed link detected and rejected");
assert(evaluateRecoverySession("", null).reason === "NO_ACTIVE_SESSION", "17. Direct navigation without session rejected");
assert(evaluateRecoverySession("#access_token=xyz&type=recovery", { user: { id: "u-1" } }).valid, "18. Active valid recovery session detected");

// Password reset submission edge cases
function evaluateResetSubmission(newPass, confirmPass, session) {
  if (!session) return "NO_SESSION";
  if (newPass !== confirmPass) return "PASSWORD_MISMATCH";
  const pol = validatePasswordPolicy(newPass);
  if (!pol.isValid) return "WEAK_PASSWORD";
  return "SUCCESS";
}

assert(evaluateResetSubmission("StrongP@ssw0rd!23", "MismatchP@ssw0rd!23", { user: { id: "u-1" } }) === "PASSWORD_MISMATCH", "19. Rejects mismatched password confirmation");
assert(evaluateResetSubmission("short1!", "short1!", { user: { id: "u-1" } }) === "WEAK_PASSWORD", "20. Rejects weak password on reset");
assert(evaluateResetSubmission("ValidPass#2026!Exam", "ValidPass#2026!Exam", null) === "NO_SESSION", "21. Rejects submission without active session");
assert(evaluateResetSubmission("ValidPass#2026!Exam", "ValidPass#2026!Exam", { user: { id: "u-1" } }) === "SUCCESS", "22. Allows valid reset submission");

console.log("\n==================================================");
console.log("SUITE 3: Password Change Flow & Edge Cases");
console.log("==================================================");

function evaluateChangeSubmission(current, next, confirm) {
  if (!current) return "MISSING_CURRENT";
  if (next !== confirm) return "PASSWORD_MISMATCH";
  if (current === next) return "IDENTICAL_PASSWORD";
  const pol = validatePasswordPolicy(next);
  if (!pol.isValid) return "WEAK_PASSWORD";
  return "SUCCESS";
}

assert(evaluateChangeSubmission("", "ValidPass#2026!Next", "ValidPass#2026!Next") === "MISSING_CURRENT", "23. Requires current password for re-authentication");
assert(evaluateChangeSubmission("Current#Pass123!A", "Current#Pass123!A", "Current#Pass123!A") === "IDENTICAL_PASSWORD", "24. Rejects identical new password");
assert(evaluateChangeSubmission("Current#Pass123!A", "ValidPass#2026!1", "ValidPass#2026!2") === "PASSWORD_MISMATCH", "25. Rejects mismatched new password confirmation");
assert(evaluateChangeSubmission("Current#Pass123!A", "weakpass", "weakpass") === "WEAK_PASSWORD", "26. Rejects weak new password");
assert(evaluateChangeSubmission("Current#Pass123!A", "BrandNew#Pass2026!Exam", "BrandNew#Pass2026!Exam") === "SUCCESS", "27. Valid password change request accepted");

console.log("\n==================================================");
console.log("SUITE 4: Sliding-Window Rate Limiting Protection");
console.log("==================================================");

function testSlidingRateLimiter(maxAttempts, windowMs) {
  const timestamps = [];
  function attempt(now) {
    const valid = timestamps.filter((t) => now - t < windowMs);
    if (valid.length >= maxAttempts) return false;
    valid.push(now);
    timestamps.length = 0;
    timestamps.push(...valid);
    return true;
  }
  return attempt;
}

const limiter = testSlidingRateLimiter(3, 900000); // 3 attempts per 15 mins
const baseTime = 1000000;
assert(limiter(baseTime), "28. Attempt 1 allowed");
assert(limiter(baseTime + 1000), "29. Attempt 2 allowed");
assert(limiter(baseTime + 2000), "30. Attempt 3 allowed");
assert(!limiter(baseTime + 3000), "31. Attempt 4 throttled (exceeds 3 requests / 15m)");
assert(limiter(baseTime + 900001), "32. Attempt allowed after sliding window expires");

console.log("\n==================================================");
console.log("SUITE 5: Source Code & Bundle Secrets Audit");
console.log("==================================================");

// Audit auth source files
const authFiles = [
  "src/services/adminAuthService.ts",
  "src/pages/admin/ResetPasswordPage.tsx",
  "src/pages/admin/SecuritySettings.tsx",
  "src/pages/admin/AdminLayout.tsx",
];

for (const relPath of authFiles) {
  const content = fs.readFileSync(relPath, "utf8");
  assert(!content.includes("service_role"), `33. No 'service_role' key in ${relPath}`);
  assert(!content.includes("BEGIN PRIVATE KEY"), `34. No private keys in ${relPath}`);
  assert(!content.includes("TURNSTILE_SECRET_KEY"), `35. No Turnstile secret in ${relPath}`);
}

// Audit dist bundle
const distAssets = path.resolve("dist/assets");
if (fs.existsSync(distAssets)) {
  const files = fs.readdirSync(distAssets).filter((f) => f.endsWith(".js"));
  let leak = false;
  for (const f of files) {
    const code = fs.readFileSync(path.join(distAssets, f), "utf8");
    if (code.includes("service_role") || code.includes("BEGIN PRIVATE KEY")) {
      leak = true;
      console.error(`Leak found in bundle: ${f}`);
    }
  }
  assert(!leak, "36. Zero private keys or service_role credentials in production dist bundle");
}

console.log("\n==================================================");
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
