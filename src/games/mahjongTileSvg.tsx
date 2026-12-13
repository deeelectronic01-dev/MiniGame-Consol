import React from 'react';

interface MahjongTileGraphicProps {
  symId: string;
  isWild?: boolean;
  compact?: boolean;
}

const BambooStalk: React.FC<{ x: number; y: number; h: number; color: string; jointColor?: string }> = ({
  x,
  y,
  h,
  color,
  jointColor = '#FEF9C3',
}) => (
  <g>
    <rect x={x - 3} y={y} width={6} height={h} rx={2.5} fill={color} />
    <rect x={x - 4.2} y={y + 0.5} width={8.4} height={2.4} rx={1.2} fill={color} />
    <rect x={x - 4.2} y={y + h / 2 - 1.2} width={8.4} height={2.4} rx={1.2} fill={jointColor} stroke={color} strokeWidth={0.8} />
    <rect x={x - 4.2} y={y + h - 2.9} width={8.4} height={2.4} rx={1.2} fill={color} />
  </g>
);

const CircleDot: React.FC<{ cx: number; cy: number; r: number; outer: string; inner: string }> = ({
  cx,
  cy,
  r,
  outer,
  inner,
}) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={outer} />
    <circle cx={cx} cy={cy} r={r * 0.66} fill="#FFFDF5" />
    <circle cx={cx} cy={cy} r={r * 0.44} fill={inner} />
    <circle cx={cx} cy={cy} r={r * 0.16} fill="#FFFDF5" />
  </g>
);

export const MahjongTileGraphic: React.FC<MahjongTileGraphicProps> = ({ symId, isWild, compact }) => {
  if (isWild || symId === 'wild') {
    return (
      <div className="flex flex-col items-center justify-center w-full h-full leading-none">
        <svg viewBox="0 0 48 44" className={compact ? 'w-9 h-8' : 'w-10 h-9 sm:w-11 sm:h-10'}>
          <defs>
            <linearGradient id="wildGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          {/* Gold Ingot Crest */}
          <path d="M6 12 C12 5 36 5 42 12 L38 22 L10 22 Z" fill="url(#wildGold)" stroke="#78350F" strokeWidth="1.2" />
          <text x="24" y="34" textAnchor="middle" fill="#FEF08A" fontSize="14" fontWeight="900" fontFamily="serif">
            百搭
          </text>
        </svg>
        <span className="text-[8px] sm:text-[9px] font-black tracking-widest text-amber-200 uppercase -mt-1">
          WILD
        </span>
      </div>
    );
  }

  switch (symId) {
    case 'tiao2':
      return (
        <svg viewBox="0 0 44 48" className="w-8 h-9 sm:w-9 sm:h-10">
          <BambooStalk x={22} y={5} h={16} color="#0F766E" />
          <BambooStalk x={22} y={26} h={17} color="#047857" />
        </svg>
      );
    case 'tiao3':
      return (
        <svg viewBox="0 0 44 48" className="w-8 h-9 sm:w-9 sm:h-10">
          <BambooStalk x={22} y={4} h={17} color="#059669" />
          <BambooStalk x={13} y={24} h={19} color="#0F766E" />
          <BambooStalk x={31} y={24} h={19} color="#0F766E" />
        </svg>
      );
    case 'tiao5':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-10 sm:h-10">
          <BambooStalk x={11} y={5} h={17} color="#047857" />
          <BambooStalk x={37} y={5} h={17} color="#047857" />
          <BambooStalk x={24} y={15} h={18} color="#DC2626" />
          <BambooStalk x={11} y={26} h={17} color="#047857" />
          <BambooStalk x={37} y={26} h={17} color="#047857" />
        </svg>
      );
    case 'tong3':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-10 sm:h-10">
          <CircleDot cx={12} cy={12} r={6.5} outer="#0284C7" inner="#0F766E" />
          <CircleDot cx={24} cy={24} r={6.8} outer="#DC2626" inner="#F59E0B" />
          <CircleDot cx={36} cy={36} r={6.5} outer="#0284C7" inner="#0F766E" />
        </svg>
      );
    case 'tong5':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-10 sm:h-10">
          <CircleDot cx={12} cy={12} r={5.8} outer="#0F766E" inner="#0284C7" />
          <CircleDot cx={36} cy={12} r={5.8} outer="#0F766E" inner="#0284C7" />
          <CircleDot cx={24} cy={24} r={6.2} outer="#DC2626" inner="#F59E0B" />
          <CircleDot cx={12} cy={36} r={5.8} outer="#0F766E" inner="#0284C7" />
          <CircleDot cx={36} cy={36} r={5.8} outer="#0F766E" inner="#0284C7" />
        </svg>
      );
    case 'wan8':
      return (
        <svg viewBox="0 0 48 52" className="w-9 h-10 sm:w-10 sm:h-11">
          <text x="24" y="21" textAnchor="middle" fill="#1E293B" fontSize="18" fontWeight="900" fontFamily="serif">
            八
          </text>
          <text x="24" y="44" textAnchor="middle" fill="#DC2626" fontSize="20" fontWeight="900" fontFamily="serif">
            萬
          </text>
        </svg>
      );
    case 'bai':
      return (
        <svg viewBox="0 0 48 52" className="w-9 h-10 sm:w-10 sm:h-11">
          <rect x="7" y="6" width="34" height="40" rx="4" fill="none" stroke="#1D4ED8" strokeWidth="3.2" />
          <rect x="12" y="11" width="24" height="30" rx="2" fill="none" stroke="#3B82F6" strokeWidth="1.5" strokeDasharray="4 2" />
          <path d="M12 18 H7 M41 18 H36 M12 34 H7 M41 34 H36 M24 6 V11 M24 41 V46" stroke="#1D4ED8" strokeWidth="2.2" />
        </svg>
      );
    case 'zhong':
      return (
        <svg viewBox="0 0 48 52" className="w-9 h-10 sm:w-10 sm:h-11">
          <rect x="8" y="6" width="32" height="40" rx="4" fill="none" stroke="#FECACA" strokeWidth="1.2" />
          <text x="24" y="37" textAnchor="middle" fill="#DC2626" fontSize="30" fontWeight="900" fontFamily="serif">
            中
          </text>
        </svg>
      );
    case 'fa':
      return (
        <svg viewBox="0 0 48 52" className="w-9 h-10 sm:w-10 sm:h-11">
          <rect x="8" y="6" width="32" height="40" rx="4" fill="none" stroke="#A7F3D0" strokeWidth="1.2" />
          <text x="24" y="36" textAnchor="middle" fill="#047857" fontSize="29" fontWeight="900" fontFamily="serif">
            發
          </text>
        </svg>
      );
    case 'hu':
    default:
      return (
        <div className="flex flex-col items-center justify-center w-full h-full leading-none">
          <svg viewBox="0 0 48 42" className={compact ? 'w-8 h-7' : 'w-9 h-8 sm:w-10 sm:h-9'}>
            <circle cx="24" cy="21" r="18" fill="#B91C1C" stroke="#F59E0B" strokeWidth="2.5" />
            <circle cx="24" cy="21" r="14" fill="none" stroke="#FEF08A" strokeWidth="1" strokeDasharray="2.5 2" />
            <text x="24" y="28" textAnchor="middle" fill="#FEF08A" fontSize="20" fontWeight="900" fontFamily="serif">
              胡
            </text>
          </svg>
          <span className="text-[7px] sm:text-[8px] font-black tracking-wider text-red-700 bg-amber-300 px-1 rounded -mt-0.5">
            SCATTER
          </span>
        </div>
      );
  }
};
