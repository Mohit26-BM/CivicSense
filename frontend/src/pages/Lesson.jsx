import { useData } from "../hooks/useData";
import LoadError from "../components/common/LoadError";
import Loading from "../components/common/Loading";
import PageHeader from "../components/common/PageHeader";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getLesson, submitQuiz } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { errorMessage } from "../constants";

export default function Lesson() {
  const { id } = useParams();
  const { data: lesson, error, reload } = useData(useCallback(() => getLesson(id), [id]));
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [sending, setSending] = useState(false);
  const toast = useToast();
  const { refreshUser } = useAuth();

  if (error) return <LoadError error={error} what="this lesson" onRetry={reload} />;
  if (!lesson) return <Loading text="Opening the lesson" />;

  const complete = Object.keys(answers).length === lesson.questions.length;

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const { data } = await submitQuiz(id, lesson.questions.map((_, i) => answers[i]));
      setResult(data);
      if (data.points_earned) {
        toast(`Well done: +${data.points_earned} points`, "success");
        refreshUser().catch(() => {});
      }
    } catch (err) {
      toast(errorMessage(err, "Could not check your answers"), "error");
    } finally {
      setSending(false);
    }
  };

  const optionStyle = (q, o) => {
    if (!result) return answers[q] === o ? "border-primary-500 bg-primary-50" : "border-gray-200";
    if (result.results[q].answer === o) return "border-primary-500 bg-primary-50";
    return answers[q] === o ? "border-red-300 bg-red-50" : "border-gray-200";
  };

  return (
    <div className="pb-24">
      <PageHeader title={lesson.title}>
        <Link to="/learn" className="text-sm font-semibold underline">Back</Link>
      </PageHeader>

      <div className="p-4 space-y-4">
        <ul className="card p-4 pl-8 list-disc space-y-2 text-sm text-gray-700">
          {lesson.points.map((point) => <li key={point}>{point}</li>)}
        </ul>

        <form onSubmit={submit} className="space-y-4">
          {lesson.questions.map((question, q) => (
            <fieldset key={question.text} className="card p-4" disabled={Boolean(result)}>
              <legend className="sr-only">{question.text}</legend>
              <p className="text-sm font-semibold text-gray-900 mb-2">{q + 1}. {question.text}</p>
              <div className="space-y-2">
                {question.options.map((option, o) => (
                  <label key={option} className={`flex gap-2 items-center border rounded-lg px-3 py-2 text-sm cursor-pointer ${optionStyle(q, o)}`}>
                    <input
                      type="radio"
                      name={`q${q}`}
                      checked={answers[q] === o}
                      onChange={() => setAnswers({ ...answers, [q]: o })}
                    />
                    {option}
                  </label>
                ))}
              </div>
              {result && (
                <p className={`text-xs mt-2 ${result.results[q].correct ? "text-primary-700" : "text-red-600"}`}>
                  {result.results[q].correct ? "Correct. " : "Not quite. "}
                  {result.results[q].why}
                </p>
              )}
            </fieldset>
          ))}

          {!result && (
            <button type="submit" className="btn-primary" disabled={!complete || sending}>
              {sending ? "Checking..." : "Check answers"}
            </button>
          )}
        </form>

        {result && (
          <div className="card p-4 text-center space-y-2">
            <p className="font-bold text-gray-900">{result.score} of {result.total} correct</p>
            <p className="text-sm text-gray-500">{result.passed ? "Lesson passed." : "You need 70% to pass."}</p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => { setResult(null); setAnswers({}); window.scrollTo(0, 0); }}
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
