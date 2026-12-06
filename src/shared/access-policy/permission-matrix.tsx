"use client";

import { DashboardShellIcon } from "@/components/shell/dashboard-shell-icons";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import {
  type NexusPermissionId,
  nexusAccessActions,
  nexusAccessModules,
} from "@/shared/access-policy/access-policy";
import {
  type AccessPolicyText,
  accessPolicyText,
} from "@/shared/access-policy/access-policy-text";
import styles from "@/shared/access-policy/permission-matrix.module.css";
import type { NexusPermissionMatrixModule } from "@/shared/access-policy/role-server";

type NexusPermissionMatrixProps = {
  granted: ReadonlySet<NexusPermissionId>;
  isReadOnly: boolean;
  /** Matrix rows; defaults to the workspace module catalogue. */
  modules?: readonly NexusPermissionMatrixModule[];
  onToggle: (permissionId: NexusPermissionId, isGranted: boolean) => void;
  roleLabel: string;
};

function CheckIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="m3.4 8.4 3 3 6.2-6.6" />
    </svg>
  );
}

function DashIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="M4.2 8h7.6" />
    </svg>
  );
}

function accessSwitchLabel(
  text: AccessPolicyText,
  actionPhrase: string,
  moduleLabel: string,
  roleLabel: string,
) {
  return fill(text.izinkanPeranRolelabelActionphraseModulelabel, {
    roleLabel,
    actionPhrase,
    moduleLabel,
  });
}

/**
 * The whole label is a click target. The state text has a fixed width so the control does not shift
 * when the label changes.
 */
function AccessSwitch({
  activeLabel,
  inactiveLabel,
  isGranted,
  isReadOnly,
  label,
  onToggle,
  title,
}: {
  activeLabel: string;
  inactiveLabel: string;
  isGranted: boolean;
  isReadOnly: boolean;
  label: string;
  onToggle: (isGranted: boolean) => void;
  title?: string;
}) {
  return (
    <label className={styles.switchWrap} data-disabled={isReadOnly}>
      <input
        aria-label={label}
        checked={isGranted}
        className={styles.switchInput}
        disabled={isReadOnly}
        onChange={(event) => onToggle(event.currentTarget.checked)}
        type="checkbox"
      />
      {title ? <span className={styles.switchTitle}>{title}</span> : null}
      <span aria-hidden="true" className={styles.switchTrack}>
        <span className={styles.switchKnob}>
          <span className={styles.switchOn}>
            <CheckIcon />
          </span>
          <span className={styles.switchOff}>
            <DashIcon />
          </span>
        </span>
      </span>
      <span aria-hidden="true" className={styles.switchState}>
        {isGranted ? activeLabel : inactiveLabel}
      </span>
    </label>
  );
}

/**
 * Combinations that do not apply are marked unavailable, not inactive, so no control can be
 * switched on without a function behind it.
 */
export function NexusPermissionMatrix({
  granted,
  isReadOnly,
  modules,
  onToggle,
  roleLabel,
}: NexusPermissionMatrixProps) {
  const locale = useLocale();
  const text = accessPolicyText(locale);
  const moduleList = modules ?? nexusAccessModules(locale);
  return (
    <>
      <div className={styles.desktopMatrix}>
        <table>
          <caption className={styles.visuallyHidden}>
            {fill(text.hakAksesBawaanPeranRolelabel, { roleLabel })}
          </caption>
          <thead>
            <tr>
              <th scope="col">{text.modulFungsi}</th>
              {nexusAccessActions.map((action) => (
                <th data-action={action.id} key={action.id} scope="col">
                  {text.actions[action.id].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {moduleList.map((module) => (
              <tr key={module.id}>
                <th scope="row">
                  <span className={styles.moduleHead}>
                    <span aria-hidden="true" className={styles.moduleIcon}>
                      <DashboardShellIcon name={module.icon} />
                    </span>
                    <span className={styles.moduleCopy}>
                      <strong>{module.label}</strong>
                      <small>{module.description}</small>
                    </span>
                  </span>
                </th>
                {nexusAccessActions.map((action) => {
                  const permission = module.permissions.find(
                    (candidate) => candidate.action === action.id,
                  );
                  return (
                    <td data-action={action.id} key={action.id}>
                      {permission ? (
                        <AccessSwitch
                          activeLabel={text.aktif}
                          inactiveLabel={text.nonaktif}
                          isGranted={granted.has(permission.id)}
                          isReadOnly={isReadOnly}
                          label={accessSwitchLabel(
                            text,
                            text.actions[action.id].controlPhrase,
                            module.label,
                            roleLabel,
                          )}
                          onToggle={(isGranted) =>
                            onToggle(permission.id, isGranted)
                          }
                        />
                      ) : (
                        <span className={styles.notApplicable}>
                          <span aria-hidden="true">—</span>
                          <span className={styles.visuallyHidden}>
                            {fill(text.labelTidakBerlakuUntukLabel2, {
                              label: text.actions[action.id].label,
                              label2: module.label,
                            })}
                          </span>
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.mobileMatrix}>
        {moduleList.map((module) => (
          <article className={styles.moduleCard} key={module.id}>
            <header>
              <span aria-hidden="true" className={styles.moduleIcon}>
                <DashboardShellIcon name={module.icon} />
              </span>
              <div>
                <h4>{module.label}</h4>
                <p>{module.description}</p>
              </div>
            </header>
            <ul>
              {nexusAccessActions.map((action) => {
                const permission = module.permissions.find(
                  (candidate) => candidate.action === action.id,
                );
                if (!permission) return null;
                return (
                  <li key={action.id}>
                    <AccessSwitch
                      activeLabel={text.aktif}
                      inactiveLabel={text.nonaktif}
                      isGranted={granted.has(permission.id)}
                      isReadOnly={isReadOnly}
                      label={accessSwitchLabel(
                        text,
                        text.actions[action.id].controlPhrase,
                        module.label,
                        roleLabel,
                      )}
                      onToggle={(isGranted) =>
                        onToggle(permission.id, isGranted)
                      }
                      title={text.actions[action.id].label}
                    />
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
    </>
  );
}
