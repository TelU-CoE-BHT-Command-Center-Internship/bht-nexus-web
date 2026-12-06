"use client";

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { useLocale } from "@/i18n/use-locale";

type PaginationItem = number | "ellipsis-end" | "ellipsis-start";

type NexusTablePaginationProps = {
  currentPage: number;
  itemCount: number;
  navigationLabel: string;
  nextPageLabel: string;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (value: string) => void;
  pageLabel: string;
  pageSizeConfig?: NexusSelectConfig;
  pageSizeValue: string;
  previousPageLabel: string;
  rangePrefix: string;
  totalUnit: string;
};

function getPaginationItems(
  currentPage: number,
  totalPages: number,
): PaginationItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 3) {
    return [1, 2, 3, 4, "ellipsis-end", totalPages];
  }
  if (currentPage >= totalPages - 2) {
    return [
      1,
      "ellipsis-start",
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [
    1,
    "ellipsis-start",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis-end",
    totalPages,
  ];
}

export function NexusTablePagination({
  currentPage,
  itemCount,
  navigationLabel,
  nextPageLabel,
  onPageChange,
  onPageSizeChange,
  pageLabel,
  pageSizeConfig,
  pageSizeValue,
  previousPageLabel,
  rangePrefix,
  totalUnit,
}: NexusTablePaginationProps) {
  const locale = useLocale();
  const [isPageSizeOpen, setIsPageSizeOpen] = useState(false);
  const pageSize = Number(pageSizeValue);
  const effectivePrefix =
    locale === "en" && rangePrefix === "Menampilkan" ? "Showing" : rangePrefix;
  const rangeConnector = locale === "en" ? "of" : "dari";
  const totalPages = Math.max(1, Math.ceil(itemCount / pageSize));
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, itemCount);
  const paginationItems = getPaginationItems(safeCurrentPage, totalPages);
  const hasPageSizeControl = Boolean(pageSizeConfig && onPageSizeChange);

  const changePage = (page: number) => {
    onPageChange(Math.min(Math.max(page, 1), totalPages));
  };

  return (
    <footer
      className={`grid min-h-[4.25rem] flex-none items-center border-t border-[var(--color-nexus-border-soft)] px-4 py-3 max-[44rem]:gap-3 max-[44rem]:p-[0.85rem] ${
        hasPageSizeControl
          ? "grid-cols-[minmax(10rem,1fr)_auto_minmax(10rem,1fr)] max-[44rem]:grid-cols-[1fr_auto] max-[26rem]:grid-cols-1"
          : "grid-cols-[minmax(8rem,1fr)_auto] max-[44rem]:gap-2"
      }`}
    >
      <p
        className={`m-0 text-[0.72rem] text-muted-foreground ${
          hasPageSizeControl ? "max-[44rem]:col-span-full" : ""
        }`}
      >
        {effectivePrefix} {itemCount === 0 ? 0 : startIndex + 1}–{endIndex}{" "}
        {rangeConnector} {itemCount} {totalUnit}
      </p>

      <nav
        aria-label={navigationLabel}
        className={`flex items-center gap-[0.4rem] ${
          hasPageSizeControl
            ? "max-[44rem]:justify-self-start"
            : "max-[44rem]:justify-self-end"
        }`}
      >
        <Button
          aria-label={previousPageLabel}
          className="h-8 min-w-8 rounded-[0.45rem] border border-border bg-transparent px-0 text-muted-foreground hover:bg-muted hover:text-foreground"
          disabled={safeCurrentPage === 1 || itemCount === 0}
          onClick={() => changePage(safeCurrentPage - 1)}
          size="icon-sm"
          suppressHydrationWarning
          type="button"
          variant="outline"
        >
          <ArrowLeftIcon className="size-4 stroke-[1.45]" />
        </Button>
        <div className="flex items-center gap-[0.2rem]">
          {paginationItems.map((item) =>
            typeof item !== "number" ? (
              <span
                aria-hidden="true"
                className="px-[0.2rem] text-[0.65rem] text-[var(--color-nexus-text-subtle)] max-[44rem]:hidden"
                key={item}
              >
                •••
              </span>
            ) : (
              <Button
                aria-current={item === safeCurrentPage ? "page" : undefined}
                aria-label={`${pageLabel} ${item}`}
                className={`h-8 min-w-8 rounded-[0.45rem] border px-2 text-[0.72rem] ${
                  item === safeCurrentPage
                    ? "border-transparent bg-[var(--color-nexus-accent)] font-bold text-white hover:bg-[var(--color-nexus-accent)]/90"
                    : "border-transparent bg-transparent font-normal text-muted-foreground hover:bg-muted hover:text-foreground max-[44rem]:hidden"
                }`}
                disabled={itemCount === 0}
                key={item}
                onClick={() => changePage(item)}
                size="sm"
                suppressHydrationWarning
                type="button"
                variant="ghost"
              >
                {item}
              </Button>
            ),
          )}
        </div>
        <Button
          aria-label={nextPageLabel}
          className="h-8 min-w-8 rounded-[0.45rem] border border-border bg-transparent px-0 text-muted-foreground hover:bg-muted hover:text-foreground"
          disabled={safeCurrentPage === totalPages || itemCount === 0}
          onClick={() => changePage(safeCurrentPage + 1)}
          size="icon-sm"
          suppressHydrationWarning
          type="button"
          variant="outline"
        >
          <ArrowRightIcon className="size-4 stroke-[1.45]" />
        </Button>
      </nav>

      {pageSizeConfig && onPageSizeChange ? (
        <div className="min-w-[8.8rem] justify-self-end max-[44rem]:min-w-32 max-[26rem]:w-full max-[26rem]:justify-self-stretch">
          <NexusWorkspaceSelect
            config={pageSizeConfig}
            isOpen={isPageSizeOpen}
            name={`workspace-${pageSizeConfig.id}`}
            onOpenChange={setIsPageSizeOpen}
            onValueChange={onPageSizeChange}
            placement="top"
            value={pageSizeValue}
          />
        </div>
      ) : null}
    </footer>
  );
}
