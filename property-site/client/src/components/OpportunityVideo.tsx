import { useEffect, useRef, useState } from "react";
import { setonServiceAssets as media } from "@/lib/setonServiceAssets";

export default function OpportunityVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (reducedMotion) video.current?.pause();
  }, [reducedMotion]);
  if (failed) {
    return (
      <div className="si-video-fallback" role="status">
        <img
          src={media.heroPoster}
          alt="Poster from the supplied opportunity concept video"
        />
        <p>
          The video could not load.{" "}
          <a href={media.heroVideo} target="_blank" rel="noopener noreferrer">
            Try opening the video
          </a>
          .
        </p>
      </div>
    );
  }
  return (
    <video
      ref={video}
      className="si-opportunity-video"
      src={media.heroVideo}
      poster={media.heroPoster}
      aria-label="The Opportunity: owner-supplied concept video"
      autoPlay={!reducedMotion}
      loop={!reducedMotion}
      muted
      playsInline
      controls
      preload="metadata"
      onError={() => setFailed(true)}
    >
      Your browser does not support embedded video.{" "}
      <a href={media.heroVideo}>Open the supplied video</a>.
    </video>
  );
}
