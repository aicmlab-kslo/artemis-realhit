import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import { useCameraRecorderState } from "@/hooks/useCameraRecorderState";

type RecorderState = ReturnType<typeof useCameraRecorderState>;
type ContextValue = Omit<RecorderState, "setCamera"> & {
  attachCamera: (owner: symbol, stream: MediaStream | null, running: boolean) => void;
  detachCamera: (owner: symbol) => void;
};

const CameraRecordingContext = createContext<ContextValue | null>(null);

/** Route changes release the camera, but retain the recorder and pending video. */
export function CameraRecordingProvider({ children }: { children: ReactNode }) {
  const { setCamera, ...recorder } = useCameraRecorderState();
  const ownerRef = useRef<symbol | null>(null);
  const attachCamera = useCallback((owner: symbol, stream: MediaStream | null, running: boolean) => {
    ownerRef.current = owner;
    setCamera(stream, running);
  }, [setCamera]);
  const detachCamera = useCallback((owner: symbol) => {
    if (ownerRef.current !== owner) return;
    ownerRef.current = null;
    setCamera(null, false);
  }, [setCamera]);
  const value = useMemo(() => ({ ...recorder, attachCamera, detachCamera }), [recorder, attachCamera, detachCamera]);
  return <CameraRecordingContext.Provider value={value}>{children}</CameraRecordingContext.Provider>;
}

export function useCameraRecordingStore() {
  const context = useContext(CameraRecordingContext);
  if (!context) throw new Error("CameraRecordingProvider is missing");
  return context;
}
