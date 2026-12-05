"use client";

import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

type NexusProfileModalProps = {
  children: ReactNode;
  closeLabel: string;
  description: string;
  onClose: () => void;
  title: string;
};

/**
 * Centred pop-up frame for editing a personal profile. Content scrolls inside the panel and the
 * action row stays reachable.
 */
export function NexusProfileModal({
  children,
  closeLabel,
  description,
  onClose,
  title,
}: NexusProfileModalProps) {
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open
    >
      <DialogContent
        className="flex max-h-[min(calc(100dvh-2.5rem),45rem)] min-h-0 w-[min(100%-2rem,43.75rem)] flex-col gap-0 p-8 pb-6 sm:max-w-none max-[48rem]:max-h-[calc(100dvh-1.5rem)] max-[48rem]:p-[1.5rem_1.15rem_1.15rem]"
        showCloseButton={false}
      >
        <header className="mb-6 flex-none pr-12 max-[48rem]:mb-[1.15rem] max-[48rem]:pr-10">
          <DialogTitle className="text-[1.35rem] leading-[1.3] max-[48rem]:text-[1.15rem]">
            {title}
          </DialogTitle>
          <DialogDescription className="mt-[0.4rem] text-[0.8rem] leading-[1.6]">
            {description}
          </DialogDescription>
        </header>
        <Button
          aria-label={closeLabel}
          className="absolute top-[1.35rem] right-[1.35rem] size-10 rounded-full border border-border bg-[#f2f4f7] text-muted-foreground hover:bg-[#e6e9ef] hover:text-[var(--color-nexus-text)] max-[48rem]:top-4 max-[48rem]:right-4 max-[48rem]:size-9"
          onClick={onClose}
          size="icon"
          type="button"
          variant="ghost"
        >
          <XIcon className="size-4" />
        </Button>
        {children}
      </DialogContent>
    </Dialog>
  );
}
