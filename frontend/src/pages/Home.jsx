import { useEffect, useState } from "react";
import { getReports } from "../services/api";
import IssueMap from "../components/Map/IssueMap";

export default function Home() {
  const [reports, setReports] = useState([]);

  useEffect(() => {
    getReports({ limit: 100 }).then((res) => setReports(res.data));
  }, []);

  return (
    <div className="flex flex-col h-screen">
      <header className="bg-primary-600 text-white px-4 py-3">
        <h1 className="text-lg font-bold">CivicSense</h1>
        <p className="text-xs opacity-80">{reports.length} issues reported near you</p>
      </header>
      <div className="flex-1">
        <IssueMap reports={reports} />
      </div>
    </div>
  );
}
