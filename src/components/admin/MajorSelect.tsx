'use client';

import { useId } from 'react';

export type AdminMajor = 'CSE' | 'Software' | 'Both';

interface MajorSelectProps {
  value: AdminMajor;
  onChange: (value: AdminMajor) => void;
}

export default function MajorSelect({ value, onChange }: MajorSelectProps) {
  const id = useId();
  return (
    <div className="space-y-1 flex-1 w-full">
      <label htmlFor={id} className="label-text">Major Focus</label>
      <select
        id={id}
        value={value}
        onChange={e => onChange(e.target.value as AdminMajor)}
        className="input-field cursor-pointer"
      >
        <option value="Both">Both CSE &amp; Software</option>
        <option value="CSE">Computer Science and Engineering (CSE)</option>
        <option value="Software">Software Engineering</option>
      </select>
    </div>
  );
}
