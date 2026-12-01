import React from 'react';
import { GraduationCap } from 'lucide-react';

interface SchoolLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
}

/**
 * Placeholder identitas & logo resmi SMKN 46 Jakarta.
 * Dapat diganti kapan saja dengan file gambar logo resmi sekolah (e.g. <img src="/logo-smkn46.png" />).
 */
export const SchoolLogo: React.FC<SchoolLogoProps> = ({
  size = 'md',
  showText = false,
  subtitle = 'SMKN 46 Jakarta',
}) => {
  const boxSize =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-14 h-14 rounded-3xl'
      : 'w-10 h-10 rounded-2xl';

  const iconSize =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  const badgeTextSize =
    size === 'sm' ? 'text-[8px]' : size === 'lg' ? 'text-[10px]' : 'text-[9px]';

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`relative ${boxSize} bg-gradient-to-tr from-[#970747] via-[#B5175C] to-[#7D063B] flex items-center justify-center text-white shadow-xs shrink-0 border border-white/20`}
        title="Logo Placeholder SMKN 46 Jakarta"
      >
        <GraduationCap className={iconSize} />
        <span
          className={`absolute -bottom-1 -right-1 px-1 py-0.2 rounded-md bg-white text-[#970747] font-black leading-tight border border-[#E9D8E0] shadow-2xs ${badgeTextSize}`}
        >
          46
        </span>
      </div>

      {showText && (
        <div className="text-left">
          <h1 className="text-lg font-black tracking-tight text-[#29212A] dark:text-[#FCF6F9] leading-none">
            School<span className="text-[#970747] dark:text-[#E2568D]">Hub</span>
          </h1>
          <p className="text-[10px] font-bold text-[#756A73] dark:text-[#C5B4BF] mt-0.5 tracking-tight">
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};
