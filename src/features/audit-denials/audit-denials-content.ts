import type { AuditDenialsText } from "@/features/audit-denials/audit-denials-text";

/** Time ranges offered by the window select; values are minutes. */
export const windowValues = ["15", "60", "240", "1440"] as const;

export function windowOptions(text: AuditDenialsText) {
  return [
    { label: text.windowOptions["15"], value: "15" },
    { label: text.windowOptions["60"], value: "60" },
    { label: text.windowOptions["240"], value: "240" },
    { label: text.windowOptions["1440"], value: "1440" },
  ] as const;
}
