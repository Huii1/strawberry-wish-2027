export type UserRole = 'girl' | 'boy';

export type ScheduleMode = 'boarding' | 'weekend_sprint';
export type SchedulePreviewOverride = 'auto' | 'boarding_night' | 'weekend_sprint';

export type SubjectName =
  | '语文'
  | '数学'
  | '英语'
  | '物理'
  | '化学'
  | '生物'
  | '政治'
  | '历史'
  | '地理'
  | '综合';

export type CheckinTag = '错题本' | '草稿纸' | '课堂笔记' | '刷完的卷子' | '晚安打卡';
export type MoodType = '元气满满' | '认真刷题' | '有点累累' | '委屈求抱抱' | '超有成就感';
export type StampType = '小红花' | '满昏宝贝' | '摸头抱抱' | '超级努力';

export type RewardCategory = 'free_love' | 'snack_treat' | 'monthly_boss';
export type LimitPeriod = 'none' | 'weekly' | 'monthly';

export type BunnyMood = 'happy' | 'studying' | 'cheering' | 'sleepy' | 'loved' | 'shield';

export interface ProfileSettings {
  siteTitle: string;
  girlName: string;
  boyName: string;
  targetCollege: string;
  girlPasscode: string;
  boyPasscode: string;
  examDateIso: string; // '2027-06-07T09:00:00+08:00'
  monthlyBudgetLimit: number; // 100 - 200 RMB
  eyeCareMode: boolean; // 关闭飘落樱花护眼
  scheduleOverride: SchedulePreviewOverride;
}

export interface LiveFocusState {
  isFocusing: boolean;
  sessionId?: string | null; // 单次番茄会话唯一ID，防刷新/双端重复结算
  subject: SubjectName;
  durationMinutes: number; // 8 | 25 | 45 | 90
  startedAt: number | null; // epoch ms
  endsAt: number | null; // epoch ms
  leaveCount: number; // 切屏提醒次数
  boyAccompanying: boolean; // 专属陪伴官是否点亮“正在陪你学”
  boyLastActiveAt: number | null;
}

export interface FocusLog {
  id: string;
  sessionId?: string;
  subject: SubjectName;
  durationMinutes: number;
  coinsEarned: number;
  expEarned: number;
  completedAt: string; // ISO
  dateKey: string; // YYYY-MM-DD
  leaveCount: number;
}

export interface BoyReview {
  stamp: StampType;
  comment: string;
  bonusCoins: number;
  reviewedAt: string;
}

export interface CheckinRecord {
  id: string;
  kind: 'photo' | 'night_quick';
  dateKey: string; // YYYY-MM-DD
  createdAt: string;
  subject: SubjectName;
  tag: CheckinTag;
  mood: MoodType;
  effortStars: 1 | 2 | 3; // 努力度小草莓
  note: string;
  photoDataUrl?: string; // 已合成拍立得水印的图或 Storage URL
  mastered?: boolean; // 错题/笔记快刷复习标记
  coinsEarned: number;
  review?: BoyReview;
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  emoji: string;
  category: RewardCategory;
  costCoins: number;
  estimatedRmb: number; // 0 表示纯情绪价值不花钱
  limitPeriod: LimitPeriod;
  limitCount: number; // limitPeriod === 'none' 时忽略
  enabled: boolean;
}

export interface RedemptionRecord {
  id: string;
  rewardId: string;
  rewardTitle: string;
  rewardEmoji: string;
  category: RewardCategory;
  costCoins: number;
  estimatedRmb: number;
  source: 'shop' | 'gacha';
  redeemedAt: string;
  monthKey: string; // YYYY-MM
  weekKey: string; // YYYY-Wxx
  status: 'pending' | 'fulfilled';
  boyNote?: string;
}

export interface LoveLetterChest {
  id: string;
  stageIndex: number; // 0..4 对应 5 大关卡
  requiredExp: number;
  title: string;
  content: string;
  opened: boolean;
  openedAt?: string;
}

export interface LoveNoteItem {
  id: string;
  sender: UserRole;
  text: string;
  createdAt: string;
  read: boolean;
  kind: 'danmaku' | 'mailbox';
}

export interface DanmakuBubble {
  id: string;
  text: string;
  emoji: string;
  sender: UserRole;
  createdAt: number;
}

export interface GachaPrize {
  id: string;
  title: string;
  emoji: string;
  rarity: 'sweet' | 'rare' | 'legend';
  weight: number; // 权重
  estimatedRmb: number;
  effect: 'voucher' | 'bonus_coins' | 'leave_pass';
  bonusCoins?: number;
  description: string;
}

export interface AppState {
  schemaVersion?: number;
  settings: ProfileSettings;
  coins: number;
  exp: number;
  streakDays: number;
  lastActiveDateKey: string | null;
  weeklyLeavePasses: number; // 每周1张周末软萌请假免责券
  gachaPullsThisWeek: number;
  gachaWeekKey: string;
  lastCompletedSessionId?: string | null;
  liveFocus: LiveFocusState;
  focusLogs: FocusLog[];
  checkins: CheckinRecord[];
  rewards: RewardItem[];
  redemptions: RedemptionRecord[];
  chests: LoveLetterChest[];
  mailboxNotes: LoveNoteItem[];
  updatedAt: number;
}
