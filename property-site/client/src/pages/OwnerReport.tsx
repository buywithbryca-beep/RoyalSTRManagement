import { ArrowLeft, ExternalLink } from "lucide-react";
import { Link } from "wouter";

const REPORT_URL = "/Orbitt_FIFA_STR_Report_555W7th.html";

/**
 * OwnerReport is intentionally public for the current review phase.
 * The owner area will be designed as a dedicated second page in the next phase.
 */
export default function OwnerReport() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F0E9]">
      <header className="sticky top-0 z-30 border-b border-[#D6DED6] bg-[#123A45] px-4 py-3 text-white shadow-sm sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/">
              <button className="flex shrink-0 items-center gap-1.5 text-sm text-white/72 transition hover:text-white">
                <ArrowLeft className="h-4 w-4" />
                Back to listing
              </button>
            </Link>
            <span className="hidden text-white/30 sm:inline">•</span>
            <span className="truncate text-sm font-semibold">Owner Report</span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Link href="/investment-overview" className="hidden text-xs font-semibold text-[#E9C26F] transition hover:text-white sm:inline">Investment Overview</Link>
            <a
              href={REPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E9C26F] transition hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open full screen
            </a>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">
        <iframe
          src={REPORT_URL}
          title="Owner Report"
          className="w-full flex-1 border-0"
          style={{ minHeight: "calc(100vh - 58px)" }}
        />
      </div>
    </div>
  );
}
