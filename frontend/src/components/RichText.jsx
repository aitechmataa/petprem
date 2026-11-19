import { useRef } from "react";
import { Bold, Italic, List } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|\s)_(.+?)_(?=\s|$|[.,!?])/g, "$1<em>$2</em>");

function toHtml(text) {
  const blocks = [];
  let list = null;
  (text || "").split("\n").forEach((line) => {
    if (/^\s*[-*]\s+/.test(line)) {
      list = list || [];
      list.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ""))}</li>`);
      return;
    }
    if (list) { blocks.push(`<ul>${list.join("")}</ul>`); list = null; }
    if (line.trim()) blocks.push(`<p>${inline(line)}</p>`);
  });
  if (list) blocks.push(`<ul>${list.join("")}</ul>`);
  return blocks.join("");
}

export function RichText({ text, className = "", testid }) {
  return <div className={`rich text-[15px] leading-relaxed text-ink ${className}`} data-testid={testid} dangerouslySetInnerHTML={{ __html: toHtml(text) }} />;
}

export function RichEditor({ value, onChange, placeholder, testid = "rich-editor" }) {
  const ref = useRef(null);
  const wrap = (before, after = before) => {
    const el = ref.current;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e) || "text";
    onChange(value.slice(0, s) + before + sel + after + value.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + sel.length); });
  };
  const bullet = () => {
    const s = ref.current.selectionStart;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    onChange(value.slice(0, lineStart) + "- " + value.slice(lineStart));
  };
  const btn = "p-2 rounded-lg text-ink2 hover:bg-subtle hover:text-ink transition-colors";
  return (
    <div className="rounded-xl border border-input bg-surface focus-within:ring-2 focus-within:ring-ring/40">
      <div className="flex gap-1 border-b border-line px-1.5 py-1">
        <button type="button" className={btn} onClick={() => wrap("**")} data-testid={`${testid}-bold`} aria-label="Bold"><Bold className="w-4 h-4" /></button>
        <button type="button" className={btn} onClick={() => wrap("_")} data-testid={`${testid}-italic`} aria-label="Italic"><Italic className="w-4 h-4" /></button>
        <button type="button" className={btn} onClick={bullet} data-testid={`${testid}-list`} aria-label="Bullet list"><List className="w-4 h-4" /></button>
      </div>
      <Textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={5}
        className="border-0 focus-visible:ring-0 bg-transparent resize-y"
        data-testid={testid}
      />
    </div>
  );
}
