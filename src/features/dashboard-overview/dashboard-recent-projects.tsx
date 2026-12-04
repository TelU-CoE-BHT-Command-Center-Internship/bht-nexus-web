import styles from "@/features/dashboard-overview/dashboard-overview.module.css";
import { NexusDashboardOverviewIcon } from "@/features/dashboard-overview/dashboard-overview-icons";
import type { NexusDashboardOverviewContent } from "@/features/dashboard-overview/dashboard-overview-types";
import { dashboardText } from "@/features/dashboard-overview/dashboard-text";
import type { Locale } from "@/i18n/locales";

type RecentProjectsProps = {
  content: Pick<
    NexusDashboardOverviewContent,
    | "recentProjects"
    | "recentProjectsActionLabel"
    | "recentProjectsColumns"
    | "recentProjectsTitle"
  >;
  locale: Locale;
};

export function NexusDashboardRecentProjects({
  content,
  locale,
}: RecentProjectsProps) {
  const words = dashboardText(locale).recentProjects;

  return (
    <section
      aria-labelledby="recent-projects-title"
      className={`${styles.panel} ${styles.recentProjectsPanel}`}
    >
      <div className={styles.projectsHeader}>
        <h2 id="recent-projects-title">{content.recentProjectsTitle}</h2>
        {content.recentProjects.length > 0 ? (
          <span className={styles.projectsAction}>
            {content.recentProjectsActionLabel}
            <NexusDashboardOverviewIcon name="arrow-right" />
          </span>
        ) : null}
      </div>

      {content.recentProjects.length === 0 ? (
        <p className={styles.panelEmptyState}>{words.emptyState}</p>
      ) : (
        <div className={styles.projectsTableWrap}>
          <table className={styles.projectsTable}>
            <thead>
              <tr>
                <th scope="col">{content.recentProjectsColumns.project}</th>
                <th scope="col">
                  {content.recentProjectsColumns.leadResearcher}
                </th>
                <th scope="col">{content.recentProjectsColumns.status}</th>
                <th scope="col">{content.recentProjectsColumns.updatedAt}</th>
              </tr>
            </thead>
            <tbody>
              {content.recentProjects.map((project) => (
                <tr key={project.id}>
                  <th scope="row">{project.title}</th>
                  <td data-label={content.recentProjectsColumns.leadResearcher}>
                    {project.leadResearcher}
                  </td>
                  <td data-label={content.recentProjectsColumns.status}>
                    <span
                      className={styles.projectStatus}
                      data-status={project.status}
                    >
                      {words.projectStatuses[project.status]}
                    </span>
                  </td>
                  <td data-label={content.recentProjectsColumns.updatedAt}>
                    <time>{project.updatedAt}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
