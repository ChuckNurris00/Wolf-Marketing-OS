import { TASK_ACTIONS } from "@/lib/format";
import { taskControlAction } from "@/app/app/os-actions";

/** Bedienknöpfe je Status; jede Aktion wird in der Datenbank gegen die Übergangsmatrix und Rechte geprüft. */
export function TaskControls({ id, status, kind, back, withNote = false }: { id: string; status: string; kind: string; back?: string; withNote?: boolean }) {
  const actions = [...(TASK_ACTIONS[status] ?? [])];
  if (kind === "human" && ["queued", "running"].includes(status)) actions.unshift(["complete", "Erledigt melden"]);
  if (!actions.length) return null;
  return (
    <form action={taskControlAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="task_id" value={id} />
      {back && <input type="hidden" name="back" value={back} />}
      {(withNote || kind === "human") && (
        <input name="note" placeholder={kind === "human" ? "Nachweis / Notiz" : "Notiz (optional)"} maxLength={2000}
          className="min-w-[180px] flex-1 rounded-lg border border-line px-2 py-1 text-[13.5px]" />
      )}
      {actions.map(([a, label]) => (
        <button key={a} name="action" value={a}
          className={`rounded-lg border px-2.5 py-1 text-[13px] ${a === "approve" || a === "complete" ? "border-accent bg-accent text-white" : a === "cancel" || a === "reject" ? "border-err/30 text-err" : "border-line"}`}>
          {label}
        </button>
      ))}
    </form>
  );
}
