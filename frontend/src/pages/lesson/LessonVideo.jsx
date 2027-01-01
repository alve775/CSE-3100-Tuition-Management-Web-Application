import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import PropTypes from "prop-types";
import { normalizeSeconds } from "./studyState.js";

function clampToDuration(seconds, duration) {
  const safe = normalizeSeconds(seconds);
  if (Number.isFinite(duration) && duration > 0) {
    return Math.min(safe, Math.max(0, duration - 0.1));
  }
  return safe;
}

// The video in its frame. Give it a new key for every lesson, so that nothing of the old
// lesson stays.
//
// src: undefined while the address is not known. The frame is there already then.
// onTryAgain: asks the server for a new address, and gives back whether there is one.
// initialResumeTime: saved playback second to restore automatically when metadata arrives.
const LessonVideo = forwardRef(
  (
    {
      src,
      title,
      initialResumeTime = 0,
      onEnded,
      onTryAgain,
      onTimeUpdate,
      onSaveResume,
      onClearResume,
    },
    ref
  ) => {
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [startAt, setStartAt] = useState(0); // in seconds, set on playback error
    const [focusMoves, setFocusMoves] = useState(0);

    const content = useRef(null); // the video, or the button that takes its place
    const appliedInitialResume = useRef(false);
    const pendingSeek = useRef(null);
    const lastKnownTime = useRef(normalizeSeconds(initialResumeTime));
    const lastSavedTime = useRef(normalizeSeconds(initialResumeTime));
    const lastSavedAt = useRef(0);
    const ended = useRef(false);
    const onSaveResumeRef = useRef(onSaveResume);
    onSaveResumeRef.current = onSaveResume;

    // Keep initial resume available if study state hydrates before playback begins.
    useEffect(() => {
      if (!appliedInitialResume.current && lastKnownTime.current === 0 && initialResumeTime > 0) {
        lastKnownTime.current = normalizeSeconds(initialResumeTime);
        lastSavedTime.current = lastKnownTime.current;
      }
    }, [initialResumeTime]);

    // When one of them had the focus and is replaced by the other, that one gets it.
    useEffect(() => {
      if (focusMoves > 0) content.current?.focus();
    }, [focusMoves]);

    // Flush the exact playback timestamp on page hide or when leaving the lesson.
    useEffect(() => {
      const flush = () => {
        if (!ended.current && lastKnownTime.current > 0) {
          onSaveResumeRef.current?.(lastKnownTime.current);
        }
      };
      window.addEventListener("pagehide", flush);
      return () => {
        window.removeEventListener("pagehide", flush);
        flush();
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        seekTo(seconds) {
          const target = normalizeSeconds(seconds);
          ended.current = false;
          lastKnownTime.current = target;
          lastSavedTime.current = target;
          lastSavedAt.current = Date.now();
          appliedInitialResume.current = true;

          const node = content.current;
          if (!failed && node && node.tagName === "VIDEO") {
            const clamped = clampToDuration(target, node.duration);
            node.currentTime = clamped;
            // If metadata has not loaded yet, apply again once metadata arrives.
            pendingSeek.current = node.readyState === 0 ? target : null;
          } else {
            pendingSeek.current = target;
            if (failed) setStartAt(target);
          }

          onTimeUpdate?.(target);
          if (target === 0) {
            onClearResume?.();
          } else {
            onSaveResume?.(target);
          }
        },
        getCurrentTime() {
          const node = content.current;
          if (!failed && node && node.tagName === "VIDEO" && Number.isFinite(node.currentTime)) {
            if (node.currentTime > 0 || appliedInitialResume.current || lastKnownTime.current === 0) {
              return normalizeSeconds(node.currentTime);
            }
          }
          return normalizeSeconds(lastKnownTime.current);
        },
      }),
      [failed, onClearResume, onSaveResume, onTimeUpdate]
    );

    const moveFocus = () => setFocusMoves((count) => count + 1);

    const handleLoadedMetadata = ({ currentTarget: video }) => {
      let target = 0;
      if (pendingSeek.current !== null) {
        target = clampToDuration(pendingSeek.current, video.duration);
        pendingSeek.current = null;
        appliedInitialResume.current = true;
      } else if (startAt > 0) {
        target = clampToDuration(startAt, video.duration);
        appliedInitialResume.current = true;
      } else if (!appliedInitialResume.current && initialResumeTime > 0) {
        target = clampToDuration(initialResumeTime, video.duration);
        appliedInitialResume.current = true;
      }

      video.currentTime = target;
      lastKnownTime.current = normalizeSeconds(target);
      onTimeUpdate?.(lastKnownTime.current);
    };

    const handleTimeUpdate = ({ currentTarget: video }) => {
      const current = normalizeSeconds(video.currentTime);
      pendingSeek.current = null;
      lastKnownTime.current = current;
      if (current > 0) ended.current = false;
      onTimeUpdate?.(current);

      const now = Date.now();
      if (
        current > 0 &&
        (Math.abs(current - lastSavedTime.current) >= 1 || now - lastSavedAt.current >= 1500)
      ) {
        lastSavedTime.current = current;
        lastSavedAt.current = now;
        onSaveResume?.(current);
      }
    };

    const handlePauseOrSeek = ({ currentTarget: video }) => {
      const current = normalizeSeconds(video.currentTime);
      pendingSeek.current = null;
      lastKnownTime.current = current;
      onTimeUpdate?.(current);
      if (video.ended) return;
      lastSavedTime.current = current;
      lastSavedAt.current = Date.now();
      if (current > 0) {
        onSaveResume?.(current);
      }
    };

    const handleEnded = () => {
      ended.current = true;
      lastKnownTime.current = 0;
      lastSavedTime.current = 0;
      onTimeUpdate?.(0);
      onClearResume?.();
      onEnded();
    };

    const handleError = ({ currentTarget: video }) => {
      // It is 0 if the video did not even start. Then an earlier place still counts.
      const captured = video.currentTime || startAt;
      setStartAt(captured);
      if (captured > 0) {
        const normalized = normalizeSeconds(captured);
        lastKnownTime.current = normalized;
        lastSavedTime.current = normalized;
        onSaveResume?.(normalized);
      }
      setFailed(true);
      if (document.activeElement === video) moveFocus();
    };

    const tryAgain = async () => {
      setBusy(true);
      const worked = await onTryAgain();
      setBusy(false);
      if (worked) setFailed(false);
      moveFocus();
    };

    return (
      <div className="lesson-video">
        {failed && (
          <div role="alert">
            <p>This video could not be played.</p>
            <button ref={content} type="button" className="btn" disabled={busy} onClick={tryAgain}>
              {busy ? "Please wait..." : "Try again"}
            </button>
          </div>
        )}
        {src && !failed && (
          <video
            ref={content}
            src={src}
            aria-label={title}
            controls
            playsInline
            preload="metadata"
            controlsList="nodownload"
            tabIndex={0} // not every browser lets a video have the focus without it
            // Only after an error, to go on where it stopped
            autoPlay={startAt > 0}
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onPause={handlePauseOrSeek}
            onSeeked={handlePauseOrSeek}
            onEnded={handleEnded}
            onError={handleError}
          />
        )}
      </div>
    );
  }
);

LessonVideo.displayName = "LessonVideo";

LessonVideo.propTypes = {
  src: PropTypes.string,
  title: PropTypes.string.isRequired,
  initialResumeTime: PropTypes.number,
  onEnded: PropTypes.func.isRequired,
  onTryAgain: PropTypes.func.isRequired,
  onTimeUpdate: PropTypes.func,
  onSaveResume: PropTypes.func,
  onClearResume: PropTypes.func,
};

export default LessonVideo;
