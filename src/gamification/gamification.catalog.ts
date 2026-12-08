export type PetRarity = 'common' | 'rare' | 'epic';
export type PetElement = 'thao_moc' | 'anh_sang' | 'thuy_sinh' | 'kim_tinh';

export type PetSpeciesDef = {
  code: string;
  name: string;
  rarity: PetRarity;
  element: PetElement;
  elementLabel: string;
  tagline: string;
  variants: Array<{
    code: string;
    label: string;
    primary: string;
    secondary: string;
    accent: string;
  }>;
};

export const PET_SPECIES_CATALOG: PetSpeciesDef[] = [
  // ===== 6 LOÀI PHỔ THÔNG (COMMON) =====
  {
    code: 'owl',
    name: 'Cú Dược Sĩ',
    rarity: 'common',
    element: 'anh_sang',
    elementLabel: 'Ánh Sáng',
    tagline: 'Thông thái, biểu tượng giữ giờ giấc chuẩn mực',
    variants: [
      { code: 'emerald', label: 'Xanh Ngọc', primary: '#059669', secondary: '#fef3c7', accent: '#d97706' },
      { code: 'sunset', label: 'Hoàng Hôn', primary: '#ea580c', secondary: '#ffedd5', accent: '#f59e0b' },
      { code: 'snow', label: 'Tuyết Trắng', primary: '#475569', secondary: '#f1f5f9', accent: '#0ea5e9' },
    ],
  },
  {
    code: 'squirrel',
    name: 'Sóc Quế Võ',
    rarity: 'common',
    element: 'thao_moc',
    elementLabel: 'Thảo Mộc',
    tagline: 'Nhanh nhẹn, chăm chỉ gom hạt dẻ mỗi sáng',
    variants: [
      { code: 'chestnut', label: 'Hạt Dẻ', primary: '#b45309', secondary: '#fef3c7', accent: '#10b981' },
      { code: 'maple', label: 'Lá Phong', primary: '#dc2626', secondary: '#fee2e2', accent: '#f59e0b' },
      { code: 'mint', label: 'Bạc Hà', primary: '#0d9488', secondary: '#ccfbf1', accent: '#34d399' },
    ],
  },
  {
    code: 'rabbit',
    name: 'Thỏ Thảo Mộc',
    rarity: 'common',
    element: 'thao_moc',
    elementLabel: 'Thảo Mộc',
    tagline: 'Hiền lành, yêu vườn cây thuốc xanh mát',
    variants: [
      { code: 'cream', label: 'Kem Sữa', primary: '#f5f5f4', secondary: '#fce7f3', accent: '#10b981' },
      { code: 'sakura', label: 'Hoa Đào', primary: '#fbcfe8', secondary: '#fdf2f8', accent: '#ec4899' },
      { code: 'sky', label: 'Mây Trời', primary: '#dbeafe', secondary: '#eff6ff', accent: '#3b82f6' },
    ],
  },
  {
    code: 'fox',
    name: 'Cáo Mật Ong',
    rarity: 'common',
    element: 'anh_sang',
    elementLabel: 'Ánh Sáng',
    tagline: 'Năng động, chuyên săn Rương Sáng Sớm',
    variants: [
      { code: 'honey', label: 'Mật Ong', primary: '#ea580c', secondary: '#fffbeb', accent: '#10b981' },
      { code: 'gold', label: 'Nắng Mai', primary: '#d97706', secondary: '#fef9c3', accent: '#2563eb' },
      { code: 'arctic', label: 'Bắc Cực', primary: '#94a3b8', secondary: '#f8fafc', accent: '#06b6d4' },
    ],
  },
  {
    code: 'turtle',
    name: 'Rùa Bình An',
    rarity: 'common',
    element: 'thuy_sinh',
    elementLabel: 'Thủy Sinh',
    tagline: 'Bền bỉ, giữ nhịp đi làm đều đặn cả tháng',
    variants: [
      { code: 'moss', label: 'Rêu Xanh', primary: '#15803d', secondary: '#dcfce7', accent: '#eab308' },
      { code: 'ocean', label: 'Đại Dương', primary: '#0284c7', secondary: '#e0f2fe', accent: '#14b8a6' },
      { code: 'jade', label: 'Ngọc Bích', primary: '#047857', secondary: '#d1fae5', accent: '#f59e0b' },
    ],
  },
  {
    code: 'cat',
    name: 'Mèo Cam Bạc Hà',
    rarity: 'common',
    element: 'kim_tinh',
    elementLabel: 'Kim Tinh',
    tagline: 'Lanh lợi, thích ngủ trưa đúng giờ và chấm công chuẩn',
    variants: [
      { code: 'ginger', label: 'Cam Sữa', primary: '#f97316', secondary: '#fff7ed', accent: '#10b981' },
      { code: 'calico', label: 'Tam Thể', primary: '#334155', secondary: '#fef3c7', accent: '#f59e0b' },
      { code: 'lilac', label: 'Xám Khoai Môn', primary: '#8b5cf6', secondary: '#f5f3ff', accent: '#10b981' },
    ],
  },

  // ===== 5 LOÀI HIẾM (RARE — TRỨNG BẠC) =====
  {
    code: 'panda',
    name: 'Gấu Trúc Tre Xanh',
    rarity: 'rare',
    element: 'thao_moc',
    elementLabel: 'Thảo Mộc',
    tagline: 'Điềm tĩnh, mang lại năng lượng tích cực cho cả xưởng',
    variants: [
      { code: 'bamboo', label: 'Tre Xanh', primary: '#1e293b', secondary: '#ffffff', accent: '#16a34a' },
      { code: 'redpanda', label: 'Gấu Đỏ', primary: '#c2410c', secondary: '#ffedd5', accent: '#10b981' },
      { code: 'celadon', label: 'Men Ngọc', primary: '#0f766e', secondary: '#f0fdfa', accent: '#f59e0b' },
    ],
  },
  {
    code: 'deer',
    name: 'Hươu Sao Ban Mai',
    rarity: 'rare',
    element: 'anh_sang',
    elementLabel: 'Ánh Sáng',
    tagline: 'Thanh thoát, xuất hiện cùng tia nắng đầu tiên',
    variants: [
      { code: 'dawn', label: 'Ban Mai', primary: '#c27803', secondary: '#fef3c7', accent: '#10b981' },
      { code: 'forest', label: 'Rừng Sâu', primary: '#065f46', secondary: '#d1fae5', accent: '#fbbf24' },
      { code: 'starlight', label: 'Ánh Sao', primary: '#4f46e5', secondary: '#e0e7ff', accent: '#facc15' },
    ],
  },
  {
    code: 'otter',
    name: 'Rái Cá Suối Nguồn',
    rarity: 'rare',
    element: 'thuy_sinh',
    elementLabel: 'Thủy Sinh',
    tagline: 'Hòa đồng, luôn gắn kết anh em trong phòng ban',
    variants: [
      { code: 'river', label: 'Suối Xanh', primary: '#78350f', secondary: '#fef3c7', accent: '#0ea5e9' },
      { code: 'pearl', label: 'Ngọc Trai', primary: '#64748b', secondary: '#f1f5f9', accent: '#06b6d4' },
      { code: 'caramel', label: 'Caramel', primary: '#b45309', secondary: '#ffedd5', accent: '#14b8a6' },
    ],
  },
  {
    code: 'bee',
    name: 'Ong Chúa Phấn Hoa',
    rarity: 'rare',
    element: 'anh_sang',
    elementLabel: 'Ánh Sáng',
    tagline: 'Cần mẫn số 1, biểu tượng năng suất cao',
    variants: [
      { code: 'royal', label: 'Hoàng Gia', primary: '#eab308', secondary: '#1e293b', accent: '#38bdf8' },
      { code: 'nectar', label: 'Mật Hoa', primary: '#f59e0b', secondary: '#78350f', accent: '#34d399' },
      { code: 'rose', label: 'Hồng Phấn', primary: '#f43f5e', secondary: '#334155', accent: '#fde047' },
    ],
  },
  {
    code: 'hedgehog',
    name: 'Nhím Quế Lâm',
    rarity: 'rare',
    element: 'kim_tinh',
    elementLabel: 'Kim Tinh',
    tagline: 'Vững vàng, có lớp gai bảo vệ chuỗi công hoàn hảo',
    variants: [
      { code: 'cinnamon', label: 'Vỏ Quế', primary: '#92400e', secondary: '#fde68a', accent: '#059669' },
      { code: 'silver', label: 'Bạc Ánh', primary: '#475569', secondary: '#e2e8f0', accent: '#3b82f6' },
      { code: 'berry', label: 'Quả Mọng', primary: '#7e22ce', secondary: '#f3e8ff', accent: '#f59e0b' },
    ],
  },

  // ===== 4 LOÀI CỰC HIẾM (EPIC — TRỨNG VÀNG) =====
  {
    code: 'dragon',
    name: 'Rồng Non Dược Vương',
    rarity: 'epic',
    element: 'thao_moc',
    elementLabel: 'Thảo Mộc',
    tagline: 'Linh thú huyền thoại canh giữ kho dược liệu DK Pharma',
    variants: [
      { code: 'imperial', label: 'Ngọc Lục Bảo', primary: '#047857', secondary: '#fef08a', accent: '#f59e0b' },
      { code: 'azure', label: 'Thanh Long', primary: '#1d4ed8', secondary: '#bae6fd', accent: '#facc15' },
      { code: 'crimson', label: 'Hỏa Long', primary: '#b91c1c', secondary: '#fed7aa', accent: '#fbbf24' },
    ],
  },
  {
    code: 'phoenix',
    name: 'Phượng Hoàng Nắng Sớm',
    rarity: 'epic',
    element: 'anh_sang',
    elementLabel: 'Ánh Sáng',
    tagline: 'Rực rỡ, biểu tượng của những chiến thần luôn đến sớm',
    variants: [
      { code: 'solar', label: 'Mặt Trời', primary: '#dc2626', secondary: '#fef08a', accent: '#f97316' },
      { code: 'golden', label: 'Hoàng Kim', primary: '#d97706', secondary: '#fef9c3', accent: '#ef4444' },
      { code: 'aurora', label: 'Cực Quang', primary: '#7c3aed', secondary: '#e0e7ff', accent: '#10b981' },
    ],
  },
  {
    code: 'unicorn',
    name: 'Kỳ Lân Bạch Thảo',
    rarity: 'epic',
    element: 'kim_tinh',
    elementLabel: 'Kim Tinh',
    tagline: 'Thuần khiết, mang lại may mắn và giờ vàng cho tập thể',
    variants: [
      { code: 'pearl', label: 'Bạch Ngọc', primary: '#f8fafc', secondary: '#ddd6fe', accent: '#eab308' },
      { code: 'emerald', label: 'Thảo Dược', primary: '#ecfdf5', secondary: '#a7f3d0', accent: '#059669' },
      { code: 'prism', label: 'Cầu Vồng', primary: '#fdf2f8', secondary: '#fbcfe8', accent: '#6366f1' },
    ],
  },
  {
    code: 'crane',
    name: 'Hạc Tiên Trường Thọ',
    rarity: 'epic',
    element: 'thuy_sinh',
    elementLabel: 'Thủy Sinh',
    tagline: 'Cao quý, biểu trưng cho sức khỏe và sự gắn bó bền lâu',
    variants: [
      { code: 'classic', label: 'Bạch Hạc', primary: '#f8fafc', secondary: '#1e293b', accent: '#ef4444' },
      { code: 'lotus', label: 'Sen Hồng', primary: '#fff1f2', secondary: '#be123c', accent: '#f59e0b' },
      { code: 'celestial', label: 'Thiên Thanh', primary: '#eff6ff', secondary: '#1d4ed8', accent: '#10b981' },
    ],
  },
];

export const SPECIES_MAP = new Map(PET_SPECIES_CATALOG.map((s) => [s.code, s]));

export type MonthlyMilestoneDef = {
  index: number;
  title: string;
  requiredOnTimeDays: number;
  useFullMonthPct?: boolean;
  rewardCoins: number;
  bonusItemCode?: 'revive_potion' | 'emergency_shield' | 'silver_egg' | 'gold_egg';
  bonusItemLabel?: string;
  badgeCode?: string;
  badgeLabel?: string;
};

export const MONTHLY_MILESTONES: MonthlyMilestoneDef[] = [
  {
    index: 1,
    title: 'Mốc 1: Khởi Động Mùa',
    requiredOnTimeDays: 5,
    rewardCoins: 30,
    bonusItemCode: 'revive_potion',
    bonusItemLabel: '+1 Bình Hồi Sức',
  },
  {
    index: 2,
    title: 'Mốc 2: Nhịp Điệu Đều Đặn',
    requiredOnTimeDays: 10,
    rewardCoins: 50,
    badgeCode: 'steady_10',
    badgeLabel: 'Huy hiệu Nhịp Điệu',
  },
  {
    index: 3,
    title: 'Mốc 3: Bền Bỉ Giữa Tháng',
    requiredOnTimeDays: 15,
    rewardCoins: 80,
    bonusItemCode: 'emergency_shield',
    bonusItemLabel: '+1 Khiên Khẩn Cấp',
  },
  {
    index: 4,
    title: 'Mốc 4: Chuyên Cần Xuất Sắc',
    requiredOnTimeDays: 20,
    rewardCoins: 120,
    bonusItemCode: 'silver_egg',
    bonusItemLabel: '+1 Trứng Bạc (Thú Hiếm)',
  },
  {
    index: 5,
    title: 'Mốc 5: Chiến Thần Tháng',
    requiredOnTimeDays: 22,
    useFullMonthPct: true,
    rewardCoins: 200,
    bonusItemCode: 'gold_egg',
    bonusItemLabel: '+1 Trứng Vàng (Thú Cực Hiếm)',
    badgeCode: 'month_champion',
    badgeLabel: 'Chiến Thần Tháng',
  },
];

export const EGG_PRICES = {
  common: 180,
  silver: 350,
  gold: 700,
} as const;

export const TREE_STAGES = [
  { level: 1, name: 'Hạt Giống Dược Thảo', minRate: 0 },
  { level: 2, name: 'Mầm Xanh Khởi Sắc', minRate: 50 },
  { level: 3, name: 'Cây Dược Thảo Xanh Tốt', minRate: 70 },
  { level: 4, name: 'Cây Cổ Thụ Nở Hoa', minRate: 85 },
  { level: 5, name: 'Cây Cổ Thụ Vàng Huyền Thoại', minRate: 93 },
];

export function computePetLevelAndStage(totalExp: number, isHatched: boolean) {
  if (!isHatched) {
    return { level: 0, stage: 0, currentLevelExp: totalExp, nextLevelExp: 60 };
  }
  let level = 1;
  let remaining = Math.max(0, totalExp);
  while (true) {
    const need = 100 + (level - 1) * 40;
    if (remaining < need || level >= 50) {
      const stage = level >= 16 ? 3 : level >= 6 ? 2 : 1;
      return { level, stage, currentLevelExp: remaining, nextLevelExp: need };
    }
    remaining -= need;
    level += 1;
  }
}

export function getDepartmentLeagueTier(onTimeRatePct: number): {
  code: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
  label: string;
} {
  if (onTimeRatePct >= 95) return { code: 'diamond', label: 'Kim Cương' };
  if (onTimeRatePct >= 88) return { code: 'platinum', label: 'Bạch Kim' };
  if (onTimeRatePct >= 78) return { code: 'gold', label: 'Vàng' };
  if (onTimeRatePct >= 65) return { code: 'silver', label: 'Bạc' };
  return { code: 'bronze', label: 'Đồng' };
}
