import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getReports } from "../services/api";
import IssueMap from "../components/Map/IssueMap";

export default function Home() {
  const [reports, setReports] = useState([]);

  useEffect(() => {
    getReports({ limit: 100 }).then((res) => setReports(res.data));
  }, []);

  return (
    <div className="flex flex-col h-screen">
      <header className="bg-primary-600 text-white px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">CivicSense</h1>
          <p className="text-xs opacity-80">{reports.length} issues reported</p>
        </div>
        <Link to="/ar/nearby" className="text-sm font-semibold bg-white text-primary-700 rounded-lg px-3 py-2">
          Look around
        </Link>
      </header>
      <div className="flex-1">
        <IssueMap reports={reports} />
      </div>
    </div>
  );
}
