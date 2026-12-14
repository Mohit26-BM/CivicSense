import { useData } from "../hooks/useData";
import LoadError from "../components/common/LoadError";
import Loading from "../components/common/Loading";
import PageHeader from "../components/common/PageHeader";
import { Link } from "react-router-dom";
import { getProgress } from "../services/api";
import { t } from "../i18n";

export default function Learn() {
  const { data, error, reload } = useData(getProgress);

  return (
    <div className="pb-24">
      <PageHeader title={t("Learn")} subtitle={t("Lessons, weekly challenges and badges")} />

      {error ? (
        <LoadError error={error} what="your progress" onRetry={reload} />
      ) : !data ? (
        <Loading text={t("Fetching your progress")} />
      ) : (
        <div className="p-4 space-y-6">
          <section className="space-y-2">
            <h2 className="section-title">{t("This week")}</h2>
            {data.challenges.map((c) => (
              <div key={c.id} className="card px-4 py-3">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-gray-800">{t(c.title)}</span>
                  <span className={c.done ? "text-primary-700 font-semibold" : "text-gray-500"}>
                    {c.done ? t("Done") : t("{a} of {b}", { a: c.progress, b: c.target })} · +{c.bonus}
                  </span>
                </div>
                <div className="mt-2 h-3 border-2 border-ink bg-white">
                  <div className="h-full hazard" style={{ width: `${(c.progress / c.target) * 100}%` }} />
                </div>
              </div>
            ))}
          </section>

          <Link to="/ar/sort" className="block rounded-lg bg-ink text-white px-4 py-3 border-2 border-ink shadow-[3px_3px_0_0_#ffc400]">
            <p className="font-display uppercase tracking-wide text-lg font-bold text-signal">{t("Practise: sort the waste in AR")}</p>
            <p className="text-xs text-white/80 mt-0.5">{t("Place three bins on your floor and fill them")}</p>
          </Link>

          <Link to="/ar/cross" className="block rounded-lg bg-ink text-white px-4 py-3 border-2 border-ink shadow-[3px_3px_0_0_#ffc400]">
            <p className="font-display uppercase tracking-wide text-lg font-bold text-signal">{t("Practise: cross the road")}</p>
            <p className="text-xs text-white/80 mt-0.5">{t("Eight moments at a crossing: cross or wait?")}</p>
          </Link>

          <section className="space-y-2">
            <h2 className="section-title">{t("Lessons")}</h2>
            {data.lessons.map((lesson) => (
              <Link key={lesson.id} to={`/learn/${lesson.id}`} className="card px-4 py-3 flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-900">{lesson.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{lesson.summary}</p>
                </div>
                <span className={`text-xs font-semibold shrink-0 ${lesson.passed ? "text-primary-700" : "text-gray-400"}`}>
                  {lesson.passed ? t("Passed") : t("{n} questions", { n: lesson.questions })}
                </span>
              </Link>
            ))}
          </section>

          <section className="space-y-2">
            <h2 className="section-title">
              {t("Badges")} ({t("{a} of {b}", { a: data.badges.filter((b) => b.earned).length, b: data.badges.length })})
            </h2>
            <div className="grid grid-cols-3 gap-x-2 gap-y-4">
              {data.badges.map((badge) => (
                <div key={badge.id} className="text-center">
                  <div className={`hexagon mx-auto w-20 h-[4.5rem] flex items-center justify-center ${badge.earned ? "bg-signal" : "bg-ink/10"}`}>
                    <span className={`font-display text-3xl font-extrabold ${badge.earned ? "text-ink" : "text-ink/30"}`}>
                      {badge.earned ? "★" : "?"}
                    </span>
                  </div>
                  <p className="font-display uppercase font-bold text-sm mt-1">{t(badge.title)}</p>
                  <p className="text-[11px] text-gray-600 leading-tight">{badge.earned ? t("Earned") : t(badge.how)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
