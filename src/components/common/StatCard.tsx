import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  colorScheme?: 'blue' | 'purple' | 'amber' | 'emerald' | 'rose' | 'yellow' | 'primary';
  onClick?: () => void;
  badge?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  colorScheme = 'primary',
  onClick,
  badge,
}) => {
  const schemeStyles = {
    primary: {
      bg: 'bg-[#F7E5ED] dark:bg-[#321C28]',
      text: 'text-[#970747] dark:text-[#E2568D]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D]',
    },
    rose: {
      bg: 'bg-[#F7E5ED] dark:bg-[#321C28]',
      text: 'text-[#970747] dark:text-[#E2568D]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D]',
    },
    yellow: {
      bg: 'bg-[#F7E5ED] dark:bg-[#321C28]',
      text: 'text-[#970747] dark:text-[#E2568D]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D]',
    },
    amber: {
      bg: 'bg-[#FCF6E9] dark:bg-[#362A19]',
      text: 'text-[#C58A24] dark:text-[#D99B35]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#FCF6E9] text-[#C58A24] dark:bg-[#362A19] dark:text-[#D99B35]',
    },
    blue: {
      bg: 'bg-[#F7E5ED] dark:bg-[#321C28]',
      text: 'text-[#970747] dark:text-[#E2568D]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D]',
    },
    purple: {
      bg: 'bg-[#F7E5ED] dark:bg-[#321C28]',
      text: 'text-[#970747] dark:text-[#E2568D]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D]',
    },
    emerald: {
      bg: 'bg-[#EAF5EF] dark:bg-[#1E3326]',
      text: 'text-[#39845A] dark:text-[#4E9A6F]',
      border: 'border-[#E9D8E0] dark:border-[#442E3B]',
      badge: 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#4E9A6F]',
    },
  }[colorScheme] || {
    bg: 'bg-[#F7E5ED] dark:bg-[#321C28]',
    text: 'text-[#970747] dark:text-[#E2568D]',
    border: 'border-[#E9D8E0] dark:border-[#442E3B]',
    badge: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D]',
  };

  return (
    <div
      onClick={onClick}
      className={`p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs hover:shadow-md hover:border-[#970747]/70 transition-all duration-200 relative overflow-hidden group ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF]">
            {title}
          </p>
          <div className="flex items-baseline gap-2">
            <h4 className="text-2xl font-extrabold text-[#970747] dark:text-[#E2568D] tracking-tight">
              {value}
            </h4>
            {badge && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${schemeStyles.badge}`}>
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] line-clamp-1">
              {subtitle}
            </p>
          )}
        </div>
        <div className={`p-3 rounded-2xl ${schemeStyles.bg} ${schemeStyles.text} transition-transform group-hover:scale-110 duration-200`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};
