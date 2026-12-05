import type { ReactNode } from "react";

type NexusWorkspaceTableSectionProps = {
  children: ReactNode;
  guidance: string;
  /** Result summary; emptied while the list cannot be loaded yet. */
  summary?: ReactNode;
  title: string;
  titleId: string;
};

export function NexusWorkspaceTableSection({
  children,
  guidance,
  summary,
  title,
  titleId,
}: NexusWorkspaceTableSectionProps) {
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-3.5">
      <header className="flex items-end justify-between px-0.5 max-[64rem]:items-start max-[48rem]:grid max-[48rem]:gap-[0.55rem]">
        <div>
          <h3
            className="m-0 text-base font-bold tracking-[-0.01em] leading-[1.35] text-[#171d2f]"
            id={titleId}
          >
            {title}
          </h3>
          {summary ? (
            <p className="mt-[0.2rem] mb-0 text-xs leading-normal text-muted-foreground">
              {summary}
            </p>
          ) : null}
        </div>
        <p className="mt-[0.2rem] mb-0 max-w-[31rem] text-right text-xs leading-normal text-muted-foreground max-[64rem]:max-w-[24rem] max-[48rem]:max-w-none max-[48rem]:text-left">
          {guidance}
        </p>
      </header>

      <div className="w-full min-w-0 overflow-visible rounded-[0.875rem] border border-[var(--color-nexus-border-soft)] bg-[var(--color-nexus-surface)] shadow-[0_1px_3px_rgb(16_24_40/4%)]">
        {children}
      </div>
    </section>
  );
}
