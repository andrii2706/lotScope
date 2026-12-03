"use client";


export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div className={className}>
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className="tabs tabs-box flex-nowrap rounded-[10px] bg-base-200 p-1"
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={`tab h-8 flex-1 rounded-[7px] px-2 text-[13px] leading-tight ${active ? "tab-active font-semibold" : "font-medium"}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
