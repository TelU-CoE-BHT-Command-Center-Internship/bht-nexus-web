import type { ReactNode } from "react";
import styles from "@/components/workspace/workspace-records.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import type { Locale } from "@/i18n/locales";

export type NexusWorkspaceRecordColumn = {
  /** Shown in the table head instead of the label, for example a control. */
  header?: ReactNode;
  id: string;
  label: string;
  primary?: boolean;
};

export type NexusWorkspaceRecordRow = {
  cells: Record<string, ReactNode>;
  id: string;
  mobile: ReactNode;
};

type NexusWorkspaceRecordTableProps = {
  caption: string;
  columns: readonly NexusWorkspaceRecordColumn[];
  empty: ReactNode;
  /** If the list fails to load, only this state is shown. */
  error?: ReactNode;
  isLoading?: boolean;
  locale: Locale;
  pagination: ReactNode;
  rows: readonly NexusWorkspaceRecordRow[];
};

type NexusWorkspaceTableActionProps = {
  children: ReactNode;
  label: string;
  onClick: () => void;
};

type NexusWorkspaceTableBadgeProps = {
  children: ReactNode;
  tone?: "danger" | "info" | "neutral" | "success" | "waiting";
};

type NexusWorkspaceTablePrimaryProps = {
  onClick?: () => void;
  subtitle?: string;
  title: string;
};

type NexusWorkspaceTableSignalProps = {
  primary: ReactNode;
  secondary?: ReactNode;
  /** A marker that is a sentence (not a code or number) is shown more quietly. */
  subdued?: boolean;
  /** Full description when `primary` is a compact marker. */
  title?: string;
  tone?: "danger" | "info" | "neutral" | "success" | "waiting";
};

const loadingRows = ["a", "b", "c", "d", "e", "f"];

function ArrowIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M4 10h12M10.5 4.5 16 10l-5.5 5.5" />
    </svg>
  );
}

function DetailIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M3 4.5h14v11H3zM6 8h8M6 11.5h5" />
    </svg>
  );
}

/**
 * Container of one official record list. A page may still add its own `className` to set table
 * column widths, while spacing and narrowing behaviour come from one place.
 */
export function NexusWorkspaceCatalog({
  children,
  className,
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={[styles.catalog, className].filter(Boolean).join(" ")}
    >
      {children}
    </section>
  );
}

/** Short note under the title of a compact card. */
export function NexusWorkspaceMobileSubtitle({
  children,
}: {
  children: ReactNode;
}) {
  return <p className={styles.mobileSubtitle}>{children}</p>;
}

/** Table cell value that needs no emphasis of its own. */
export function NexusWorkspaceTableText({ children }: { children: ReactNode }) {
  return <span className={styles.plainCell}>{children}</span>;
}

export function NexusWorkspaceMobileCard({
  action,
  children,
  eyebrow,
  meta,
  title,
}: {
  action: ReactNode;
  children?: ReactNode;
  eyebrow: ReactNode;
  meta: ReactNode;
  title: string;
}) {
  return (
    <article className={styles.mobileCard}>
      <div className={styles.mobileCardTop}>{eyebrow}</div>
      <h4>{title}</h4>
      {children}
      <div className={styles.mobileMeta}>{meta}</div>
      {action}
    </article>
  );
}

export function NexusWorkspaceTableAction({
  children,
  label,
  onClick,
}: NexusWorkspaceTableActionProps) {
  return (
    <button
      aria-label={label}
      className={styles.actionButton}
      onClick={onClick}
      type="button"
    >
      <DetailIcon />
      <span>{children}</span>
    </button>
  );
}

export function NexusWorkspaceTableBadge({
  children,
  tone = "neutral",
}: NexusWorkspaceTableBadgeProps) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
    </span>
  );
}

export function NexusWorkspaceTablePrimary({
  onClick,
  subtitle,
  title,
}: NexusWorkspaceTablePrimaryProps) {
  const copy = (
    <>
      <strong>{title}</strong>
      {subtitle ? <span>{subtitle}</span> : null}
    </>
  );

  return onClick ? (
    <button
      className={styles.primaryCellButton}
      onClick={onClick}
      type="button"
    >
      {copy}
    </button>
  ) : (
    <span className={styles.primaryCell}>{copy}</span>
  );
}

export function NexusWorkspaceTableSignal({
  primary,
  secondary,
  subdued = false,
  title,
  tone = "info",
}: NexusWorkspaceTableSignalProps) {
  return (
    <span
      className={styles.signal}
      data-subdued={subdued || undefined}
      data-tone={tone}
      title={title}
    >
      <strong>{primary}</strong>
      {secondary ? <span>{secondary}</span> : null}
    </span>
  );
}

export function NexusWorkspaceMobileAction({
  children,
  label,
  onClick,
}: NexusWorkspaceTableActionProps) {
  return (
    <button
      aria-label={label}
      className={styles.mobileAction}
      onClick={onClick}
      type="button"
    >
      {children} <ArrowIcon />
    </button>
  );
}

/**
 * Records table with its compact cards for narrow screens. Exactly one state is shown: skeleton
 * while loading, failure, empty, or data rows. The table head and pagination only show when there
 * are rows.
 */
export function NexusWorkspaceRecordTable({
  caption,
  columns,
  empty,
  error,
  isLoading = false,
  locale,
  pagination,
  rows,
}: NexusWorkspaceRecordTableProps) {
  if (error && !isLoading) return <>{error}</>;
  if (!isLoading && rows.length === 0) return <>{empty}</>;

  return (
    <>
      <div className={styles.desktopTable}>
        <table>
          <caption className={styles.visuallyHidden}>{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th data-column={column.id} key={column.id} scope="col">
                  {column.header ?? column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? loadingRows.map((rowId) => (
                  <tr className={styles.loadingRow} key={rowId}>
                    {columns.map((column) => (
                      <td key={`${rowId}-${column.id}`}>
                        <span />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((column) => {
                      const Cell = column.primary ? "th" : "td";
                      return (
                        <Cell
                          data-column={column.id}
                          key={column.id}
                          scope={column.primary ? "row" : undefined}
                        >
                          {row.cells[column.id]}
                        </Cell>
                      );
                    })}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {isLoading ? (
        <output
          aria-label={workspaceText(locale).loadingData}
          className={styles.mobileLoading}
        >
          {["mobile-a", "mobile-b", "mobile-c"].map((id) => (
            <span key={id} />
          ))}
        </output>
      ) : (
        <div className={styles.mobileList}>
          {rows.map((row) => (
            <div key={row.id}>{row.mobile}</div>
          ))}
        </div>
      )}

      {pagination}
    </>
  );
}

export { styles as nexusWorkspaceRecordStyles };
