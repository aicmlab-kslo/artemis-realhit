import { useCallback, useEffect, useRef } from "react";
import { useCameraRecordingStore } from "@/contexts/CameraRecordingContext";

export type UseCameraRecorderOptions = {
  stream: MediaStream | null;
  running: boolean;
};

/** The page owns the camera attachment, while the app owns its saved clip. */
export function useCameraRecorder({ stream, running }: UseCameraRecorderOptions) {
  const { attachCamera, detachCamera, start: startRecording, ...state } = useCameraRecordingStore();
  const owner = useRef(Symbol("camera-page"));
  useEffect(() => {
    const token = owner.current;
    attachCamera(token, stream, running);
    return () => detachCamera(token);
  }, [stream, running, attachCamera, detachCamera]);
  const start = useCallback(() => {
    // Use current props even if a click precedes the attachment effect.
    attachCamera(owner.current, stream, running);
    startRecording();
  }, [stream, running, attachCamera, startRecording]);
  return { ...state, start };
}
