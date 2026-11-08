import type { SVGProps } from "react";

/**
 * High-craft, Lordicon-inspired vector illustrations for the Academic Upload Flow.
 * Styled with MPC Questions' brand palette: Navy (#081C2C), Academic Blue (#2563EB),
 * Emerald Green (#10B981), and soft architectural fills (#EFF6FF, #F1F5F9).
 */

export function LordiconShield({ className = "h-7 w-7", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Background Soft Aura */}
      <circle cx="24" cy="24" r="22" fill="#EFF6FF" opacity="0.8" />
      {/* Outer Shield Shell */}
      <path
        d="M24 6L37 11V23.5C37 32.2 31.5 40.1 24 43C16.5 40.1 11 32.2 11 23.5V11L24 6Z"
        fill="#FFFFFF"
        stroke="#2563EB"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Inner Accent Plate */}
      <path
        d="M24 10.5L33.5 14.5V23C33.5 29.8 29.4 36.1 24 38.8C18.6 36.1 14.5 29.8 14.5 23V14.5L24 10.5Z"
        fill="#DBEAFE"
        opacity="0.6"
      />
      {/* Security Checkmark */}
      <path
        d="M19 23.5L22.5 27L29.5 19"
        stroke="#16A34A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Micro-spark dots */}
      <circle cx="37" cy="11" r="1.5" fill="#2563EB" />
      <circle cx="11" cy="11" r="1.5" fill="#2563EB" />
    </svg>
  );
}

export function LordiconGuidelines({ className = "h-7 w-7", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Background Soft Aura */}
      <circle cx="24" cy="24" r="22" fill="#F0FDF4" opacity="0.8" />
      {/* Main Document Body */}
      <rect
        x="12"
        y="8"
        width="24"
        height="32"
        rx="3"
        fill="#FFFFFF"
        stroke="#081C2C"
        strokeWidth="2.5"
      />
      {/* Document Header Bar */}
      <rect x="16" y="13" width="16" height="3" rx="1.5" fill="#2563EB" />
      {/* Document Text Lines */}
      <rect x="16" y="19" width="12" height="2" rx="1" fill="#94A3B8" />
      <rect x="16" y="24" width="14" height="2" rx="1" fill="#94A3B8" />
      <rect x="16" y="29" width="9" height="2" rx="1" fill="#94A3B8" />
      {/* Floating Verification Badge */}
      <circle cx="34" cy="34" r="8" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
      <path
        d="M31 34L33 36L37 32"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LordiconAcademic({ className = "h-7 w-7", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <circle cx="24" cy="24" r="22" fill="#EFF6FF" opacity="0.8" />
      {/* Mortarboard Rhombus Top */}
      <path
        d="M24 10L40 18L24 26L8 18L24 10Z"
        fill="#081C2C"
        stroke="#2563EB"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Cap Skull Underneath */}
      <path
        d="M14 21.5V30C14 34 18.5 37 24 37C29.5 37 34 34 34 30V21.5"
        stroke="#081C2C"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Hanging Tassel */}
      <path
        d="M36 19.5V32M34.5 32H37.5V36H34.5V32Z"
        stroke="#2563EB"
        strokeWidth="2"
        strokeLinecap="round"
        fill="#DBEAFE"
      />
      {/* Center Button */}
      <circle cx="24" cy="18" r="2" fill="#3B82F6" />
    </svg>
  );
}

export function LordiconDetails({ className = "h-7 w-7", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <circle cx="24" cy="24" r="22" fill="#F8FAFC" opacity="0.8" />
      {/* Clipboard / Sheet */}
      <rect
        x="11"
        y="11"
        width="26"
        height="30"
        rx="3"
        fill="#FFFFFF"
        stroke="#081C2C"
        strokeWidth="2.5"
      />
      {/* Clip Top */}
      <rect
        x="18"
        y="7"
        width="12"
        height="6"
        rx="2"
        fill="#2563EB"
        stroke="#081C2C"
        strokeWidth="2"
      />
      {/* Line items with checkboxes */}
      <rect x="16" y="19" width="3" height="3" rx="0.5" fill="#16A34A" />
      <rect x="22" y="19.5" width="11" height="2" rx="1" fill="#64748B" />
      <rect x="16" y="25" width="3" height="3" rx="0.5" fill="#16A34A" />
      <rect x="22" y="25.5" width="11" height="2" rx="1" fill="#64748B" />
      <rect x="16" y="31" width="3" height="3" rx="0.5" fill="#2563EB" />
      <rect x="22" y="31.5" width="8" height="2" rx="1" fill="#64748B" />
    </svg>
  );
}

export function LordiconTicket({ className = "h-7 w-7", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <circle cx="24" cy="24" r="22" fill="#EFF6FF" opacity="0.8" />
      {/* Certificate / Boarding Pass Ticket */}
      <rect
        x="9"
        y="12"
        width="30"
        height="24"
        rx="4"
        fill="#FFFFFF"
        stroke="#081C2C"
        strokeWidth="2.5"
      />
      {/* Dashed perforations */}
      <line
        x1="29"
        y1="13"
        x2="29"
        y2="35"
        stroke="#CBD5E1"
        strokeWidth="2"
        strokeDasharray="3 3"
      />
      {/* Star Medal Stamp */}
      <circle cx="19" cy="24" r="5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
      <path
        d="M19 21.5L20 23.5L22 23.8L20.5 25.2L20.9 27.2L19 26.2L17.1 27.2L17.5 25.2L16 23.8L18 23.5L19 21.5Z"
        fill="#2563EB"
      />
      {/* Barcode Lines on Ticket Stub */}
      <line x1="33" y1="17" x2="33" y2="31" stroke="#081C2C" strokeWidth="1.5" />
      <line x1="35.5" y1="17" x2="35.5" y2="31" stroke="#081C2C" strokeWidth="2.5" />
    </svg>
  );
}

export function LordiconSparkle({ className = "h-4 w-4", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <path
        d="M12 2L14.2 8.8L21 11L14.2 13.2L12 20L9.8 13.2L3 11L9.8 8.8L12 2Z"
        fill="#2563EB"
      />
      <circle cx="19" cy="5" r="1.5" fill="#60A5FA" />
      <circle cx="5" cy="19" r="1.5" fill="#60A5FA" />
    </svg>
  );
}

export function LordiconSuccess({ className = "h-12 w-12", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <circle cx="32" cy="32" r="30" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="22" fill="#D1FAE5" />
      <path
        d="M22 33L29 40L43 24"
        stroke="#059669"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
