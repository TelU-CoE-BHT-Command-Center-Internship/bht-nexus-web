import { useLocale } from "@/i18n/use-locale";
import { accessPolicyText } from "@/shared/access-policy/access-policy-text";
import styles from "@/shared/access-policy/access-state.module.css";

/**
 * Icon, text and colour are used together so that active and inactive stay readable without colour
 * alone.
 */
export function NexusAccessStateBadge({
  size = "medium",
  state,
}: {
  size?: "medium" | "small";
  state: "ACTIVE" | "INACTIVE" | "UNRESOLVED";
}) {
  const text = accessPolicyText(useLocale());
  const isActive = state === "ACTIVE";
  return (
    <span className={styles.badge} data-size={size} data-state={state}>
      <span aria-hidden="true" className={styles.badgeIcon}>
        {isActive ? (
          <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
            <path d="m3.6 8.3 2.9 2.9 5.9-6.2" />
          </svg>
        ) : (
          <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
            <path d="M4.2 8h7.6" />
          </svg>
        )}
      </span>
      {state === "UNRESOLVED"
        ? text.belumDapatDihitung
        : isActive
          ? text.aktif
          : text.nonaktif}
    </span>
  );
}
