import React from 'react';

const DEFAULT_VARIANT = {
  primary: '#059669',
  secondary: '#fef3c7',
  accent: '#d97706',
};

function renderEyesAndMouth(status, eyeY = 66, mouthY = 78, eyeColor = '#1e293b') {
  if (status === 'hibernate') {
    return (
      <g>
        <path d={`M 45 ${eyeY} Q 50 ${eyeY + 5} 55 ${eyeY}`} fill="none" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" />
        <path d={`M 65 ${eyeY} Q 70 ${eyeY + 5} 75 ${eyeY}`} fill="none" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" />
        <ellipse cx="60" cy={mouthY} rx="3.2" ry="2.2" fill="#f43f5e" opacity="0.6" />
        <text x="82" y="42" fontSize="11" fontWeight="800" fill="#64748b" className="pet-zzz">z</text>
        <text x="90" y="33" fontSize="14" fontWeight="800" fill="#475569" className="pet-zzz">Z</text>
      </g>
    );
  }

  if (status === 'hungry') {
    return (
      <g>
        <circle cx="50" cy={eyeY} r="4.5" fill={eyeColor} />
        <circle cx="70" cy={eyeY} r="4.5" fill={eyeColor} />
        <circle cx="48.5" cy={eyeY - 1.5} r="1.4" fill="#ffffff" />
        <circle cx="68.5" cy={eyeY - 1.5} r="1.4" fill="#ffffff" />
        <path d={`M 55 ${mouthY + 3} Q 60 ${mouthY - 2} 65 ${mouthY + 3}`} fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 86 52 Q 90 58 86 62 Q 82 58 86 52 Z" fill="#38bdf8" />
      </g>
    );
  }

  return (
    <g>
      <circle cx="50" cy={eyeY} r="4.8" fill={eyeColor} />
      <circle cx="70" cy={eyeY} r="4.8" fill={eyeColor} />
      <circle cx="48.5" cy={eyeY - 1.6} r="1.7" fill="#ffffff" />
      <circle cx="68.5" cy={eyeY - 1.6} r="1.7" fill="#ffffff" />
      <ellipse cx="42" cy={eyeY + 6} rx="4.2" ry="2.4" fill="#fda4af" opacity="0.7" />
      <ellipse cx="78" cy={eyeY + 6} rx="4.2" ry="2.4" fill="#fda4af" opacity="0.7" />
      <path d={`M 55 ${mouthY} Q 60 ${mouthY + 5} 65 ${mouthY}`} fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

function renderSpeciesBody(species, v, status) {
  const { primary, secondary, accent } = v;

  switch (species) {
    case 'owl':
      return (
        <g>
          {/* Tai cú */}
          <polygon points="34,46 42,30 50,42" fill={primary} />
          <polygon points="86,46 78,30 70,42" fill={primary} />
          {/* Cánh */}
          <ellipse cx="32" cy="76" rx="11" ry="18" fill={primary} transform="rotate(14 32 76)" />
          <ellipse cx="88" cy="76" rx="11" ry="18" fill={primary} transform="rotate(-14 88 76)" />
          {/* Thân */}
          <ellipse cx="60" cy="72" rx="28" ry="30" fill={primary} />
          <ellipse cx="60" cy="80" rx="19" ry="18" fill={secondary} />
          {/* Kính mắt cú */}
          <circle cx="50" cy="64" r="10.5" fill={secondary} stroke={accent} strokeWidth="2" />
          <circle cx="70" cy="64" r="10.5" fill={secondary} stroke={accent} strokeWidth="2" />
          {renderEyesAndMouth(status, 64, 77)}
          {/* Mỏ */}
          <polygon points="56,70 64,70 60,76" fill={accent} />
          {/* Chân */}
          <ellipse cx="50" cy="101" rx="6" ry="3.5" fill={accent} />
          <ellipse cx="70" cy="101" rx="6" ry="3.5" fill={accent} />
        </g>
      );

    case 'squirrel':
      return (
        <g>
          {/* Đuôi xù to */}
          <path d="M 78 92 C 110 88, 114 42, 86 40 C 74 40, 74 56, 84 62 C 92 67, 86 80, 74 84 Z" fill={primary} />
          <path d="M 84 82 C 102 78, 104 52, 88 48" fill="none" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          {/* Tai tròn */}
          <circle cx="42" cy="44" r="9" fill={primary} />
          <circle cx="76" cy="44" r="9" fill={primary} />
          <circle cx="42" cy="44" r="4.5" fill={secondary} />
          <circle cx="76" cy="44" r="4.5" fill={secondary} />
          {/* Thân & đầu */}
          <ellipse cx="58" cy="84" rx="22" ry="18" fill={primary} />
          <ellipse cx="58" cy="87" rx="13" ry="12" fill={secondary} />
          <circle cx="58" cy="62" r="22" fill={primary} />
          <ellipse cx="58" cy="68" rx="16" ry="12" fill={secondary} />
          {/* Hạt dẻ cầm tay */}
          <circle cx="58" cy="91" r="6" fill={accent} />
          <path d="M 52 88 Q 58 83 64 88" fill="#78350f" />
          {renderEyesAndMouth(status, 60, 70)}
        </g>
      );

    case 'rabbit':
      return (
        <g>
          {/* Tai dài */}
          <ellipse cx="47" cy="30" rx="7.5" ry="20" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" transform="rotate(-10 47 30)" />
          <ellipse cx="73" cy="30" rx="7.5" ry="20" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" transform="rotate(10 73 30)" />
          <ellipse cx="47" cy="31" rx="3.8" ry="13" fill={secondary} transform="rotate(-10 47 31)" />
          <ellipse cx="73" cy="31" rx="3.8" ry="13" fill={secondary} transform="rotate(10 73 31)" />
          {/* Thân & đầu */}
          <ellipse cx="60" cy="86" rx="22" ry="17" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="60" cy="64" r="22" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Nơ lá xanh */}
          <path d="M 50 83 Q 42 78 46 88 Q 52 88 58 84" fill={accent} />
          <path d="M 70 83 Q 78 78 74 88 Q 68 88 62 84" fill={accent} />
          <circle cx="60" cy="84" r="3" fill="#047857" />
          {renderEyesAndMouth(status, 62, 72)}
          <polygon points="57,67 63,67 60,70" fill="#fb7185" />
        </g>
      );

    case 'fox':
      return (
        <g>
          {/* Đuôi cáo */}
          <path d="M 76 94 Q 108 92 104 68 Q 92 64 78 82 Z" fill={primary} />
          <path d="M 96 72 Q 106 68 104 79 Q 96 80 96 72 Z" fill={secondary} />
          {/* Tai nhọn */}
          <polygon points="36,54 38,28 54,44" fill={primary} />
          <polygon points="84,54 82,28 66,44" fill={primary} />
          <polygon points="40,48 41,34 50,44" fill={secondary} />
          <polygon points="80,48 79,34 70,44" fill={secondary} />
          {/* Thân & mặt */}
          <ellipse cx="59" cy="87" rx="20" ry="16" fill={primary} />
          <ellipse cx="59" cy="89" rx="11" ry="12" fill={secondary} />
          <ellipse cx="59" cy="62" rx="24" ry="20" fill={primary} />
          <path d="M 37 64 Q 48 56 59 74 Q 70 56 81 64 Q 78 80 59 82 Q 40 80 37 64 Z" fill={secondary} />
          {/* Khăn cổ */}
          <rect x="44" y="79" width="30" height="6" rx="3" fill={accent} />
          {renderEyesAndMouth(status, 60, 72)}
          <circle cx="59" cy="68" r="2.6" fill="#1e293b" />
        </g>
      );

    case 'turtle':
      return (
        <g>
          {/* Mai rùa */}
          <path d="M 32 82 C 32 52, 88 52, 88 82 Z" fill={primary} />
          <path d="M 30 82 Q 60 88 90 82 L 88 88 Q 60 94 32 88 Z" fill={accent} />
          <polygon points="60,58 70,66 66,78 54,78 50,66" fill="none" stroke={secondary} strokeWidth="2.2" />
          {/* Đầu & chân */}
          <circle cx="60" cy="52" r="16" fill={secondary} stroke={primary} strokeWidth="2" />
          <ellipse cx="42" cy="92" rx="8" ry="5" fill={primary} />
          <ellipse cx="78" cy="92" rx="8" ry="5" fill={primary} />
          {renderEyesAndMouth(status, 50, 59)}
        </g>
      );

    case 'cat':
      return (
        <g>
          {/* Đuôi cong */}
          <path d="M 80 92 Q 104 88 98 66" fill="none" stroke={primary} strokeWidth="7" strokeLinecap="round" />
          {/* Tai mèo */}
          <polygon points="37,55 40,32 54,45" fill={primary} />
          <polygon points="83,55 80,32 66,45" fill={primary} />
          <polygon points="41,50 43,38 51,46" fill="#fda4af" />
          <polygon points="79,50 77,38 69,46" fill="#fda4af" />
          {/* Thân & đầu */}
          <ellipse cx="60" cy="86" rx="21" ry="17" fill={primary} />
          <ellipse cx="60" cy="89" rx="12" ry="11" fill={secondary} />
          <ellipse cx="60" cy="63" rx="23" ry="20" fill={primary} />
          {/* Râu mèo */}
          <line x1="28" y1="64" x2="40" y2="66" stroke="#475569" strokeWidth="1.6" />
          <line x1="28" y1="70" x2="40" y2="69" stroke="#475569" strokeWidth="1.6" />
          <line x1="92" y1="64" x2="80" y2="66" stroke="#475569" strokeWidth="1.6" />
          <line x1="92" y1="70" x2="80" y2="69" stroke="#475569" strokeWidth="1.6" />
          {/* Chuông cổ */}
          <rect x="44" y="79" width="32" height="5" rx="2.5" fill={accent} />
          <circle cx="60" cy="84" r="3.5" fill="#facc15" />
          {renderEyesAndMouth(status, 62, 72)}
        </g>
      );

    case 'panda':
      return (
        <g>
          {/* Tai gấu */}
          <circle cx="40" cy="42" r="9.5" fill={primary} />
          <circle cx="80" cy="42" r="9.5" fill={primary} />
          {/* Thân */}
          <ellipse cx="60" cy="86" rx="23" ry="18" fill={secondary} stroke="#cbd5e1" strokeWidth="1.5" />
          <path d="M 38 80 Q 60 88 82 80 L 82 90 Q 60 96 38 90 Z" fill={primary} />
          {/* Đầu */}
          <circle cx="60" cy="62" r="23" fill={secondary} stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Quầng mắt gấu trúc */}
          <ellipse cx="49" cy="62" rx="7.5" ry="6" fill={primary} transform="rotate(-18 49 62)" />
          <ellipse cx="71" cy="62" rx="7.5" ry="6" fill={primary} transform="rotate(18 71 62)" />
          {/* Nhánh tre */}
          <line x1="82" y1="95" x2="96" y2="62" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="95" cy="68" rx="6" ry="3" fill={accent} transform="rotate(-25 95 68)" />
          {renderEyesAndMouth(status, 62, 73, '#ffffff')}
          <ellipse cx="60" cy="68" rx="3.2" ry="2.2" fill={primary} />
        </g>
      );

    case 'deer':
      return (
        <g>
          {/* Gạc hươu */}
          <path d="M 46 42 L 38 22 M 42 32 L 32 30 M 44 28 L 48 20" stroke="#92400e" strokeWidth="3" strokeLinecap="round" />
          <path d="M 74 42 L 82 22 M 78 32 L 88 30 M 76 28 L 72 20" stroke="#92400e" strokeWidth="3" strokeLinecap="round" />
          {/* Tai */}
          <ellipse cx="38" cy="50" rx="8" ry="4.5" fill={primary} transform="rotate(-20 38 50)" />
          <ellipse cx="82" cy="50" rx="8" ry="4.5" fill={primary} transform="rotate(20 82 50)" />
          {/* Thân & đầu */}
          <ellipse cx="60" cy="87" rx="20" ry="16" fill={primary} />
          <circle cx="51" cy="84" r="2.2" fill={secondary} />
          <circle cx="68" cy="86" r="2.2" fill={secondary} />
          <circle cx="60" cy="91" r="2" fill={secondary} />
          <ellipse cx="60" cy="62" rx="21" ry="20" fill={primary} />
          <ellipse cx="60" cy="70" rx="12" ry="9" fill={secondary} />
          <circle cx="60" cy="67" r="2.8" fill="#78350f" />
          {renderEyesAndMouth(status, 59, 73)}
        </g>
      );

    case 'otter':
      return (
        <g>
          {/* Đuôi */}
          <ellipse cx="86" cy="92" rx="14" ry="6" fill={primary} transform="rotate(-15 86 92)" />
          {/* Tai nhỏ */}
          <circle cx="40" cy="48" r="6.5" fill={primary} />
          <circle cx="80" cy="48" r="6.5" fill={primary} />
          {/* Thân */}
          <ellipse cx="60" cy="85" rx="22" ry="18" fill={primary} />
          <ellipse cx="60" cy="87" rx="13" ry="13" fill={secondary} />
          {/* Sò xanh ôm ngực */}
          <polygon points="60,82 67,90 53,90" fill={accent} />
          {/* Đầu */}
          <ellipse cx="60" cy="61" rx="23" ry="19" fill={primary} />
          <ellipse cx="60" cy="67" rx="16" ry="11" fill={secondary} />
          <ellipse cx="60" cy="64" rx="4" ry="2.6" fill="#1e293b" />
          {renderEyesAndMouth(status, 58, 70)}
        </g>
      );

    case 'bee':
      return (
        <g>
          {/* Cánh ong trong suốt */}
          <ellipse cx="36" cy="54" rx="15" ry="10" fill={accent} opacity="0.45" transform="rotate(-25 36 54)" />
          <ellipse cx="84" cy="54" rx="15" ry="10" fill={accent} opacity="0.45" transform="rotate(25 84 54)" />
          {/* Râu */}
          <path d="M 52 42 Q 46 30 40 32" fill="none" stroke={secondary} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 68 42 Q 74 30 80 32" fill="none" stroke={secondary} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="40" cy="32" r="3" fill={primary} />
          <circle cx="80" cy="32" r="3" fill={primary} />
          {/* Thân ong sọc */}
          <ellipse cx="60" cy="72" rx="25" ry="28" fill={primary} />
          <rect x="37" y="75" width="46" height="7" rx="3.5" fill={secondary} />
          <rect x="42" y="87" width="36" height="6.5" rx="3" fill={secondary} />
          {renderEyesAndMouth(status, 60, 70)}
        </g>
      );

    case 'hedgehog':
      return (
        <g>
          {/* Bộ gai tròn */}
          <polygon
            points="60,26 68,36 80,30 82,42 94,44 90,56 98,66 88,74 92,86 78,88 60,96 42,88 28,86 32,74 22,66 30,56 26,44 38,42 40,30 52,36"
            fill={primary}
          />
          {/* Mặt nhím */}
          <ellipse cx="60" cy="68" rx="22" ry="20" fill={secondary} />
          {/* Lá cài đầu */}
          <ellipse cx="60" cy="43" rx="6" ry="3.2" fill={accent} transform="rotate(-20 60 43)" />
          <circle cx="60" cy="70" r="3" fill="#1e293b" />
          {renderEyesAndMouth(status, 63, 76)}
        </g>
      );

    case 'dragon':
      return (
        <g>
          {/* Cánh rồng */}
          <path d="M 38 74 L 16 52 L 24 72 L 18 82 L 40 84 Z" fill={accent} />
          <path d="M 82 74 L 104 52 L 96 72 L 102 82 L 80 84 Z" fill={accent} />
          {/* Sừng rồng */}
          <path d="M 46 42 L 38 24 L 52 38 Z" fill={secondary} />
          <path d="M 74 42 L 82 24 L 68 38 Z" fill={secondary} />
          {/* Đuôi */}
          <path d="M 78 94 Q 106 96 102 78" fill="none" stroke={primary} strokeWidth="7" strokeLinecap="round" />
          {/* Thân & đầu */}
          <ellipse cx="60" cy="84" rx="22" ry="18" fill={primary} />
          <ellipse cx="60" cy="86" rx="12" ry="14" fill={secondary} />
          <ellipse cx="60" cy="58" rx="23" ry="20" fill={primary} />
          {/* Viên ngọc trước ngực */}
          <circle cx="60" cy="84" r="5" fill={accent} />
          {renderEyesAndMouth(status, 56, 68, '#fef08a')}
        </g>
      );

    case 'phoenix':
      return (
        <g>
          {/* Đuôi lửa phượng hoàng */}
          <path d="M 44 96 Q 32 112 46 108 Q 60 116 74 108 Q 88 112 76 96 Z" fill={accent} />
          {/* Cánh rực rỡ */}
          <path d="M 38 72 Q 12 48 22 76 Q 16 86 38 86 Z" fill={primary} />
          <path d="M 82 72 Q 108 48 98 76 Q 104 86 82 86 Z" fill={primary} />
          {/* Mào 3 lông */}
          <path d="M 60 40 L 54 22 M 60 40 L 60 18 M 60 40 L 66 22" stroke={secondary} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="18" r="3" fill={accent} />
          {/* Thân */}
          <ellipse cx="60" cy="72" rx="23" ry="26" fill={primary} />
          <ellipse cx="60" cy="79" rx="14" ry="15" fill={secondary} />
          {renderEyesAndMouth(status, 60, 72)}
          <polygon points="56,66 64,66 60,72" fill="#facc15" />
        </g>
      );

    case 'unicorn':
      return (
        <g>
          {/* Bờm cầu vồng / pastel */}
          <path d="M 40 48 Q 28 60 36 78 Q 44 74 44 58 Z" fill={secondary} />
          <path d="M 80 48 Q 92 60 84 78 Q 76 74 76 58 Z" fill={secondary} />
          {/* Sừng xoắn vàng */}
          <polygon points="55,44 60,18 65,44" fill={accent} />
          {/* Tai */}
          <polygon points="40,50 43,34 52,44" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          <polygon points="80,50 77,34 68,44" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Thân & đầu */}
          <ellipse cx="60" cy="86" rx="21" ry="16" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          <ellipse cx="60" cy="62" rx="22" ry="20" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          {renderEyesAndMouth(status, 60, 72)}
        </g>
      );

    case 'crane':
      return (
        <g>
          {/* Cánh hạc đen trắng */}
          <path d="M 36 74 Q 14 58 22 82 Q 30 92 42 86 Z" fill={secondary} />
          <path d="M 84 74 Q 106 58 98 82 Q 90 92 78 86 Z" fill={secondary} />
          {/* Thân & cổ */}
          <ellipse cx="60" cy="82" rx="22" ry="18" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="60" cy="54" r="18" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Chỏm đỏ đặc trưng Hạc Tiên */}
          <ellipse cx="60" cy="39" rx="7" ry="4" fill={accent} />
          {renderEyesAndMouth(status, 53, 64)}
          <polygon points="56,58 64,58 60,66" fill="#f59e0b" />
        </g>
      );

    default:
      return (
        <g>
          <circle cx="60" cy="68" r="26" fill={primary} />
          {renderEyesAndMouth(status, 64, 76)}
        </g>
      );
  }
}

export function PetArtwork({
  species = 'owl',
  variant = DEFAULT_VARIANT,
  rarity = 'common',
  stage = 1,
  status = 'happy',
  isHatched = true,
  size = 132,
  animate = true,
}) {
  const v = variant || DEFAULT_VARIANT;
  const animClass = !animate
    ? ''
    : !isHatched || stage === 0
      ? 'pet-wobble'
      : status === 'hibernate'
        ? ''
        : 'pet-float';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={animClass}
      style={{ display: 'block', overflow: 'visible' }}
      aria-label={species}
    >
      {/* Hào quang theo độ hiếm */}
      {rarity === 'epic' && (
        <g>
          <circle cx="60" cy="64" r="52" fill="url(#epicAura)" opacity="0.55" />
          <circle cx="22" cy="28" r="2.6" fill="#facc15" />
          <circle cx="98" cy="30" r="2.2" fill="#f59e0b" />
          <circle cx="102" cy="88" r="2" fill="#fde047" />
        </g>
      )}
      {rarity === 'rare' && (
        <circle cx="60" cy="64" r="48" fill="url(#rareAura)" opacity="0.45" />
      )}

      <defs>
        <radialGradient id="epicAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="rareAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#bfdbfe" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Bóng đổ dưới chân */}
      <ellipse cx="60" cy="107" rx="28" ry="6" fill="#0f172a" opacity="0.12" />

      {!isHatched || stage === 0 ? (
        /* Giai đoạn 0: Quả Trứng Dược Thảo */
        <g>
          <path
            d="M 60 24 C 82 24, 92 56, 90 78 C 88 96, 76 104, 60 104 C 44 104, 32 96, 30 78 C 28 56, 38 24, 60 24 Z"
            fill="#f0fdf4"
            stroke="#059669"
            strokeWidth="3"
          />
          <circle cx="46" cy="54" r="6" fill="#a7f3d0" />
          <circle cx="74" cy="70" r="7.5" fill="#6ee7b7" />
          <circle cx="48" cy="84" r="4.5" fill="#34d399" />
          {/* Biểu tượng 3 lá DK Pharma trên quả trứng */}
          <path d="M 60 66 Q 50 56 54 48 Q 62 52 60 66 Z" fill="#059669" />
          <path d="M 60 66 Q 70 56 66 48 Q 58 52 60 66 Z" fill="#10b981" />
          <path d="M 60 66 Q 60 50 60 42 Q 66 48 60 66 Z" fill="#047857" />
        </g>
      ) : (
        <g>
          {renderSpeciesBody(species, v, status)}

          {/* Huy hiệu tiến hóa Trưởng Thành (stage >= 2) */}
          {stage >= 2 && (
            <g transform="translate(86, 22)">
              <circle cx="0" cy="0" r="9" fill="#ecfdf5" stroke="#059669" strokeWidth="2" />
              <path d="M -3 3 Q 0 -4 4 -2 Q 2 4 -3 3 Z" fill="#059669" />
            </g>
          )}

          {/* Vương miện Huyền Thoại (stage >= 3) */}
          {stage >= 3 && (
            <g transform="translate(60, 22)">
              <polygon
                points="-14,6 -11,-6 -4,1 0,-9 4,1 11,-6 14,6"
                fill="#facc15"
                stroke="#b45309"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="-9" r="2.2" fill="#10b981" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

export function DepartmentTreeArtwork({ treeLevel = 1, size = 110 }) {
  const lv = Math.max(1, Math.min(5, Number(treeLevel || 1)));
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" style={{ display: 'block' }}>
      {/* Đồi cỏ */}
      <ellipse cx="60" cy="104" rx="46" ry="10" fill="#bbf7d0" />
      {lv === 1 && (
        <g>
          <ellipse cx="60" cy="96" rx="11" ry="8" fill="#92400e" />
          <path d="M 60 90 Q 54 78 46 80 Q 54 88 60 90 Z" fill="#10b981" />
          <path d="M 60 90 Q 66 76 74 79 Q 66 88 60 90 Z" fill="#059669" />
        </g>
      )}
      {lv === 2 && (
        <g>
          <rect x="56" y="70" width="8" height="32" rx="4" fill="#92400e" />
          <circle cx="60" cy="64" r="18" fill="#34d399" />
          <circle cx="48" cy="70" r="12" fill="#10b981" />
          <circle cx="72" cy="70" r="12" fill="#059669" />
        </g>
      )}
      {lv >= 3 && (
        <g>
          {/* Thân cổ thụ */}
          <path d="M 52 102 Q 54 78 52 62 L 68 62 Q 66 78 68 102 Z" fill="#78350f" />
          <path d="M 56 76 L 40 62" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          <path d="M 64 74 L 80 60" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          {/* Tán lá nhiều tầng */}
          <circle cx="60" cy="46" r="24" fill={lv === 5 ? '#10b981' : '#059669'} />
          <circle cx="38" cy="58" r="18" fill={lv === 5 ? '#34d399' : '#10b981'} />
          <circle cx="82" cy="58" r="18" fill={lv === 5 ? '#34d399' : '#10b981'} />
          <circle cx="60" cy="30" r="16" fill={lv === 5 ? '#facc15' : '#34d399'} opacity={lv === 5 ? 0.9 : 1} />
          {/* Hoa / quả vàng (Cấp 4 & 5) */}
          {lv >= 4 && (
            <g>
              <circle cx="44" cy="48" r="4" fill="#fde047" />
              <circle cx="74" cy="44" r="4" fill="#fde047" />
              <circle cx="60" cy="54" r="4.5" fill="#fb7185" />
              <circle cx="34" cy="62" r="3.5" fill="#facc15" />
              <circle cx="86" cy="60" r="3.5" fill="#facc15" />
            </g>
          )}
          {lv === 5 && (
            <g>
              <circle cx="24" cy="34" r="2.8" fill="#facc15" />
              <circle cx="96" cy="34" r="2.8" fill="#facc15" />
              <circle cx="60" cy="10" r="3.5" fill="#f59e0b" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
