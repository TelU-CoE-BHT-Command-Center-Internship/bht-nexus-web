"use client";

import { InfoIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type NexusWorkspaceInfoHintProps = {
  label: string;
  text: string;
};

export function NexusWorkspaceInfoHint({
  label,
  text,
}: NexusWorkspaceInfoHintProps) {
  return (
    <span className="inline-flex flex-none">
      <Popover>
        <PopoverTrigger
          aria-label={label}
          className="inline-flex size-5 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--color-nexus-text-subtle)] transition-colors hover:bg-[#eef2f8] hover:text-primary focus-visible:outline-2 focus-visible:outline-[var(--color-brand-gold)] focus-visible:outline-offset-2 data-popup-open:bg-[#eef2f8] data-popup-open:text-primary"
          type="button"
        >
          <InfoIcon aria-hidden="true" className="size-4 stroke-[1.5]" />
        </PopoverTrigger>
        <PopoverContent>
          <strong className="text-[0.68rem] font-bold text-card-foreground">
            {label}
          </strong>
          <span>{text}</span>
        </PopoverContent>
      </Popover>
    </span>
  );
}
