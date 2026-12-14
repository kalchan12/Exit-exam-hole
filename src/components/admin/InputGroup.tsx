'use client';

import { useId } from 'react';

interface InputGroupProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}

export default function InputGroup({
  label,
  value,
  onChange,
  placeholder,
  required = false,
}: InputGroupProps) {
  const id = useId();
  return (
    <div className="space-y-1 flex-1 w-full">
      <label htmlFor={id} className="label-text">
        {label} {required && <span className="text-primary">*</span>}
      </label>
      <input
        id={id}
        type="text"
        required={required}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="input-field"
        placeholder={placeholder}
      />
    </div>
  );
}
