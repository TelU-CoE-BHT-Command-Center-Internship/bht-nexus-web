"use client";

import { usePathname } from "next/navigation";
import {
  Fragment,
  type ReactNode,
  type TransitionEvent,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { NexusDashboardHeader } from "@/components/shell/dashboard-header";
import styles from "@/components/shell/dashboard-shell.module.css";
import type { NexusDashboardShellContent } from "@/components/shell/dashboard-shell-content";
import { NexusDashboardSidebar } from "@/components/shell/dashboard-sidebar";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { useLocale } from "@/i18n/use-locale";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";

type NexusDashboardShellProps = {
  children: ReactNode;
  content: NexusDashboardShellContent;
};

type DashboardPanel = "notifications" | "profile";

export function NexusDashboardShell({
  children,
  content,
}: NexusDashboardShellProps) {
  const locale = useLocale();
  const pathname = usePathname();
  const { scopeKey } = useNexusClusterScope();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSidebarTransitioning, setIsSidebarTransitioning] = useState(false);
  const [openPanel, setOpenPanel] = useState<DashboardPanel | null>(null);
  const activeNavigationItem = content.navigationGroups
    .flatMap((group) => group.items)
    .find((item) => item.activeHrefs.includes(pathname));
  const activeRouteAccess = content.routeAccess.find((item) =>
    item.activeHrefs.includes(pathname),
  );
  const pageTitle =
    activeNavigationItem?.label ??
    activeRouteAccess?.label ??
    content.defaultPageTitle;
  const accessDenied = Boolean(
    activeRouteAccess?.implemented && !activeRouteAccess.allowed,
  );

  /*
   * A page restored by the browser through Back/Forward (from cache or bfcache) is reloaded so the
   * session is checked again; after sign-out, workspace content is not shown from cache.
   */
  useEffect(() => {
    const [navigation] = performance.getEntriesByType("navigation") as
      | PerformanceNavigationTiming[]
      | [];
    if (navigation?.type === "back_forward") {
      window.location.reload();
      return;
    }
    const revalidateRestoredPage = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", revalidateRestoredPage);
    return () => window.removeEventListener("pageshow", revalidateRestoredPage);
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen]);

  useLayoutEffect(() => {
    if (pathname) {
      document.scrollingElement?.scrollTo({ left: 0, top: 0 });
      setIsMobileMenuOpen(false);
      setOpenPanel(null);
    }
  }, [pathname]);

  function closeTransientUi() {
    setIsMobileMenuOpen(false);
    setOpenPanel(null);
  }

  function togglePanel(panel: DashboardPanel) {
    setOpenPanel((currentPanel) => (currentPanel === panel ? null : panel));
  }

  function toggleSidebar() {
    if (isSidebarTransitioning) {
      return;
    }

    setIsSidebarTransitioning(
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    setIsSidebarCollapsed((collapsed) => !collapsed);
  }

  function finishSidebarTransition(event: TransitionEvent<HTMLDivElement>) {
    if (
      event.currentTarget === event.target &&
      event.propertyName === "grid-template-columns"
    ) {
      setIsSidebarTransitioning(false);
    }
  }

  return (
    <div
      className={styles.shell}
      data-mobile-menu-open={isMobileMenuOpen}
      data-nexus-workspace-shell=""
      data-sidebar-collapsed={isSidebarCollapsed}
      data-sidebar-transitioning={isSidebarTransitioning}
      onTransitionEnd={finishSidebarTransition}
    >
      <button
        aria-hidden={!isMobileMenuOpen}
        aria-label={content.closeMenuLabel}
        className={styles.backdrop}
        onClick={closeTransientUi}
        tabIndex={isMobileMenuOpen ? 0 : -1}
        type="button"
      />

      <NexusDashboardSidebar
        content={content}
        isCollapsed={isSidebarCollapsed}
        isTransitioning={isSidebarTransitioning}
        onCloseMobileMenu={() => setIsMobileMenuOpen(false)}
        onToggle={toggleSidebar}
        pathname={pathname}
      />

      <NexusDashboardHeader
        content={content}
        isMobileMenuOpen={isMobileMenuOpen}
        onClosePanel={() => setOpenPanel(null)}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onTogglePanel={togglePanel}
        openPanel={openPanel}
        pageTitle={pageTitle}
      />

      <main className={styles.main} id="main-content" tabIndex={-1}>
        {accessDenied ? (
          <NexusWorkspaceNoAccess
            locale={locale}
            description={content.accessDeniedDescription}
            eyebrow={content.accessDeniedEyebrow}
            returnHref={content.homeHref}
            returnLabel={content.accessDeniedReturnLabel}
            title={content.accessDeniedTitle}
          />
        ) : (
          <Fragment key={scopeKey}>{children}</Fragment>
        )}
      </main>
    </div>
  );
}
