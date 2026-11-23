import type { LucideIcon } from 'lucide-react';

interface NavTabProps {
  icon: LucideIcon;
  label: string;
  isActive: boolean;
  onClick: () => void;
}

export default function NavTab({ icon: Icon, label, isActive, onClick }: NavTabProps) {
  return (
    <button
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
        isActive
          ? 'border-emerald-primary text-emerald-primary'
          : 'border-transparent text-gray-600 hover:border-gray-300 hover:text-gray-900'
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}
