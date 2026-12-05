import type { NexusAcademicView } from "@/shared/official-records/academic-content";
import type { NexusActivityView } from "@/shared/official-records/activities-content";
import type { NexusContractProposalView } from "@/shared/official-records/contract-proposals-content";
import type { NexusIntellectualPropertyView } from "@/shared/official-records/intellectual-property-content";
import type { NexusPublicationView } from "@/shared/official-records/publications-content";

/** All official records of the five Official Data homes. */
export type NexusOfficialRecordSet = {
  academic: readonly NexusAcademicView[];
  activities: readonly NexusActivityView[];
  contracts: readonly NexusContractProposalView[];
  intellectualProperty: readonly NexusIntellectualPropertyView[];
  publications: readonly NexusPublicationView[];
};
