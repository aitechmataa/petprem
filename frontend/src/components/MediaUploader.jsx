import { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, Mic, Video, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { errMsg, mediaUrl, uploadFile } from "@/lib/api";

const MB = 1024 * 1024;

function useUploader(onBusy) {
  const [progress, setProgress] = useState(null);
  const run = async (file) => {
    setProgress(0);
    onBusy?.(true);
    try {
      return await uploadFile(file, setProgress);
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    } finally {
      setProgress(null);
      onBusy?.(false);
    }
  };
  return { progress, run };
}

function PickButton({ icon: Icon, label, accept, multiple, onFiles, disabled, testid }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => ref.current.click()} data-testid={testid}
        className="flex items-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface px-3.5 py-2.5 text-sm font-semibold text-ink2 hover:border-brand hover:text-brand transition-colors disabled:opacity-50">
        <Icon className="w-4 h-4" /> {label}
      </button>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} data-testid={`${testid}-input`}
        onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} />
    </>
  );
}

export function MediaUploader({ value, onChange, onBusy, maxPhotos = 6, allowLink = true, testid = "media" }) {
  const { progress, run } = useUploader(onBusy);
  const { photos = [], video_file = null, video_link = "" } = value;

  const addPhotos = async (files) => {
    const room = maxPhotos - photos.length;
    if (files.length > room) toast.warning(`Up to ${maxPhotos} photos`);
    const next = [...photos];
    for (const f of files.slice(0, room)) {
      if (f.size > 10 * MB) { toast.error(`${f.name} is over 10 MB`); continue; }
      const r = await run(f);
      if (r) next.push(r.path);
    }
    onChange({ ...value, photos: next });
  };

  const addVideo = async ([f]) => {
    if (!f) return;
    if (f.size > 50 * MB) {
      toast.error("Video file exceeds 50 MB. Please choose a shorter clip or paste a YouTube / Google Drive link instead.");
      return;
    }
    const r = await run(f);
    if (r) onChange({ ...value, video_file: r.path });
  };

  return (
    <div className="space-y-3" data-testid={testid}>
      {photos.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {photos.map((p) => (
            <div key={p} className="relative w-20 h-20 rounded-xl overflow-hidden bg-subtle">
              <img src={mediaUrl(p)} alt="" className="w-full h-full object-cover" />
              <button type="button" onClick={() => onChange({ ...value, photos: photos.filter((x) => x !== p) })}
                className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white" data-testid={`${testid}-remove-photo`}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      {video_file && (
        <div className="relative rounded-xl overflow-hidden bg-black">
          <video src={mediaUrl(video_file)} controls playsInline className="w-full max-h-56" />
          <button type="button" onClick={() => onChange({ ...value, video_file: null })}
            className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white" data-testid={`${testid}-remove-video`}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {progress !== null && (
        <div className="space-y-1" data-testid={`${testid}-progress`}>
          <div className="flex items-center gap-2 text-xs text-ink2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading… {progress}%</div>
          <div className="h-1.5 rounded-full bg-subtle overflow-hidden"><div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} /></div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {maxPhotos > 0 && (
          <PickButton icon={ImagePlus} label={`Photos (${photos.length}/${maxPhotos})`} accept="image/*" multiple
            disabled={progress !== null || photos.length >= maxPhotos} onFiles={addPhotos} testid={`${testid}-add-photos`} />
        )}
        {!video_file && (
          <PickButton icon={Video} label="Video (max 50 MB)" accept="video/*" disabled={progress !== null} onFiles={addVideo} testid={`${testid}-add-video`} />
        )}
      </div>
      {allowLink && !video_file && (
        <div className="relative">
          <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
          <Input value={video_link} onChange={(e) => onChange({ ...value, video_link: e.target.value })} className="pl-9"
            placeholder="Or paste a YouTube / Google Drive video link" data-testid={`${testid}-video-link`} />
        </div>
      )}
    </div>
  );
}

export function AttachmentUploader({ value, onChange, onBusy, testid = "attachments" }) {
  const { progress, run } = useUploader(onBusy);
  const add = async ([f]) => {
    if (!f) return;
    const r = await run(f);
    if (r) onChange([...value, { path: r.path, kind: r.kind }]);
  };
  return (
    <div className="space-y-2" data-testid={testid}>
      {value.map((a) => (
        <div key={a.path} className="flex items-center justify-between rounded-lg bg-subtle px-3 py-2 text-sm">
          <span className="capitalize">{a.kind} attached</span>
          <button type="button" onClick={() => onChange(value.filter((x) => x.path !== a.path))} className="text-ink3"><X className="w-4 h-4" /></button>
        </div>
      ))}
      {progress !== null && <p className="text-xs text-ink2">Uploading… {progress}%</p>}
      {value.length < 4 && (
        <PickButton icon={Mic} label="Attach photo, audio or video" accept="image/*,audio/*,video/*" disabled={progress !== null} onFiles={add} testid={`${testid}-add`} />
      )}
    </div>
  );
}
