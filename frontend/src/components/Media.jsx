import { useState } from "react";
import { ExternalLink, PlayCircle } from "lucide-react";
import { mediaUrl, videoEmbed } from "@/lib/api";

export function VideoBlock({ file, link, className = "", testid = "video-player" }) {
  if (file) {
    return (
      <video src={mediaUrl(file)} controls playsInline preload="metadata" className={`w-full bg-black ${className}`} data-testid={testid}
        onClick={(e) => e.stopPropagation()} />
    );
  }
  const embed = videoEmbed(link);
  if (embed) {
    return (
      <div className={`relative w-full aspect-video bg-black ${className}`} data-testid={testid}>
        <iframe src={embed} title="Video" className="absolute inset-0 w-full h-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  if (link) {
    return (
      <a href={link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl bg-subtle px-3 py-2.5 text-sm font-semibold text-brand" data-testid={testid}>
        <PlayCircle className="w-5 h-5" /> Open video link <ExternalLink className="w-3.5 h-3.5" />
      </a>
    );
  }
  return null;
}

export function MediaGallery({ photos = [], videoFile, videoLink, aspect = "aspect-[4/3]", testid = "media-gallery" }) {
  const hasVideo = videoFile || videoEmbed(videoLink);
  const slides = [...photos.map((p) => ({ type: "photo", src: p })), ...(hasVideo ? [{ type: "video" }] : [])];
  const [idx, setIdx] = useState(0);
  if (!slides.length) return null;
  const onScroll = (e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth));
  return (
    <div className="relative" data-testid={testid}>
      <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar" onScroll={onScroll}>
        {slides.map((s, i) => (
          <div key={i} className={`w-full shrink-0 snap-center ${aspect} bg-subtle flex items-center overflow-hidden`}>
            {s.type === "photo" ? (
              <img src={mediaUrl(s.src)} alt="" loading="lazy" className="w-full h-full object-cover" />
            ) : (
              <VideoBlock file={videoFile} link={videoLink} className="h-full object-contain" testid={`${testid}-video`} />
            )}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="absolute bottom-2 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
          {slides.map((s, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === idx ? "w-4 bg-white" : "w-1.5 bg-white/60"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
