import { useCallback, useEffect, useRef, useState } from "react";

// Load something, and know whether it arrived, is on its way or failed.
// `fetcher` must be stable: define it outside the component or use useCallback.
export function useData(fetcher) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  const reload = useCallback(() => {
    const request = ++latest.current;
    setState((s) => ({ ...s, error: null, loading: true }));
    return fetcher().then(
      (res) => {
        if (request === latest.current) setState({ data: res.data, error: null, loading: false });
      },
      (error) => {
        if (request === latest.current) setState({ data: null, error, loading: false });
      }
    );
  }, [fetcher]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setData = useCallback(
    (change) => setState((s) => ({ ...s, data: typeof change === "function" ? change(s.data) : change })),
    []
  );

  return { ...state, reload, setData };
}
