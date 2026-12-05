"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cn } from "cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

const Select = SelectPrimitive.Root;

function SelectTrigger({
  className,
  children,
  ...props
}: SelectPrimitive.Trigger.Props) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "flex min-h-[2.85rem] w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-input bg-background px-3.5 py-2.5 text-left text-sm text-[#516278] transition-colors outline-none hover:border-[#9eafc4] hover:text-primary focus-visible:outline-3 focus-visible:outline-[var(--color-brand-gold)] focus-visible:outline-offset-2 data-popup-open:border-primary data-popup-open:text-primary data-popup-open:shadow-[0_0_0_0.2rem_rgb(8_40_92/11%)]",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon
        data-slot="select-icon"
        className="grid size-4 shrink-0 place-items-center text-current transition-transform duration-150 [[data-popup-open]_&]:rotate-180"
      >
        <ChevronDownIcon className="size-4" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  side = "bottom",
  align = "start",
  sideOffset = 8,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<SelectPrimitive.Positioner.Props, "side" | "align" | "sideOffset">) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        align={align}
        className="z-[150]"
        side={side}
        sideOffset={sideOffset}
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "min-w-[max(var(--anchor-width),12rem)] max-w-[calc(100vw-2rem)] max-h-[min(18rem,calc(100vh-2rem))] overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-[#d4deea] bg-popover p-1.5 text-popover-foreground shadow-[0_1rem_2.5rem_rgb(5_28_67/14%),0_0.2rem_0.55rem_rgb(5_28_67/7%)] outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
            className,
          )}
          {...props}
        >
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "grid min-h-[2.55rem] w-full cursor-pointer grid-cols-[minmax(0,1fr)_1rem] items-center gap-3 rounded-[0.48rem] px-3 py-2.5 text-left text-[0.82rem] font-[540] leading-[1.3] text-[#30445f] outline-none select-none transition-colors data-highlighted:bg-[#f1f5fa] data-highlighted:text-primary data-selected:bg-[#e9f0fb] data-selected:font-[680] data-selected:text-primary data-highlighted:data-selected:bg-[#dfeafb] mt-0.5 first:mt-0",
        className,
      )}
      {...props}
    >
      <span className="min-w-0">{children}</span>
      <SelectPrimitive.ItemIndicator className="grid size-4 place-items-center text-primary">
        <CheckIcon className="size-4 stroke-2" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

const SelectValue = SelectPrimitive.Value;
const SelectItemText = SelectPrimitive.ItemText;

export {
  Select,
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectTrigger,
  SelectValue,
};
