import { useEffect,useRef } from "react";
import { X } from "lucide-react";

export const SURFACE="rounded-2xl border border-[var(--border)] bg-[var(--surface)]";
export const INPUT="w-full min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/10 disabled:opacity-50";
export const PRIMARY="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--text-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--background)] transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40";
export const SECONDARY="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40";
export const ICON_BUTTON="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-40";
export const DANGER="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40";
export function Field({label,children}) {return <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">{label}{children}</label>}
export function Alert({children}) {return <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300">{children}</p>}
export function Modal({title,description,children,busy=false,onClose,wide=false}) {
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current;el?.showModal();return()=>{el?.close();};},[]);
  return <dialog ref={ref} aria-label={title}
    onCancel={e=>{e.preventDefault();if(!busy)onClose();}}
    className={`m-auto max-h-[90dvh] w-[92vw] ${wide?"max-w-4xl":"max-w-lg"} overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/55`}>
    <header className="flex items-start justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4 sm:px-6">
      <div className="min-w-0"><h2 className="text-lg font-bold tracking-tight">{title}</h2>{description&&<p className="mt-1 break-words text-xs text-[var(--text-muted)]">{description}</p>}</div>
      <button type="button" className={ICON_BUTTON} disabled={busy} aria-label="Close dialog" onClick={onClose}><X size={19}/></button>
    </header>
    <div className="space-y-4 p-5 sm:p-6">{children}</div>
  </dialog>;
}
