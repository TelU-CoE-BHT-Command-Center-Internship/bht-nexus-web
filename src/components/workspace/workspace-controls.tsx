"use client";

import { SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type NexusWorkspaceTab = {
  /** The count is only shown when the number means something for that tab. */
  count?: number;
  id: string;
  label: string;
};

type NexusWorkspaceSearchProps = {
  label: string;
  name: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  value: string;
};

type NexusWorkspaceTabsProps = {
  activeId: string;
  label: string;
  onActiveChange: (id: string) => void;
  panelId: string;
  tabs: readonly NexusWorkspaceTab[];
};

/**
 * Search and filter row of a workspace page. All pages use this frame so control height, spacing
 * and the way the row narrows stay the same everywhere, with no page setting its own column widths.
 */
export function NexusWorkspaceToolbar({
  children,
  id,
  role,
}: {
  children: ReactNode;
  /** Filled when this row is also the panel of a row of tabs. */
  id?: string;
  role?: "tabpanel";
}) {
  return (
    <div
      className="grid min-w-0 grid-cols-[minmax(14rem,1.7fr)_repeat(auto-fit,minmax(12.25rem,1fr))] gap-[0.7rem] max-[42rem]:grid-cols-1 [&>*]:min-w-0 [[data-slot=tabs]+&]:pt-4 [&:has(+section)]:mb-[1.1rem]"
      id={id}
      role={role}
    >
      {children}
    </div>
  );
}

export function NexusWorkspaceSearch({
  label,
  name,
  onValueChange,
  placeholder,
  value,
}: NexusWorkspaceSearchProps) {
  return (
    <label className="group flex min-h-[2.85rem] min-w-0 items-center gap-[0.7rem] rounded-lg border border-[#cfd9e6] bg-white px-[0.85rem] text-[#516278] transition-colors hover:border-[#9eafc4] hover:text-primary focus-within:border-primary focus-within:text-primary focus-within:shadow-[0_0_0_0.2rem_rgb(8_40_92/11%)]">
      <span className="sr-only">{label}</span>
      <SearchIcon
        aria-hidden="true"
        className="size-[1.15rem] shrink-0 stroke-[1.75]"
      />
      <input
        autoComplete="off"
        className="h-full w-full min-w-0 border-0 bg-transparent p-0 text-[clamp(0.76rem,0.85vw,0.84rem)] font-[540] leading-[1.25] text-[#243752] outline-none placeholder:text-[#77869a] placeholder:opacity-100"
        name={name}
        onChange={(event) => onValueChange(event.currentTarget.value)}
        placeholder={placeholder}
        type="search"
        value={value}
      />
    </label>
  );
}

export function NexusWorkspaceTabs({
  activeId,
  label,
  onActiveChange,
  panelId,
  tabs,
}: NexusWorkspaceTabsProps) {
  return (
    <Tabs
      onValueChange={(nextValue) => {
        if (typeof nextValue === "string") onActiveChange(nextValue);
      }}
      value={activeId}
    >
      <TabsList aria-label={label}>
        {tabs.map((tab) => (
          <TabsTrigger
            aria-controls={panelId}
            className="group"
            key={tab.id}
            value={tab.id}
          >
            <span>{tab.label}</span>
            {tab.count === undefined ? null : (
              <span className="grid h-[1.55rem] min-w-[1.55rem] place-items-center rounded-full bg-[#edf1f6] px-[0.35rem] text-[0.7rem] leading-none font-bold text-[#53657b] tabular-nums transition-colors group-hover:bg-[#e7eefb] group-hover:text-primary group-data-active:bg-[#e7eefb] group-data-active:text-primary max-[36rem]:size-5 max-[36rem]:px-[0.2rem] max-[36rem]:text-[0.64rem]">
                {tab.count}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
