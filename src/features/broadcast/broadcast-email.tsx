"use client";

import { NEXUS_BRAND } from "@configs/navigation";
import Image from "next/image";
import { type ReactNode, useState } from "react";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { COE_BHT_LINKS } from "@/shared/content/coe-bht";
import {
  type BroadcastBlock,
  type BroadcastDocument,
  type BroadcastInline,
  type BroadcastTextInline,
  broadcastDocumentIsEmpty,
  broadcastImagePixelWidth,
  broadcastListIsTight,
} from "./broadcast-content";
import styles from "./broadcast-email.module.css";
import { NexusBroadcastIcon } from "./broadcast-icons";
import type { BroadcastImageRegistry } from "./broadcast-model";
import { type BroadcastText, broadcastText } from "./broadcast-text";

/**
 * Renders the email content for the Desktop and Mobile views. The frame imitates `baseEmailLayout`
 * of `bht-nexus-server`; the content comes from the same model as the sent Markdown, so they never
 * diverge.
 */

function linkIdentity(inline: BroadcastTextInline) {
  if (!inline.link) return "none";
  return `${inline.link.isValid ? "valid" : "invalid"}:${inline.link.href}`;
}

function TextRun({ run }: { run: BroadcastTextInline }) {
  let content: ReactNode = run.text;
  if (run.italic) content = <em>{content}</em>;
  if (run.bold) content = <strong>{content}</strong>;
  return content;
}

function InlineContent({
  emailText,
  inlines,
}: {
  emailText: BroadcastText["email"];
  inlines: readonly BroadcastInline[];
}) {
  const nodes: ReactNode[] = [];
  let index = 0;

  while (index < inlines.length) {
    const inline = inlines[index] as BroadcastInline;
    if (inline.kind === "break") {
      nodes.push(<br key={inline.key} />);
      index += 1;
      continue;
    }

    const identity = linkIdentity(inline);
    const group: BroadcastTextInline[] = [inline];
    let end = index + 1;
    while (end < inlines.length) {
      const next = inlines[end] as BroadcastInline;
      if (next.kind !== "text" || linkIdentity(next) !== identity) break;
      group.push(next);
      end += 1;
    }

    const content = group.map((run) => <TextRun key={run.key} run={run} />);
    if (inline.link?.isValid) {
      nodes.push(
        <a
          className={styles.link}
          href={inline.link.href}
          key={inline.key}
          rel="noopener noreferrer"
          target="_blank"
        >
          {content}
        </a>,
      );
    } else if (inline.link) {
      nodes.push(
        <span className={styles.invalidLink} key={inline.key}>
          {content}
          <span className={styles.visuallyHidden}>
            {" "}
            {emailText.invalidLinkHidden}
          </span>
        </span>,
      );
    } else {
      nodes.push(...content);
    }
    index = end;
  }

  return nodes;
}

/**
 * Images use the email pixel `width` and `data-align`, like the sent Markdown. On phones, left and
 * right images fill the width again.
 */
function EmailImage({
  block,
  emailText,
  images,
}: {
  block: Extract<BroadcastBlock, { kind: "image" }>;
  emailText: BroadcastText["email"];
  images: BroadcastImageRegistry;
}) {
  const image = images[block.imageId];
  const pixels = broadcastImagePixelWidth(block.width);

  if (!image) {
    return (
      <span
        className={styles.imageMissing}
        data-align={block.align}
        style={{ width: pixels }}
      >
        <NexusBroadcastIcon name="image" />
        {emailText.imageMissing}
      </span>
    );
  }

  return (
    <Image
      alt={block.alt}
      className={styles.image}
      data-align={block.align}
      height={Math.max(1, Math.round((image.height * pixels) / image.width))}
      src={image.objectUrl}
      unoptimized
      width={pixels}
    />
  );
}

function EmailBlock({
  block,
  emailText,
  images,
  tight,
}: {
  block: BroadcastBlock;
  emailText: BroadcastText["email"];
  images: BroadcastImageRegistry;
  tight: boolean;
}) {
  switch (block.kind) {
    case "paragraph":
      return tight ? (
        <InlineContent emailText={emailText} inlines={block.inlines} />
      ) : (
        <p className={styles.paragraph}>
          <InlineContent emailText={emailText} inlines={block.inlines} />
        </p>
      );
    case "heading": {
      /*
       * The email view sits below its section heading (h3) and the email subject (h4), so Heading
       * becomes h5 and Subheading h6 on this page.
       */
      const Heading = block.style === "title" ? "h5" : "h6";
      return (
        <Heading
          className={block.style === "title" ? styles.title : styles.subtitle}
        >
          <InlineContent emailText={emailText} inlines={block.inlines} />
        </Heading>
      );
    }
    case "list": {
      const itemsAreTight = broadcastListIsTight(block);
      const items = block.items.map((item) => (
        <li className={styles.listItem} key={item.key}>
          <EmailBlocks
            blocks={item.blocks}
            emailText={emailText}
            images={images}
            tight={itemsAreTight}
          />
        </li>
      ));
      return block.style === "numbered" ? (
        <ol
          className={styles.list}
          start={block.start === 1 ? undefined : block.start}
        >
          {items}
        </ol>
      ) : (
        <ul className={styles.list}>{items}</ul>
      );
    }
    case "image":
      return <EmailImage block={block} emailText={emailText} images={images} />;
  }
}

function EmailBlocks({
  blocks,
  emailText,
  images,
  tight = false,
}: {
  blocks: readonly BroadcastBlock[];
  emailText: BroadcastText["email"];
  images: BroadcastImageRegistry;
  tight?: boolean;
}) {
  return blocks.map((block) => (
    <EmailBlock
      block={block}
      emailText={emailText}
      images={images}
      key={block.key}
      tight={tight}
    />
  ));
}

/** Automatic footer from the server email template, also used by the editor paper. */
export function NexusBroadcastEmailFooterCopy({
  linkClassName,
}: {
  linkClassName?: string;
}) {
  const emailText = broadcastText(useLocale()).email;
  return (
    <>
      <p>{emailText.footerAuto}</p>
      <p>
        {fill(emailText.footerHelpPrefix, { brand: NEXUS_BRAND.name })}
        <a
          className={linkClassName}
          href={COE_BHT_LINKS.whatsapp}
          rel="noreferrer"
          target="_blank"
        >
          {emailText.footerWhatsapp}
        </a>
        {emailText.footerOr}
        <a className={linkClassName} href={COE_BHT_LINKS.email}>
          {emailText.footerEmail}
        </a>
        {emailText.footerPeriod}
      </p>
    </>
  );
}

type EmailMessageProps = {
  document: BroadcastDocument;
  emailText: BroadcastText["email"];
  images: BroadcastImageRegistry;
  subject: string;
  variant: "desktop" | "mobile";
};

function EmailMessage({
  document,
  emailText,
  images,
  subject,
  variant,
}: EmailMessageProps) {
  const trimmedSubject = subject.trim();

  return (
    <div className={styles.canvas} data-variant={variant}>
      <article aria-label={emailText.articleAria} className={styles.card}>
        <div className={styles.brandBand}>{NEXUS_BRAND.name}</div>
        <div className={styles.content}>
          {trimmedSubject ? (
            <h4 className={styles.subject}>{trimmedSubject}</h4>
          ) : (
            <p className={styles.placeholder}>{emailText.subjectPlaceholder}</p>
          )}
          {broadcastDocumentIsEmpty(document) ? (
            <p className={styles.placeholder}>{emailText.bodyPlaceholder}</p>
          ) : (
            <EmailBlocks
              blocks={document.blocks}
              emailText={emailText}
              images={images}
            />
          )}
        </div>
        <div className={styles.footer}>
          <NexusBroadcastEmailFooterCopy linkClassName={styles.footerLink} />
        </div>
      </article>
    </div>
  );
}

function SenderRow({
  emailText,
  recipientsLabel,
}: {
  emailText: BroadcastText["email"];
  recipientsLabel: string;
}) {
  return (
    <div className={styles.sender}>
      <span aria-hidden="true" className={styles.senderAvatar}>
        {emailText.avatarInitials}
      </span>
      <span className={styles.senderCopy}>
        <strong>{NEXUS_BRAND.name}</strong>
        <span>
          {fill(emailText.senderToPrefix, { recipients: recipientsLabel })}
        </span>
      </span>
    </div>
  );
}

type PreviewView = "desktop" | "mobile";

export function NexusBroadcastEmailPreview({
  document,
  headingId,
  images,
  recipientsLabel,
  subject,
}: {
  document: BroadcastDocument;
  headingId: string;
  images: BroadcastImageRegistry;
  recipientsLabel: string;
  subject: string;
}) {
  const emailText = broadcastText(useLocale()).email;
  const [view, setView] = useState<PreviewView>("desktop");
  const trimmedSubject = subject.trim();
  const previewViews: readonly {
    icon: "desktop" | "phone";
    label: string;
    value: PreviewView;
  }[] = [
    { icon: "desktop", label: emailText.viewDesktop, value: "desktop" },
    { icon: "phone", label: emailText.viewMobile, value: "mobile" },
  ];

  return (
    <section aria-labelledby={headingId} className={styles.previewSection}>
      <header className={styles.previewHeader}>
        <span aria-hidden="true" className={styles.previewIcon}>
          <NexusBroadcastIcon name="eye" />
        </span>
        <div className={styles.previewHeading}>
          <h3 id={headingId} tabIndex={-1}>
            {emailText.previewTitle}
          </h3>
          <p>{emailText.previewDescription}</p>
        </div>
        <fieldset className={styles.viewToggle}>
          <legend className={styles.visuallyHidden}>
            {emailText.viewLegend}
          </legend>
          {previewViews.map((option) => (
            <button
              aria-pressed={view === option.value}
              key={option.value}
              onClick={() => setView(option.value)}
              type="button"
            >
              <NexusBroadcastIcon name={option.icon} />
              {option.label}
            </button>
          ))}
        </fieldset>
      </header>

      <div className={styles.previewStage} data-view={view}>
        {view === "desktop" ? (
          <div className={styles.clientWindow}>
            <div aria-hidden="true" className={styles.clientBar}>
              <span />
              <span />
              <span />
              <em>{emailText.desktopInboxBar}</em>
            </div>
            <div className={styles.clientHeader}>
              <p className={styles.clientSubject}>
                {trimmedSubject || emailText.emptySubjectFallback}
              </p>
              <SenderRow
                emailText={emailText}
                recipientsLabel={recipientsLabel}
              />
            </div>
            <EmailMessage
              document={document}
              emailText={emailText}
              images={images}
              subject={subject}
              variant="desktop"
            />
          </div>
        ) : (
          <div className={styles.phone}>
            <section
              aria-label={emailText.phonePreviewAria}
              className={styles.phoneScreen}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: scrolling area needs keyboard focus
              tabIndex={0}
            >
              <div aria-hidden="true" className={styles.phoneStatus}>
                <span />
              </div>
              <div className={styles.phoneInbox}>
                <strong>
                  {trimmedSubject || emailText.emptySubjectFallback}
                </strong>
                <SenderRow
                  emailText={emailText}
                  recipientsLabel={recipientsLabel}
                />
              </div>
              <EmailMessage
                document={document}
                emailText={emailText}
                images={images}
                subject={subject}
                variant="mobile"
              />
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
