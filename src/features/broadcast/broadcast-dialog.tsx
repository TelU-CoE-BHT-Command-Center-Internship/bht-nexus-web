"use client";

import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useEffect,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NexusBroadcastIcon,
  type NexusBroadcastIconName,
} from "./broadcast-icons";

type NexusBroadcastDialogProps = {
  children: ReactNode;
  closeLabel: string;
  description: string;
  footer: ReactNode;
  icon?: NexusBroadcastIconName;
  /** Element that gets focus when the dialog opens; defaults to the first control. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** When set, the dialog content becomes a form that Enter submits. */
  onSubmit?: () => void;
  size?: "compact" | "regular";
  title: string;
};

export function NexusBroadcastDialog({
  children,
  closeLabel,
  description,
  footer,
  icon,
  initialFocusRef,
  onClose,
  onSubmit,
  size = "regular",
  title,
}: NexusBroadcastDialogProps) {
  useEffect(() => {
    initialFocusRef?.current?.focus();
  }, [initialFocusRef]);

  const content = (
    <>
      <header className="flex flex-none items-start gap-[0.9rem]">
        {icon ? (
          <span
            aria-hidden="true"
            className="grid size-[2.6rem] shrink-0 place-items-center rounded-xl bg-[linear-gradient(145deg,#eef4fd,#dce8f8)] text-primary [&_svg]:size-[1.3rem] [&_svg]:stroke-current [&_svg]:stroke-[1.7]"
          >
            <NexusBroadcastIcon name={icon} />
          </span>
        ) : null}
        <div className="min-w-0 flex-auto">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="mt-[0.35rem]">
            {description}
          </DialogDescription>
        </div>
        <Button
          aria-label={closeLabel}
          className="-mt-1 -mr-1 size-[2.35rem] shrink-0 rounded-full border border-border bg-[#f2f4f7] text-muted-foreground hover:bg-[#e6e9ef] hover:text-[var(--color-nexus-text)]"
          onClick={onClose}
          size="icon"
          type="button"
          variant="ghost"
        >
          <NexusBroadcastIcon name="close" />
        </Button>
      </header>
      <div className="mt-5 grid min-h-0 content-start gap-4 overflow-y-auto overscroll-contain">
        {children}
      </div>
      <footer className="mt-5 flex flex-none flex-wrap items-center justify-end gap-[0.65rem] border-t border-[var(--color-nexus-border-soft)] pt-[1.1rem] max-[30rem]:flex-col-reverse max-[30rem]:items-stretch max-[30rem]:[&>*]:w-full [&>[data-align='start']]:mr-auto max-[30rem]:[&>[data-align='start']]:mr-0 [&_svg]:size-4 [&_svg]:shrink-0">
        {footer}
      </footer>
    </>
  );

  return (
    <Dialog
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open
    >
      <DialogContent
        className={`flex max-h-[calc(100dvh-2rem)] min-h-0 flex-col gap-0 overflow-hidden p-[1.6rem] pb-[1.35rem] sm:max-w-none max-[30rem]:p-[1.25rem_1.1rem_1.1rem] ${
          size === "compact"
            ? "w-[min(calc(100%-2rem),30rem)]"
            : "w-[min(calc(100%-2rem),34rem)]"
        }`}
        initialFocus={initialFocusRef}
        showCloseButton={false}
      >
        {onSubmit ? (
          <form
            className="flex min-h-0 flex-col"
            noValidate
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            {content}
          </form>
        ) : (
          <div className="flex min-h-0 flex-col">{content}</div>
        )}
      </DialogContent>
    </Dialog>
  );
}
