import blackLogo from "@data/assets/brand/logo-black.png";
import telkomUniversityLogo from "@data/assets/brand/university-logo.webp";
import unitedKingdomFlag from "@data/assets/icons/flag-en.svg";
import indonesiaFlag from "@data/assets/icons/flag-id.svg";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/locales";
import { switchLocaleHref } from "@/i18n/nexus-routes";
import { nexusSignInHref } from "@/lib/api-client";
import styles from "./login.module.css";
import { getNexusLoginContent } from "./login-content";
import { NexusLoginForm } from "./login-form";

type NexusLoginProps = {
  locale: Locale;
  /** Workspace page requested before the user was sent here. */
  returnPath?: string;
};

function ArrowBackIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M19 12H5M10 7l-5 5 5 5" />
    </svg>
  );
}

export function NexusLogin({ locale, returnPath }: NexusLoginProps) {
  const content = getNexusLoginContent(locale);
  const isIndonesian = locale === "id";
  const activeFlag = isIndonesian ? indonesiaFlag : unitedKingdomFlag;
  const alternativeFlag = isIndonesian ? unitedKingdomFlag : indonesiaFlag;
  const activeLanguage = isIndonesian ? "ID" : "EN";
  const alternativeLanguage = isIndonesian ? "EN" : "ID";
  const alternativeHref = returnPath
    ? nexusSignInHref(switchLocaleHref(returnPath, isIndonesian ? "en" : "id"))
    : content.switchLocaleHref;

  return (
    <main className={styles.page} id="main-content" tabIndex={-1}>
      <section
        aria-labelledby={`nexus-login-title-${locale}`}
        className={styles.loginPanel}
      >
        <div className={styles.loginInner}>
          <div className={styles.utilityBar}>
            <Link
              aria-label={content.backLabel}
              className={styles.backLink}
              href={content.backHref}
              prefetch={false}
            >
              <ArrowBackIcon />
              <span className={styles.backLabelLong}>{content.backLabel}</span>
              <span className={styles.backLabelShort}>
                {content.backShortLabel}
              </span>
            </Link>

            <nav
              aria-label={content.languageLabel}
              className={styles.languageSwitcher}
            >
              <span aria-current="page" className={styles.activeLanguage}>
                <Image alt="" src={activeFlag} unoptimized />
                <span>{activeLanguage}</span>
              </span>
              <span aria-hidden="true" className={styles.languageSeparator} />
              <Link href={alternativeHref} prefetch={false}>
                <Image alt="" src={alternativeFlag} unoptimized />
                <span>{alternativeLanguage}</span>
              </Link>
            </nav>
          </div>

          <Link
            aria-label={content.backLabel}
            className={styles.logoLink}
            href={content.backHref}
            prefetch={false}
          >
            <Image
              alt="CoE Biomedical & Healthcare Technology"
              className={styles.logo}
              sizes="(max-width: 30rem) 15rem, 17rem"
              src={blackLogo}
            />
          </Link>

          <div className={styles.formHeading}>
            <h1 id={`nexus-login-title-${locale}`}>{content.formTitle}</h1>
          </div>

          <NexusLoginForm content={content} returnPath={returnPath} />
        </div>
      </section>

      <section aria-label={content.platformName} className={styles.storyPanel}>
        <div className={styles.storyInner}>
          <div className={styles.brandComposition}>
            <p className={styles.nexusWordmark}>{content.platformName}</p>
            <p className={styles.storyTagline}>{content.storyTagline}</p>
          </div>

          <Image
            alt="Telkom University"
            className={styles.telkomUniversityLogo}
            sizes="9rem"
            src={telkomUniversityLogo}
          />
        </div>
      </section>
    </main>
  );
}
