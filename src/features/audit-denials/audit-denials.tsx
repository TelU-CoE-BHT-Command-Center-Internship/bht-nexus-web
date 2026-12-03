"use client";

import { AUDIT_DEFAULT_WINDOW } from "@configs/limits";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NexusWorkspaceBreadcrumb } from "@/components/workspace/workspace-breadcrumb";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceToolbar,
} from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceEmptyState,
  NexusWorkspaceLoadError,
  NexusWorkspaceResultMeta,
} from "@/components/workspace/workspace-elements";
import {
  formatPageUpdatedLabel,
  normalizeWorkspaceSearch,
} from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceCatalog,
  NexusWorkspaceMobileCard,
  NexusWorkspaceMobileSubtitle,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
  NexusWorkspaceTableSignal,
  NexusWorkspaceTableText,
} from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { NexusWorkspaceTableSection } from "@/components/workspace/workspace-table";
import { nexusServerPermissionLabel } from "@/features/access-policy/role-server";
import { NexusAdministrationIcon } from "@/features/administration/administration-icons";
import styles from "@/features/audit-denials/audit-denials.module.css";
import {
  windowOptions,
  type windowValues,
} from "@/features/audit-denials/audit-denials-content";
import {
  type AuditDenialsText,
  auditDenialsText,
} from "@/features/audit-denials/audit-denials-text";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  listPermissionDenials,
  type PermissionDenialEntry,
} from "@/lib/api-audit";
import { apiErrorMessage } from "@/lib/api-client";

function auditColumns(
  text: AuditDenialsText,
): readonly NexusWorkspaceRecordColumn[] {
  return [
    { id: "primary", label: text.columnModule, primary: true },
    { id: "kind", label: text.columnAction },
    { id: "signal", label: text.columnCount },
  ];
}

function auditWindowConfig(text: AuditDenialsText): NexusSelectConfig {
  return {
    defaultValue: AUDIT_DEFAULT_WINDOW,
    id: "audit-window",
    label: text.windowLabel,
    options: windowOptions(text),
  };
}

type DenialRow = {
  action: string;
  count: number;
  description?: string;
  id: string;
  module: string;
};

function denialRow(
  locale: Locale,
  text: AuditDenialsText,
  entry: PermissionDenialEntry,
  index: number,
): DenialRow {
  if (!entry.permission) {
    return {
      action: text.notRecorded,
      count: entry.count,
      id: `unknown-${index}`,
      module: text.unknownPermissionLabel,
    };
  }
  const label = nexusServerPermissionLabel(locale, entry.permission);
  return {
    action: label.action ?? text.defaultAction,
    count: entry.count,
    description: label.description,
    id: entry.permission,
    module: label.module,
  };
}

type NexusAuditDenialsProps = {
  administrationHref?: string;
};

export function NexusAuditDenials({
  administrationHref,
}: NexusAuditDenialsProps) {
  const locale = useLocale();
  const text = auditDenialsText(locale);
  const columns = auditColumns(text);
  const windowConfig = auditWindowConfig(text);
  const [minutes, setMinutes] = useState(AUDIT_DEFAULT_WINDOW);
  const [isWindowOpen, setIsWindowOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [entries, setEntries] = useState<PermissionDenialEntry[]>([]);
  const [state, setState] = useState<"error" | "loading" | "ready">("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [loadedAt, setLoadedAt] = useState<Date>();
  const latestRequest = useRef(0);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const isSearchUpdating = searchQuery !== deferredSearchQuery;

  const load = useCallback(
    (windowMinutes: string) => {
      const request = ++latestRequest.current;
      setState("loading");
      listPermissionDenials(Number(windowMinutes))
        .then((result) => {
          if (request !== latestRequest.current) return;
          setEntries(result.data);
          setLoadedAt(new Date());
          setState("ready");
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current) return;
          setErrorMessage(apiErrorMessage(error, text.errorLabel));
          setState("error");
        });
    },
    [text.errorLabel],
  );

  useEffect(() => {
    load(minutes);
    return () => {
      latestRequest.current += 1;
    };
  }, [load, minutes]);

  const denials = useMemo(
    () =>
      entries
        .map((entry, index) => denialRow(locale, text, entry, index))
        .toSorted(
          (first, second) =>
            second.count - first.count ||
            first.module.localeCompare(second.module, locale),
        ),
    [entries, locale, text],
  );
  const filtered = useMemo(() => {
    const query = normalizeWorkspaceSearch(deferredSearchQuery);
    if (!query) return denials;
    return denials.filter((denial) =>
      normalizeWorkspaceSearch(`${denial.module} ${denial.action}`).includes(
        query,
      ),
    );
  }, [deferredSearchQuery, denials]);

  const isLoading = state === "loading";
  /*
   * Figures only show from records that were really read; while loading or after a failure the
   * summary waits instead of showing zero.
   */
  const isReady = state === "ready";
  const totalDenials = denials.reduce((sum, denial) => sum + denial.count, 0);
  const highestCount = denials[0]?.count ?? 0;
  const windowLabel =
    text.windowOptions[minutes as (typeof windowValues)[number]] ??
    text.windowOptions["60"];
  const hasActiveFilters =
    searchQuery !== "" || minutes !== AUDIT_DEFAULT_WINDOW;
  const resetFilters = () => {
    setSearchQuery("");
    setMinutes(AUDIT_DEFAULT_WINDOW);
  };

  const rows = filtered.map((denial) => ({
    cells: {
      kind: <NexusWorkspaceTableText>{denial.action}</NexusWorkspaceTableText>,
      primary: (
        <NexusWorkspaceTablePrimary
          subtitle={denial.description}
          title={denial.module}
        />
      ),
      signal: (
        <NexusWorkspaceTableSignal
          primary={denial.count}
          secondary={text.timesDenied}
          tone="danger"
        />
      ),
    },
    id: denial.id,
    mobile: (
      <NexusWorkspaceMobileCard
        action={null}
        eyebrow={
          <NexusWorkspaceTableBadge tone="danger">
            {denial.count} {text.timesDenied}
          </NexusWorkspaceTableBadge>
        }
        meta={
          <dl>
            <div>
              <dt>{text.columnAction}</dt>
              <dd>{denial.action}</dd>
            </div>
          </dl>
        }
        title={denial.module}
      >
        {denial.description ? (
          <NexusWorkspaceMobileSubtitle>
            {denial.description}
          </NexusWorkspaceMobileSubtitle>
        ) : null}
      </NexusWorkspaceMobileCard>
    ),
  }));

  return (
    <NexusWorkspacePage
      description={text.description}
      descriptionId="audit-denials-description"
      meta={loadedAt ? formatPageUpdatedLabel(loadedAt) : undefined}
      title={text.title}
      titleId="audit-denials-title"
    >
      {administrationHref ? (
        <NexusWorkspaceBreadcrumb
          locale={locale}
          current={text.title}
          trail={[{ href: administrationHref, label: text.administration }]}
        />
      ) : null}

      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusAdministrationIcon name="shield" />,
            id: "total-denials",
            label: text.totalDenials,
            tone: "needs-fix",
            unit: text.totalDenialsUnit,
            value: isReady ? totalDenials : null,
          },
          {
            icon: <NexusAdministrationIcon name="key" />,
            id: "denied-permissions",
            label: text.affectedPermissions,
            tone: "waiting",
            unit: text.affectedPermissionsUnit,
            value: isReady ? denials.length : null,
          },
          {
            icon: <NexusAdministrationIcon name="clock" />,
            id: "highest-denial",
            label: text.highestDenial,
            tone: "completed",
            unit: text.highestDenialUnit,
            value: isReady ? highestCount : null,
          },
        ]}
        unavailable={state === "error"}
      />

      <NexusWorkspaceCatalog
        className={styles.catalog}
        labelledBy="audit-denials-table-title"
      >
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={text.searchLabel}
            name="audit-denials-search"
            onValueChange={setSearchQuery}
            placeholder={text.searchPlaceholder}
            value={searchQuery}
          />
          <NexusWorkspaceSelect
            config={windowConfig}
            isOpen={isWindowOpen}
            name="audit-window"
            onOpenChange={setIsWindowOpen}
            onValueChange={setMinutes}
            placement="top-on-narrow"
            value={minutes}
          />
        </NexusWorkspaceToolbar>

        {state === "error" ? null : (
          <NexusWorkspaceResultMeta
            locale={locale}
            isUpdating={isSearchUpdating}
            onResetFilters={hasActiveFilters ? resetFilters : undefined}
            resultLabel={fill(text.resultLabel, {
              count: filtered.length,
            })}
            updatingLabel={text.updatingLabel}
          />
        )}

        <NexusWorkspaceTableSection
          guidance={text.guidance}
          summary={
            state === "error"
              ? windowLabel
              : fill(text.summary, {
                  shown: filtered.length,
                  total: denials.length,
                  window: windowLabel,
                })
          }
          title={text.tableTitle}
          titleId="audit-denials-table-title"
        >
          {state === "error" ? (
            <NexusWorkspaceLoadError
              locale={locale}
              description={errorMessage ?? text.errorLabel}
              onRetry={() => load(minutes)}
              title={text.loadErrorTitle}
            />
          ) : (
            <NexusWorkspaceRecordTable
              locale={locale}
              caption={text.tableCaption}
              columns={columns}
              empty={
                <NexusWorkspaceEmptyState
                  locale={locale}
                  description={
                    denials.length === 0
                      ? text.emptyNoneDescription
                      : text.emptyFilteredDescription
                  }
                  onResetFilters={hasActiveFilters ? resetFilters : undefined}
                  title={
                    denials.length === 0
                      ? text.emptyNoneTitle
                      : text.emptyFilteredTitle
                  }
                />
              }
              isLoading={isSearchUpdating || isLoading}
              pagination={null}
              rows={rows}
            />
          )}
        </NexusWorkspaceTableSection>
      </NexusWorkspaceCatalog>
    </NexusWorkspacePage>
  );
}
