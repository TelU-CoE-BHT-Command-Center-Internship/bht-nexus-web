import { MAX_PAGE_SIZE } from "@configs/limits";
import { apiFetch, apiFetchPaginated, fetchAllPages } from "@/lib/api-client";
import type {
  CompletionProposalItem,
  FieldResolutions,
} from "@/lib/api-publications";

type HouseSummary = {
  createdAt: string;
  /** Last update time, including completions and corrections. */
  updatedAt?: string;
  evidenceUrl: string | null;
  /** Absent from a server older than the answers on the record. */
  fieldResolutions?: FieldResolutions;
  kmIndicators: string[];
  publicId: string;
  reportedQuarter?: 1 | 2 | 3 | 4 | null;
  title: string;
};

export type IntellectualPropertySummary = HouseSummary & {
  filedOn: string | null;
  protection:
    | "copyright"
    | "industrial_design"
    | "patent"
    | "trademark"
    | "unclassified";
  /** Absent from a server older than the names in the lists. */
  creators?: {
    creatorNameRaw: string;
    creatorOrder: number;
    memberPublicId: string | null;
  }[];
  registrationNumber: string | null;
  registry: string;
  year: number | null;
};

export type IntellectualPropertyDetail = IntellectualPropertySummary;

export type ContractProposalSummary = HouseSummary & {
  amount: number | null;
  applicant: string | null;
  contractEnd: string | null;
  contractStart: string | null;
  funder: string | null;
  group: "contract" | "proposal";
  kind:
    | "commercialization_business_contract"
    | "international_research_contract"
    | "international_research_proposal"
    | "national_research_contract"
    | "national_research_proposal"
    | "non_research_proposal";
  ownerUnit: string;
  partner: string | null;
  recordStatus: "active" | "recorded" | "submitted";
  referenceNumber: string | null;
  scheme: string | null;
  submittedOn: string | null;
  year?: number | null;
};

export type ContractProposalDetail = ContractProposalSummary & {
  relatedMembers: { memberPublicId: string; name: string }[];
};

export type AcademicSummary = HouseSummary & {
  activityType:
    | "doctoral_supervision"
    | "masters_supervision"
    | "other_academic_activity"
    | "student_competition"
    | "student_internship"
    | "thesis_research";
  duration: string | null;
  participantCode: string;
  participantName: string | null;
  programStudy: string | null;
  /** Absent from a server older than the names in the lists. */
  mentors?: {
    memberPublicId: string | null;
    mentorNameRaw: string;
    mentorOrder: number;
  }[];
  year: number | null;
};

export type AcademicDetail = AcademicSummary;

type HouseRecords = {
  academics: {
    detail: AcademicDetail;
    sortBy: "year";
    summary: AcademicSummary;
  };
  "contracts-proposals": {
    detail: ContractProposalDetail;
    sortBy: "createdAt";
    summary: ContractProposalSummary;
  };
  "intellectual-properties": {
    detail: IntellectualPropertyDetail;
    sortBy: "year";
    summary: IntellectualPropertySummary;
  };
};

export type OfficialHouse = keyof HouseRecords;

const sortByHouse: { [House in OfficialHouse]: HouseRecords[House]["sortBy"] } =
  {
    academics: "year",
    "contracts-proposals": "createdAt",
    "intellectual-properties": "year",
  };

/**
 * All records of one official data home, read page by page as far as the server allows. The server
 * applies the member filter.
 */
export function listAllHouseRecords<House extends OfficialHouse>(
  house: House,
  {
    divisionPublicId,
    memberPublicId,
  }: { divisionPublicId?: string; memberPublicId?: string } = {},
): Promise<HouseRecords[House]["summary"][]> {
  const memberFilter = memberPublicId
    ? `&memberPublicId=${encodeURIComponent(memberPublicId)}`
    : "";
  const divisionFilter = divisionPublicId
    ? `&divisionPublicId=${encodeURIComponent(divisionPublicId)}`
    : "";
  return fetchAllPages((page) =>
    apiFetchPaginated<HouseRecords[House]["summary"]>(
      `/${house}?limit=${MAX_PAGE_SIZE}&page=${page}&sortBy=${sortByHouse[house]}&sortOrder=desc${memberFilter}${divisionFilter}`,
    ),
  );
}

export function getHouseRecord<House extends OfficialHouse>(
  house: House,
  publicId: string,
): Promise<HouseRecords[House]["detail"]> {
  return apiFetch(`/${house}/${encodeURIComponent(publicId)}`);
}

/** Metadata completion proposal for one record, sent to the review queue. */
export function requestHouseRecordCompletion(
  house: OfficialHouse,
  publicId: string,
  body: { note?: string; proposals: Record<string, CompletionProposalItem> },
): Promise<{ reviewCasePublicId: string; status: string }> {
  return apiFetch(
    `/${house}/${encodeURIComponent(publicId)}/completion-request`,
    { body: JSON.stringify(body), method: "POST" },
  );
}
