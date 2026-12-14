import { useData } from "../hooks/useData";
import LoadError from "../components/common/LoadError";
import { SkeletonList } from "../components/common/Loading";
import PageHeader from "../components/common/PageHeader";
import { getLeaderboard } from "../services/api";
import { t } from "../i18n";

function RankBadge({ rank }) {
  const colours = { 1: "bg-signal", 2: "bg-gray-300", 3: "bg-orange-300" };
  return (
    <span className={`w-9 h-9 rounded-full border-2 border-ink font-display text-lg font-extrabold flex items-center justify-center ${colours[rank] ?? "bg-white"}`}>
      {rank}
    </span>
  );
}

const loadLeaderboard = () => getLeaderboard({ limit: 20 });

export default function Leaderboard() {
  const { data, error, loading, reload } = useData(loadLeaderboard);
  const entries = data ?? [];

  return (
    <div className="pb-24">
      <PageHeader title={t("Leaderboard")} subtitle={t("Top contributors")} />

      <div className="p-4">
        {loading ? (
          <SkeletonList rows={5} />
        ) : error ? (
          <LoadError error={error} onRetry={reload} className="" />
        ) : entries.length === 0 ? (
          <div className="text-center py-16">
            <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
            </svg>
            <p className="text-sm text-gray-400">{t("No data yet. Be the first to report.")}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {entries.map((e) => (
              <li key={e.rank} className={`card px-4 py-3 flex items-center gap-3 ${e.rank === 1 ? "!bg-signal/30 py-5" : ""}`}>
                <RankBadge rank={e.rank} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 truncate">{e.username}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {e.ward || e.city || t("Unknown location")} &middot; {t("Reports: {n}", { n: e.report_count })}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display font-extrabold text-2xl leading-none">{e.points}</p>
                  <p className="text-xs text-gray-400">{t("pts")}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
