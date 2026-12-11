import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProgress } from "../services/api";
import { useToast } from "../context/ToastContext";

export default function Learn() {
  const [data, setData] = useState(null);
  const toast = useToast();

  useEffect(() => {
    getProgress()
      .then((res) => setData(res.data))
      .catch(() => toast("Could not load your progress", "error"));
  }, [toast]);

  return (
    <div className="pb-24">
      <div className="bg-white border-b border-gray-100 px-4 py-4">
        <h2 className="text-base font-bold text-gray-900">Learn</h2>
        <p className="text-xs text-gray-500 mt-0.5">Lessons, weekly challenges and badges</p>
      </div>

      {!data ? (
        <p className="p-4 text-sm text-gray-400">Loading...</p>
      ) : (
        <div className="p-4 space-y-6">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700">This week</h3>
            {data.challenges.map((c) => (
              <div key={c.id} className="card px-4 py-3">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-gray-800">{c.title}</span>
                  <span className={c.done ? "text-primary-700 font-semibold" : "text-gray-500"}>
                    {c.done ? "Done" : `${c.progress} of ${c.target}`} · +{c.bonus}
                  </span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-gray-100">
                  <div className="h-full rounded-full bg-primary-500" style={{ width: `${(c.progress / c.target) * 100}%` }} />
                </div>
              </div>
            ))}
          </section>

          <Link to="/ar/sort" className="block rounded-xl bg-primary-600 text-white px-4 py-3">
            <p className="text-sm font-bold">Practise: sort the waste in AR</p>
            <p className="text-xs text-primary-100 mt-0.5">Place three bins on your floor and fill them</p>
          </Link>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700">Lessons</h3>
            {data.lessons.map((lesson) => (
              <Link key={lesson.id} to={`/learn/${lesson.id}`} className="card px-4 py-3 flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-900">{lesson.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{lesson.summary}</p>
                </div>
                <span className={`text-xs font-semibold shrink-0 ${lesson.passed ? "text-primary-700" : "text-gray-400"}`}>
                  {lesson.passed ? "Passed" : `${lesson.questions} questions`}
                </span>
              </Link>
            ))}
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700">
              Badges ({data.badges.filter((b) => b.earned).length} of {data.badges.length})
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {data.badges.map((badge) => (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-3 text-center ${
                    badge.earned ? "bg-primary-50 border-primary-500" : "bg-white border-gray-100 opacity-60"
                  }`}
                >
                  <p className="text-xs font-bold text-gray-900">{badge.title}</p>
                  <p className="text-[10px] text-gray-500 mt-1">{badge.earned ? "Earned" : badge.how}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
