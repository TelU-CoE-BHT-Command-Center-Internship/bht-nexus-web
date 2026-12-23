"use client";

import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectTrigger,
} from "@/components/ui/select";

export type NexusSelectOption = {
  description?: string;
  label: string;
  tone?: "completed" | "needs-fix" | "neutral" | "waiting";
  value: string;
};

export type NexusSelectConfig = {
  defaultValue: string;
  id: string;
  label: string;
  options: readonly [NexusSelectOption, ...NexusSelectOption[]];
};

type NexusWorkspaceSelectProps = {
  config: NexusSelectConfig;
  isOpen: boolean;
  /** Optional icon before the value, for controls that need a type marker. */
  leadingIcon?: ReactNode;
  name: string;
  onOpenChange: (isOpen: boolean) => void;
  onValueChange: (value: string) => void;
  placement?: "bottom" | "top" | "top-on-narrow";
  value: string;
};

const MENU_MIN_WIDTH_BY_FILTER: Record<string, string> = {
  completeness: "min-w-[max(var(--anchor-width),14rem)]",
  indicator: "min-w-[max(var(--anchor-width),21rem)]",
  "monitoring-progress-category": "min-w-[max(var(--anchor-width),18rem)]",
  period: "min-w-[max(var(--anchor-width),20rem)]",
  quartile: "min-w-[max(var(--anchor-width),14rem)]",
  sort: "min-w-[max(var(--anchor-width),14rem)]",
  status: "min-w-[max(var(--anchor-width),14rem)]",
  year: "min-w-[max(var(--anchor-width),12rem)]",
};

const TONE_DOT_CLASSES: Record<
  NonNullable<NexusSelectOption["tone"]>,
  string
> = {
  completed: "bg-[#315ca8] shadow-[0_0_0_0.2rem_rgb(49_92_168/11%)]",
  "needs-fix":
    "bg-[var(--color-brand-red)] shadow-[0_0_0_0.2rem_rgb(215_25_63/11%)]",
  neutral: "bg-[#8291a5] shadow-[0_0_0_0.2rem_rgb(130_145_165/13%)]",
  waiting: "bg-[#d98508] shadow-[0_0_0_0.2rem_rgb(217_133_8/13%)]",
};

export function NexusWorkspaceSelect({
  config,
  isOpen,
  leadingIcon,
  name,
  onOpenChange,
  onValueChange,
  placement = "bottom",
  value,
}: NexusWorkspaceSelectProps) {
  const selectedOption =
    config.options.find((option) => option.value === value) ??
    config.options[0];
  const hasDescriptions = config.options.some((option) => option.description);
  const wrapsValue =
    hasDescriptions || config.id === "monitoring-progress-category";
  const menuWidthClass =
    MENU_MIN_WIDTH_BY_FILTER[config.id] ??
    "min-w-[max(var(--anchor-width),12rem)]";

  return (
    <div className="relative min-w-0">
      <Select<string>
        name={name}
        onOpenChange={onOpenChange}
        onValueChange={(nextValue) => {
          if (nextValue !== null) onValueChange(nextValue);
        }}
        open={isOpen}
        value={value}
      >
        <SelectTrigger
          aria-label={config.label}
          className={hasDescriptions ? "min-h-[3.65rem]" : undefined}
        >
          <span className="flex min-w-0 items-center gap-2">
            {leadingIcon ? (
              <span
                aria-hidden="true"
                className="grid size-[1.05rem] shrink-0 place-items-center text-[#6a7c93] [&_svg]:size-[1.05rem] [&_svg]:stroke-current [&_svg]:stroke-[1.7] [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]"
              >
                {leadingIcon}
              </span>
            ) : null}
            <span className="grid min-w-0 gap-[0.12rem]">
              <span
                className={`min-w-0 text-[clamp(0.76rem,0.85vw,0.84rem)] font-[570] leading-[1.25] text-[#243752] ${
                  wrapsValue
                    ? "overflow-visible whitespace-normal [overflow-wrap:anywhere]"
                    : "truncate"
                }`}
              >
                {selectedOption.label}
              </span>
              {selectedOption.description ? (
                <span
                  className={`min-w-0 text-[0.72rem] font-medium leading-[1.2] text-muted-foreground ${
                    hasDescriptions
                      ? "overflow-visible whitespace-normal [overflow-wrap:anywhere]"
                      : "truncate"
                  }`}
                >
                  {selectedOption.description}
                </span>
              ) : null}
            </span>
          </span>
        </SelectTrigger>

        <SelectContent
          className={menuWidthClass}
          side={placement === "top" ? "top" : "bottom"}
        >
          {config.options.map((option) => (
            <SelectItem
              className={hasDescriptions ? "min-h-[3.35rem]" : undefined}
              key={option.value}
              value={option.value}
            >
              <span className="flex min-w-0 items-center gap-[0.6rem]">
                {option.tone ? (
                  <span
                    aria-hidden="true"
                    className={`size-[0.52rem] shrink-0 rounded-full ${TONE_DOT_CLASSES[option.tone]}`}
                  />
                ) : null}
                <span className="grid min-w-0 gap-[0.12rem]">
                  <SelectItemText
                    className={`min-w-0 ${
                      wrapsValue
                        ? "overflow-visible whitespace-normal [overflow-wrap:anywhere]"
                        : "truncate"
                    }`}
                  >
                    {option.label}
                  </SelectItemText>
                  {option.description ? (
                    <span className="min-w-0 overflow-visible text-[0.72rem] font-medium leading-[1.25] text-muted-foreground whitespace-normal [overflow-wrap:anywhere]">
                      {option.description}
                    </span>
                  ) : null}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
