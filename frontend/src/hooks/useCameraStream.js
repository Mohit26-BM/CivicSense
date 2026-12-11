import { useEffect, useRef, useState } from "react";

// Shows the rear camera in a <video> while `active`, and releases it afterwards.
export function useCameraStream(active) {
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    let stream;
    let stopped = false;
    setFailed(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setFailed(true); // happens on http:// addresses other than localhost
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((track) => track.stop());
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setFailed(true));
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [active]);

  return { videoRef, failed };
}
