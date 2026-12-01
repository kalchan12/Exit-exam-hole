'use client';

export type AdminMajor = 'CSE' | 'Software' | 'Both';

interface MajorSelectProps {
  value: AdminMajor;
  onChange: (value: AdminMajor) => void;
}

export default function MajorSelect({ value, onChange }: MajorSelectProps) {
  return (
    <div className="space-y-1 flex-1 w-full">
      <label className="label-text">Major Focus</label>
      <select
        value={value}
        onChange={e => onChange(e.target.value as AdminMajor)}
        className="input-field cursor-pointer"
      >
        <option value="Both">Both CSE &amp; Software</option>
        <option value="CSE">Computer Science (CSE)</option>
        <option value="Software">Software Engineering</option>
      </select>
    </div>
  );
}
