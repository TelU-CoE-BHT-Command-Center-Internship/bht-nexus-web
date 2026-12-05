"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col", className)}
      {...props}
    />
  );
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "flex min-w-0 items-end gap-[clamp(1.5rem,3.4vw,3.25rem)] overflow-x-auto border-b border-[#d9e2ed] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[36rem]:justify-between max-[36rem]:gap-1",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex min-h-[3.2rem] shrink-0 cursor-pointer items-center gap-[0.45rem] border-0 bg-transparent px-[0.1rem] pt-[0.35rem] pb-[0.85rem] text-[clamp(0.78rem,0.9vw,0.88rem)] font-[590] tracking-[-0.012em] leading-[1.2] text-[#4d5f77] transition-colors outline-none hover:text-primary data-active:font-[710] data-active:text-primary after:absolute after:inset-x-0 after:-bottom-px after:h-[0.16rem] after:rounded-t-full after:bg-primary after:opacity-0 after:scale-x-[0.35] after:transition-all after:content-[''] data-active:after:opacity-100 data-active:after:scale-x-100 focus-visible:rounded-xs focus-visible:outline-3 focus-visible:outline-[var(--color-brand-gold)] focus-visible:outline-offset-[-0.05rem] max-[36rem]:min-h-12 max-[36rem]:gap-1.5 max-[36rem]:pb-[0.78rem] max-[36rem]:text-xs",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
