import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusBroadcast } from "@/features/broadcast/broadcast";

export const metadata: Metadata = {
  title: "Broadcast / Newsletter",
  description:
    "Penyusunan broadcast email untuk anggota CoE BHT beserta tampilan emailnya.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusBroadcastPage({
  searchParams,
}: {
  searchParams: Promise<{ broadcast?: string }>;
}) {
  const access = await getNexusWorkspaceAccess();

  if (!nexusWorkspaceCanOpen(access, "broadcast")) {
    return (
      <NexusWorkspacePage
        description="Penyusunan broadcast email untuk anggota CoE BHT."
        descriptionId="broadcast-no-access-description"
        title="Broadcast / Newsletter"
        titleId="broadcast-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale="id"
          description="Akun Anda belum memiliki izin untuk membuka Broadcast / Newsletter. Silakan kembali ke ruang kerja atau hubungi pengelola jika akses tersebut diperlukan."
          returnHref={nexusFirstAccessibleHref(access)}
          returnLabel="Kembali ke ruang kerja"
          title="Broadcast / Newsletter tidak tersedia untuk akun Anda"
        />
      </NexusWorkspacePage>
    );
  }

  const params = await searchParams;
  return (
    <NexusBroadcast
      capabilities={access.broadcastCapabilities}
      initialPublicId={params.broadcast}
    />
  );
}
