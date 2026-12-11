import PageHeader from "../components/common/PageHeader";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getReports } from "../services/api";
import IssueMap from "../components/Map/IssueMap";

export default function Home() {
  const [reports, setReports] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getReports({ limit: 100 })
      .then((res) => setReports(res.data))
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="flex flex-col h-screen">
      <PageHeader title="CivicSense" subtitle={reports ? `${reports.length} issues reported` : failed ? "Could not load reports" : "Finding reports..."}>
        <Link to="/ar/nearby" className="block bg-signal text-ink border-2 border-ink rounded-md px-3 py-2 font-display font-bold uppercase tracking-wider shadow-sign-sm">
          Look around
        </Link>
      </PageHeader>
      <div className="flex-1 m-2 mb-[4.5rem] rounded-lg border-2 border-ink overflow-hidden">
        <IssueMap reports={reports ?? []} />
      </div>
    </div>
  );
}
