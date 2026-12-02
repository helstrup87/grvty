"use client";
import { useEffect, useRef, useState, useTransition } from "react";

type Turn = { role: "user" | "assistant"; content: string };
type SendResult = { messages: Turn[]; error?: string };

export function AiChat({
  initial,
  send,
  labels,
  autoStart,
}: {
  initial: Turn[];
  send: (message: string) => Promise<SendResult>;
  labels: { placeholder: string; send: string; you: string; ai: string; thinking: string; errors: Record<string, string>; start: string };
  autoStart?: boolean;
}) {
  const [messages, setMessages] = useState<Turn[]>(initial);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const submit = (text: string) => {
    setError(null);
    if (text) setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    startTransition(async () => {
      const r = await send(text);
      setMessages(r.messages);
      if (r.error) setError(labels.errors[r.error] ?? labels.errors["ai-failed"]);
    });
  };

  useEffect(() => {
    if (autoStart && !started.current && initial.length === 0) {
      started.current = true;
      submit("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, pending]);

  return (
    <div className="flex flex-col rounded-2xl border border-line bg-space/50">
      <div className="max-h-[480px] min-h-[240px] space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && !pending && (
          <div className="text-center">
            <button type="button" className="btn-secondary" onClick={() => submit("")}>
              {labels.start}
            </button>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
                m.role === "user" ? "bg-violet/25 text-ink" : "border border-line bg-surface-2 text-ink-2"
              }`}
            >
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-4">
                {m.role === "user" ? labels.you : labels.ai}
              </div>
              {m.content}
            </div>
          </div>
        ))}
        {pending && <div className="animate-pulse text-xs text-ink-3">{labels.thinking}</div>}
        {error && <div className="rounded-lg border border-pink/40 bg-pink/10 px-3 py-2 text-xs text-pink">{error}</div>}
        <div ref={bottom} />
      </div>
      <form
        className="flex gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim() && !pending) submit(input.trim());
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (input.trim() && !pending) submit(input.trim());
            }
          }}
          rows={2}
          placeholder={labels.placeholder}
          className="input resize-none"
        />
        <button type="submit" disabled={pending || !input.trim()} className="btn-primary self-end">
          {labels.send}
        </button>
      </form>
    </div>
  );
}
