import { useState, type SubmitEvent } from "react";
import { errorMessage } from "../lib/api";
import { ErrorLine, Field, Key } from "./ui";

type AddByNameProps = {
  label: string;
  placeholder: string;
  look?: "main" | "plain";
  onAdd: (name: string) => Promise<void>;
};

/** One field and a button: how courses and lectures are made. */
export function AddByName({ label, placeholder, look = "main", onAdd }: AddByNameProps) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function add(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await onAdd(name);
      setName("");
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={add} className="mt-8">
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field label={label} placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        </div>
        <Key type="submit" look={look} disabled={busy}>
          Add
        </Key>
      </div>
      <ErrorLine>{problem}</ErrorLine>
    </form>
  );
}
