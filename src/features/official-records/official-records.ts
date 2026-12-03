import type { NexusAcademicView } from "@/features/academic/academic-content";
import type { NexusActivityView } from "@/features/activities/activities-content";
import type { NexusContractProposalView } from "@/features/contract-proposals/contract-proposals-content";
import type { NexusIntellectualPropertyView } from "@/features/intellectual-property/intellectual-property-content";
import type { NexusPublicationView } from "@/features/publications/publications-content";

/** All official records of the five Official Data homes. */
export type NexusOfficialRecordSet = {
  academic: readonly NexusAcademicView[];
  activities: readonly NexusActivityView[];
  contracts: readonly NexusContractProposalView[];
  intellectualProperty: readonly NexusIntellectualPropertyView[];
  publications: readonly NexusPublicationView[];
};
