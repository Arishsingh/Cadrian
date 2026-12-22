"use client";

import { useState } from "react";
import type { Company } from "@/lib/companies";
import { downloadPdf } from "@/lib/companyPdf";
import { downloadSheet } from "@/lib/companySheet";

type Props = { companies: Company[]; label: string };

function DownloadButton({ type, download }: { type: string; download: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      onClick={() => {
        setFailed(false);
        download().catch(() => setFailed(true));
      }}
      className="h-9 rounded-[10px] border border-white/25 px-4 font-medium hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {failed ? `${type} failed. Try again` : `Download ${type}`}
    </button>
  );
}

/** The Excel and PDF buttons for one list of companies. */
export default function DownloadSheet({ companies, label }: Props) {
  return (
    <>
      <DownloadButton type="Excel" download={() => downloadSheet(companies, label)} />
      <DownloadButton type="PDF" download={() => downloadPdf(companies, label)} />
    </>
  );
}
