import { useData } from "../hooks/useData";
import LoadError from "../components/common/LoadError";
import PageHeader from "../components/common/PageHeader";
import { Link } from "react-router-dom";
import { getReports } from "../services/api";
import IssueMap from "../components/Map/IssueMap";
import { t } from "../i18n";
import Outbox from "../components/common/Outbox";

const loadReports = () => getReports({ limit: 100 });

export default function Home() {
  const { data: reports, error, reload } = useData(loadReports);

  return (
    <div className="flex flex-col h-screen">
      <PageHeader title="Sudhaar" subtitle={reports ? t("{n} issues reported", { n: reports.length }) : error ? t("Reports unavailable") : t("Finding reports...")}>
        <div className="flex gap-2">
          <Link to="/bins" className="block bg-white text-ink border-2 border-ink rounded-md px-3 py-2 font-display font-bold uppercase tracking-wider shadow-sign-sm">
            {t("Bins")}
          </Link>
          <Link to="/ar/nearby" className="block bg-signal text-ink border-2 border-ink rounded-md px-3 py-2 font-display font-bold uppercase tracking-wider shadow-sign-sm">
            {t("Look around")}
          </Link>
        </div>
      </PageHeader>
      <Outbox className="mx-2 mt-2" />
      {error && <LoadError error={error} what="reports" onRetry={reload} className="mx-2 mt-2" />}
      <div className="flex-1 m-2 mb-[4.5rem] rounded-lg border-2 border-ink overflow-hidden">
        <IssueMap reports={reports ?? []} />
      </div>
    </div>
  );
}
