import { useCallback, useEffect, useRef, useState } from "react";
import {
  createCameraRecorderController,
  type CameraRecorderController,
  type CameraRecordingState,
} from "@/lib/cameraRecorder";

/** Owned by the app-level provider, not by an individual camera page. */
export function useCameraRecorderState() {
  const controllerRef = useRef<CameraRecorderController | null>(null);
  const cameraRef = useRef<{ stream: MediaStream | null; running: boolean }>({ stream: null, running: false });
  const [state, setState] = useState<CameraRecordingState>({
    supported: false,
    recording: false,
    stopping: false,
    elapsedSeconds: 0,
    clip: null,
    downloaded: false,
    issue: null,
  });

  useEffect(() => {
    // Create inside setup so StrictMode does not reuse a disposed controller.
    const controller = createCameraRecorderController();
    controllerRef.current = controller;
    let alive = true;
    let unloadListening = false;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const current = controller.getSnapshot();
      if (current.recording || current.stopping || (current.clip && !current.downloaded)) {
        event.preventDefault();
        // A browser-level close/reload prompt; mobile app termination may skip it.
        event.returnValue = true;
      }
    };
    const update = () => {
      if (!alive) return;
      const current = controller.getSnapshot();
      const unsaved = current.recording || current.stopping || !!(current.clip && !current.downloaded);
      if (unsaved !== unloadListening) {
        unloadListening = unsaved;
        if (unsaved) window.addEventListener("beforeunload", beforeUnload);
        else window.removeEventListener("beforeunload", beforeUnload);
      }
      setState(current);
    };
    const unsubscribe = controller.subscribe(update);
    controller.setCamera(cameraRef.current.stream, cameraRef.current.running);
    update();
    return () => {
      alive = false;
      unsubscribe();
      window.removeEventListener("beforeunload", beforeUnload);
      if (controllerRef.current === controller) controllerRef.current = null;
      controller.dispose();
    };
  }, []);

  const setCamera = useCallback((stream: MediaStream | null, running: boolean) => {
    cameraRef.current = { stream, running };
    controllerRef.current?.setCamera(stream, running);
  }, []);
  const start = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.setCamera(cameraRef.current.stream, cameraRef.current.running);
    controller.start();
  }, []);
  const stop = useCallback(() => controllerRef.current?.stop(), []);
  const download = useCallback(() => controllerRef.current?.download(), []);
  const clear = useCallback(() => controllerRef.current?.clear(), []);

  return { ...state, setCamera, start, stop, download, clear };
}
