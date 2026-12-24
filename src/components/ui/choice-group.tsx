interface ChoiceGroupProps<T extends string> {
  label: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  hint?: string;
}

/** A radio group drawn as a row of soft pills. */
export function ChoiceGroup<T extends string>({ label, name, value, options, onChange, hint }: ChoiceGroupProps<T>) {
  return (
    <fieldset>
      <legend className="font-bold">{label}</legend>
      <div className="mt-2 flex gap-1 rounded-2xl bg-parchment-deep p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex-1 cursor-pointer rounded-xl px-2 py-2 text-center text-sm transition-colors has-checked:bg-moss has-checked:font-bold has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-lavender"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint && <p className="mt-2 text-sm text-forest-soft">{hint}</p>}
    </fieldset>
  );
}
