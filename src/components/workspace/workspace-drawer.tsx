"use client";

import { CheckIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { workspaceText } from "@/components/workspace/workspace-text";
import { useLocale } from "@/i18n/use-locale";

export type NexusDrawerStep = {
  active: boolean;
  complete?: boolean;
  label: string;
  number: number;
};

type NexusWorkspaceDrawerProps = {
  children: ReactNode;
  closeLabel: string;
  description: string;
  eyebrow: string;
  footer?: ReactNode;
  onClose: () => void;
  steps?: readonly NexusDrawerStep[];
  title: string;
};

export function NexusWorkspaceDrawer({
  children,
  closeLabel,
  description,
  eyebrow,
  footer,
  onClose,
  steps,
  title,
}: NexusWorkspaceDrawerProps) {
  const text = workspaceText(useLocale());

  return (
    <Sheet
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open
    >
      <SheetContent
        className="gap-0 overflow-hidden p-0"
        showCloseButton={false}
        side="right"
      >
        <header className="relative z-[2] flex flex-none items-start justify-between gap-4 border-b border-[var(--color-nexus-border-soft)] bg-[var(--color-nexus-surface)] px-[1.35rem] pt-[1.1rem] pb-[0.95rem] max-[44rem]:px-4">
          <div>
            <span className="mb-[0.2rem] block text-[0.65rem] font-[750] tracking-[0.065em] text-[#6c5dd3] uppercase">
              {eyebrow}
            </span>
            <SheetTitle className="max-[25rem]:text-base">{title}</SheetTitle>
            <SheetDescription className="mt-[0.2rem] max-[25rem]:max-w-[16rem]">
              {description}
            </SheetDescription>
          </div>
          <Button
            aria-label={closeLabel}
            className="size-9 shrink-0 rounded-[0.55rem] border border-[var(--color-nexus-border)] bg-[#f5f6f8] text-muted-foreground hover:bg-[#eceef2] hover:text-[var(--color-nexus-text)]"
            onClick={onClose}
            size="icon"
            type="button"
            variant="ghost"
          >
            <XIcon className="size-4" />
          </Button>
        </header>

        {steps ? (
          <nav
            aria-label={text.drawerStepsLabel}
            className={`relative z-[2] grid flex-none items-center border-b border-[var(--color-nexus-border-soft)] bg-[var(--color-nexus-surface)] px-[1.35rem] py-[0.65rem] before:absolute before:inset-x-[calc(1.35rem+0.72rem)] before:top-1/2 before:h-px before:bg-[#dfe4eb] before:content-[''] max-[44rem]:px-4 ${steps.length === 4 ? "grid-cols-4 max-[44rem]:items-start" : "grid-cols-3"}`}
          >
            {steps.map((step) => (
              <span
                className={`relative z-[1] flex items-center gap-[0.45rem] justify-self-center bg-[var(--color-nexus-surface)] px-2 text-[0.68rem] font-[650] first:justify-self-start first:pl-0 last:justify-self-end last:pr-0 max-[25rem]:gap-[0.3rem] max-[25rem]:text-[0.6rem] ${steps.length === 4 ? "max-[44rem]:flex-col max-[44rem]:items-center max-[44rem]:gap-1 max-[44rem]:px-[0.2rem] max-[44rem]:text-center" : ""} ${step.active ? "text-primary" : "text-[var(--color-nexus-text-subtle)]"}`}
                key={step.number}
              >
                <i
                  className={`relative z-[2] inline-flex size-[1.45rem] items-center justify-center rounded-full border text-[0.62rem] not-italic max-[25rem]:size-5 ${
                    step.complete
                      ? "border-primary bg-primary text-white"
                      : step.active
                        ? "border-[#9fb3cd] bg-[#e8eff8]"
                        : "border-[#cdd9e7] bg-[#f1f5fa]"
                  }`}
                >
                  {step.complete ? (
                    <CheckIcon className="size-3 stroke-[1.7]" />
                  ) : (
                    step.number
                  )}
                </i>
                {step.label}
              </span>
            ))}
          </nav>
        ) : null}

        <div className="grid min-h-0 flex-auto content-start auto-rows-max gap-[0.9rem] overflow-y-auto overscroll-contain px-[1.35rem] pt-4 pb-7 max-[44rem]:px-3 max-[44rem]:pt-[0.8rem] max-[44rem]:pb-6">
          {children}
        </div>
        {footer ? (
          <div className="z-[2] flex-none border-t border-[var(--color-nexus-border-soft)] bg-[var(--color-nexus-surface)] px-[1.35rem] py-[0.8rem] shadow-[0_-0.5rem_1.5rem_rgb(15_23_42/5%)] max-[44rem]:px-4 max-[44rem]:py-3">
            {footer}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
