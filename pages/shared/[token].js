import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { getSession } from "../../lib/auth";

function pdfUrlFromBase64(pdfBase64) {
  if (!pdfBase64) return "";
  const binary = atob(pdfBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
}

export default function SharedReportPage() {
  const router = useRouter();
  const token = String(router.query.token || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");
  const [report, setReport] = useState(null);
  const [pdfUrl, setPdfUrl] = useState("");

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  useEffect(() => {
    async function loadSharedReport() {
      if (!token) return;

      setLoading(true);
      setError("");
      const session = getSession();
      const query = new URLSearchParams({
        userId: session?.id || "",
        email: session?.email || "",
      });

      try {
        const response = await fetch(`/api/share-links/${token}?${query.toString()}`);
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error || "Could not open shared report.");
        }

        setRole(payload.role || "viewer");
        setReport(payload.report || null);
        const nextUrl = pdfUrlFromBase64(payload.report?.pdfBase64 || "");
        setPdfUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }

    loadSharedReport();
  }, [token]);

  if (loading) {
    return (
      <main className="splashPage">
        <section className="splashCard">
          <p className="kicker">Shared Report</p>
          <h1>Loading shared content</h1>
          <p className="mutedText">Checking permissions and preparing your document.</p>
          <div className="progressPulse" aria-hidden="true" />
        </section>
      </main>
    );
  }

  if (error) {
    return (
      <main className="splashPage">
        <section className="splashCard">
          <p className="kicker">Shared Report</p>
          <h1>Access blocked</h1>
          <p className="alert alertError">{error}</p>
          <p className="mutedText">
            Sign in with an authorized account or ask the owner to enable your access.
          </p>
          <p>
            <Link href="/login">Go to sign in</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboardLayout">
      <section className="surface sectionCard">
        <p className="kicker">Shared Report</p>
        <h1>{report?.title || "Report"}</h1>
        <p className="mutedText">
          Access role: <strong>{role}</strong>
        </p>
        <div className="chips">
          <span>Template: <b>{report?.templateName || "-"}</b></span>
          <span>Style: <b>{report?.summaryStyle || "-"}</b></span>
          <span>Rows: <b>{report?.filteredRowCount || report?.rowCount || 0}</b></span>
        </div>
        <div className="actionRow">
          {pdfUrl && (
            <a className="primaryLink" href={pdfUrl} download={report?.filename || "shared-report.pdf"}>
              Download PDF
            </a>
          )}
          <Link className="primaryLink" href="/dashboard">
            Open dashboard
          </Link>
        </div>
      </section>

      {!!report?.insights?.length && (
        <section className="surface sectionCard">
          <h2>Narrative highlights</h2>
          <div className="insightPanel">
            <ul>
              {report.insights.map((insight) => (
                <li key={insight}>{insight}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
