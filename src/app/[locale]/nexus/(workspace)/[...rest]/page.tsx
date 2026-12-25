import { notFound } from "next/navigation";

/** Every workspace address without a page of its own; it shows not-found.tsx inside the workspace. */
export default function UnknownWorkspacePage() {
  notFound();
}
