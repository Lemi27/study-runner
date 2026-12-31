import { useState, type SubmitEvent } from "react";
import { errorMessage } from "../lib/api";
import { ErrorLine, Field, Key, Quiet } from "./ui";

type RenameProps = {
  what: string;
  name: string;
  onSave: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
  /** What the person loses, for the confirmation. */
  warning: string;
};

/** Rename and delete, tucked at the foot of a page until wanted. */
export function Rename({ what, name, onSave, onDelete, warning }: RenameProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      setDraft(null);
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function save(e: SubmitEvent) {
    e.preventDefault();
    void attempt(() => onSave(draft!));
  }

  return (
    <section className="mt-12">
      <ErrorLine>{problem}</ErrorLine>
      {draft === null ? (
        <div className="-ml-2 flex gap-4">
          <Quiet onClick={() => setDraft(name)}>Rename {what}</Quiet>
          <Quiet
            danger
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Delete "${name}"? ${warning}`)) void attempt(onDelete);
            }}
          >
            Delete {what}
          </Quiet>
        </div>
      ) : (
        <form onSubmit={save} className="grid gap-4">
          <Field label={`New name for this ${what}`} value={draft} onChange={(e) => setDraft(e.target.value)} required maxLength={200} autoFocus />
          <div className="flex gap-3">
            <Key type="submit" disabled={busy}>
              Save name
            </Key>
            <Key look="plain" onClick={() => setDraft(null)}>
              Cancel
            </Key>
          </div>
        </form>
      )}
    </section>
  );
}
