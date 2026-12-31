import type { Draft } from "../lib/importCards";

type CardFieldsProps = {
  value: Draft;
  onChange: (value: Draft) => void;
  /** Tells repeated fields apart for screen readers. */
  number?: number;
  autoFocus?: boolean;
};

const PARTS = [
  ["question", "Question"],
  ["answer", "Answer"],
] as const;

/** A question and an answer that grow with their text. */
export function CardFields({ value, onChange, number, autoFocus }: CardFieldsProps) {
  return (
    <div className="grid gap-3">
      {PARTS.map(([part, label]) => (
        <label key={part} className="block">
          <span className={number === undefined ? "font-bold" : "sr-only"}>
            {label}
            {number !== undefined && ` ${number}`}
          </span>
          <textarea
            rows={1}
            required
            maxLength={2000}
            autoFocus={autoFocus && part === "question"}
            placeholder={label}
            value={value[part]}
            onChange={(e) => onChange({ ...value, [part]: e.target.value })}
            className={`field field-sizing-content resize-none ${number === undefined ? "mt-1.5" : ""} ${part === "answer" ? "font-bold" : ""}`}
          />
        </label>
      ))}
    </div>
  );
}
