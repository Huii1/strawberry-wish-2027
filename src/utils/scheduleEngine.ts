import type {
  AppState,
  RedemptionRecord,
  RewardItem,
  ScheduleMode,
  SchedulePreviewOverride,
} from '../types';

export const GAOKAO_2027_ISO = '2027-06-07T09:00:00+08:00';
export const GAOKAO_START_ISO = '2026-09-01T08:00:00+08:00';

export interface CountdownInfo {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalRemainingMs: number;
  progressPercent: number;
  isFinished: boolean;
}

export interface ScheduleContext {
  mode: ScheduleMode;
  phaseTitle: string;
  phaseSubtitle: string;
  badgeText: string;
  isNightCheckinWindow: boolean;
  isWeekendReturnSoon: boolean;
  suggestedAction: string;
  shieldActive: boolean;
  dayOfWeek: number; // 0=周日, 1=周一 ... 6=周六
}

export interface AdventureStage {
  index: number;
  name: string;
  subtitle: string;
  emoji: string;
  minExp: number;
  nextExp: number;
  themeColor: string;
  badgeBg: string;
}

export const ADVENTURE_STAGES: AdventureStage[] = [
  {
    index: 0,
    name: '草莓启程站',
    subtitle: '基础稳固 · 每日微习惯启航',
    emoji: '🍓',
    minExp: 0,
    nextExp: 300,
    themeColor: '#FF6B9D',
    badgeBg: '#FFE5EF',
  },
  {
    index: 1,
    name: '樱花进阶谷',
    subtitle: '专题突破 · 啃下硬骨头错题',
    emoji: '🌸',
    minExp: 300,
    nextExp: 800,
    themeColor: '#FF85B3',
    badgeBg: '#FFEBF3',
  },
  {
    index: 2,
    name: '棉花糖模考岛',
    subtitle: '套卷演练 · 练就考场大心脏',
    emoji: '☁️',
    minExp: 800,
    nextExp: 1500,
    themeColor: '#A78BFA',
    badgeBg: '#F2ECFF',
  },
  {
    index: 3,
    name: '魔法百日城堡',
    subtitle: '黄金百日 · 爆发冲刺提分期',
    emoji: '🎀',
    minExp: 1500,
    nextExp: 2500,
    themeColor: '#F59E0B',
    badgeBg: '#FFF5DB',
  },
  {
    index: 4,
    name: '2027圆梦星辰殿',
    subtitle: '考前保温 · 顶峰相见闪闪发光',
    emoji: '👑',
    minExp: 2500,
    nextExp: 3800,
    themeColor: '#EC4899',
    badgeBg: '#FFE2F0',
  },
];

export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatWeekKey(date: Date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getGaokaoCountdown(
  now: Date = new Date(),
  targetIso: string = GAOKAO_2027_ISO
): CountdownInfo {
  const targetMs = new Date(targetIso).getTime();
  const startMs = new Date(GAOKAO_START_ISO).getTime();
  const nowMs = now.getTime();
  const diff = Math.max(0, targetMs - nowMs);

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  const totalSpan = Math.max(1, targetMs - startMs);
  const elapsed = Math.min(totalSpan, Math.max(0, nowMs - startMs));
  const progressPercent = Number(((elapsed / totalSpan) * 100).toFixed(1));

  return {
    days,
    hours,
    minutes,
    seconds,
    totalRemainingMs: diff,
    progressPercent,
    isFinished: diff === 0,
  };
}

/**
 * 贴合王木木真实高三作息：
 * - 周一至周四：住校，22:00 下晚自习（21:50-23:45 为 30 秒晚安轻打卡黄金窗口）
 * - 周五：15:00 放学，16:00 到家 -> 开启「周末黄金冲刺副本」
 * - 周六：全天在家 -> 核心番茄钟主战场
 * - 周日：15:00 返校 -> 15:00 前为冲刺与周结算，15:00 起自动切回「住校护盾模式」
 */
export function getScheduleContext(
  now: Date = new Date(),
  override: SchedulePreviewOverride = 'auto'
): ScheduleContext {
  if (override === 'boarding_night') {
    return {
      mode: 'boarding',
      phaseTitle: '住校晚安轻打卡时段',
      phaseSubtitle: '22:00 下晚自习辛苦啦！花 30 秒勾一下今日努力度，领走草莓币早点睡～',
      badgeText: '🛡️ 住校护盾中（演示）',
      isNightCheckinWindow: true,
      isWeekendReturnSoon: false,
      suggestedAction: '完成 30 秒晚安轻打卡 + 拆开陪伴官小纸条',
      shieldActive: true,
      dayOfWeek: 3,
    };
  }
  if (override === 'weekend_sprint') {
    return {
      mode: 'weekend_sprint',
      phaseTitle: '周末草莓黄金冲刺副本',
      phaseSubtitle: '在家自由掌控节奏！开一个 8 分钟破冰或 45 分钟单科番茄，推图开情书宝箱🍓',
      badgeText: '🔥 周末黄金副本（演示）',
      isNightCheckinWindow: false,
      isWeekendReturnSoon: false,
      suggestedAction: '开启多挡位番茄钟 + 拍立得学习打卡',
      shieldActive: false,
      dayOfWeek: 6,
    };
  }

  const day = now.getDay(); // 0=日,1=一,2=二,3=三,4=四,5=五,6=六
  const hour = now.getHours();
  const minute = now.getMinutes();
  const hm = hour * 60 + minute;

  // 周五 16:00 起
  if (day === 5 && hm >= 16 * 60) {
    return {
      mode: 'weekend_sprint',
      phaseTitle: '欢迎回家！周五轻启动副本',
      phaseSubtitle: '刚放学先歇口气吃点好吃的，晚上用 8 分钟破冰番茄整理本周错题吧～',
      badgeText: '🏠 周五回家 · 副本开启',
      isNightCheckinWindow: false,
      isWeekendReturnSoon: false,
      suggestedAction: '先跑 1 个 8 分钟破冰番茄 + 上传本周错题拍立得',
      shieldActive: false,
      dayOfWeek: day,
    };
  }

  // 周六全天
  if (day === 6) {
    return {
      mode: 'weekend_sprint',
      phaseTitle: '周六黄金冲刺主战场',
      phaseSubtitle: '专属陪伴官随时在线云陪你！每攒 1 个番茄就能推图赚草莓币换零食/奶茶哟🍓',
      badgeText: '🔥 周六主战 · 双倍甜蜜',
      isNightCheckinWindow: false,
      isWeekendReturnSoon: false,
      suggestedAction: '挑战 45 分钟单科番茄钟 + 拍照找陪伴官盖小红花',
      shieldActive: false,
      dayOfWeek: day,
    };
  }

  // 周日 15:00 前
  if (day === 0 && hm < 15 * 60) {
    const returnSoon = hm >= 13 * 60;
    return {
      mode: 'weekend_sprint',
      phaseTitle: returnSoon ? '周日返校前 · 周战报结算' : '周日冲刺收尾 · 满载返校',
      phaseSubtitle: returnSoon
        ? '15:00 要回学校啦！快核销本周奖励券、收好陪伴官给你的住校加油纸条💌'
        : '上午再拿下 1~2 个专注番茄，下午带着满满元气和草莓币回学校！',
      badgeText: returnSoon ? '🎒 即将返校 · 结算领奖' : '✨ 周日冲刺 · 返校倒数',
      isNightCheckinWindow: false,
      isWeekendReturnSoon: returnSoon,
      suggestedAction: returnSoon ? '去商城/扭蛋机领走本周奖励！' : '完成最后 1 个 45 分钟单科番茄',
      shieldActive: false,
      dayOfWeek: day,
    };
  }

  // 周一~周四、周五16:00前、周日15:00后 => 住校护盾模式
  const isNightWindow = hm >= 21 * 60 + 50 || hm < 1 * 60; // 21:50 ~ 01:00
  const isFridayWaitingHome = day === 5 && hm < 16 * 60;

  return {
    mode: 'boarding',
    phaseTitle: isFridayWaitingHome
      ? '周五放学倒计时 · 马上回家啦'
      : isNightWindow
        ? '22:00 下晚自习 · 30秒晚安轻打卡'
        : '住校认真修炼中 · 连胜护盾已开启',
    phaseSubtitle: isFridayWaitingHome
      ? '15:00 下课、16:00 到家就自动解锁周末草莓冲刺副本，加油撑过最后几节课！'
      : isNightWindow
        ? '今天在学校超级棒！花 30 秒点选心情和努力度领 +15 草莓币，再早点睡觉呀🌙'
        : '周一至周四住校自动免断签，绝不扣分！晚上 22:00 下课后再来 30 秒轻打卡就行～',
    badgeText: isNightWindow ? '🌙 22:00 晚安轻打卡' : '🛡️ 住校免断签护盾',
    isNightCheckinWindow: isNightWindow,
    isWeekendReturnSoon: false,
    suggestedAction: isNightWindow
      ? '花 30 秒完成晚安打卡领 +15 草莓币'
      : '住校白天安心听课，晚上 22:00 拆陪伴官小纸条',
    shieldActive: true,
    dayOfWeek: day,
  };
}

export function getPomodoroRewards(durationMinutes: number): { coins: number; exp: number } {
  if (durationMinutes <= 10) return { coins: 6, exp: 15 };
  if (durationMinutes <= 30) return { coins: 15, exp: 35 };
  if (durationMinutes <= 50) return { coins: 30, exp: 70 };
  return { coins: 65, exp: 145 };
}

export function getAdventureProgress(exp: number) {
  let currentStage = ADVENTURE_STAGES[0];
  for (const stage of ADVENTURE_STAGES) {
    if (exp >= stage.minExp) {
      currentStage = stage;
    }
  }
  const span = Math.max(1, currentStage.nextExp - currentStage.minExp);
  const stagePercent = Math.min(100, Math.round(((exp - currentStage.minExp) / span) * 100));
  const maxExp = ADVENTURE_STAGES[ADVENTURE_STAGES.length - 1].nextExp;
  const overallPercent = Math.min(100, Math.round((exp / maxExp) * 100));

  return {
    currentStage,
    stagePercent,
    overallPercent,
  };
}

export interface MonthlyBudgetStats {
  monthKey: string;
  budgetLimit: number;
  usedEstimatedRmb: number;
  pendingEstimatedRmb: number;
  fulfilledEstimatedRmb: number;
  remainingRmb: number;
  usagePercent: number;
  isNearLimit: boolean;
  isOverLimit: boolean;
}

export function calculateMonthlyBudget(
  redemptions: RedemptionRecord[],
  budgetLimit: number,
  now: Date = new Date()
): MonthlyBudgetStats {
  const monthKey = formatMonthKey(now);
  const thisMonth = redemptions.filter((r) => r.monthKey === monthKey);
  const pendingEstimatedRmb = thisMonth
    .filter((r) => r.status === 'pending')
    .reduce((acc, r) => acc + r.estimatedRmb, 0);
  const fulfilledEstimatedRmb = thisMonth
    .filter((r) => r.status === 'fulfilled')
    .reduce((acc, r) => acc + r.estimatedRmb, 0);
  const usedEstimatedRmb = pendingEstimatedRmb + fulfilledEstimatedRmb;
  const remainingRmb = Math.max(0, budgetLimit - usedEstimatedRmb);
  const usagePercent = Math.min(100, Math.round((usedEstimatedRmb / Math.max(1, budgetLimit)) * 100));

  return {
    monthKey,
    budgetLimit,
    usedEstimatedRmb,
    pendingEstimatedRmb,
    fulfilledEstimatedRmb,
    remainingRmb,
    usagePercent,
    isNearLimit: usedEstimatedRmb >= budgetLimit * 0.8 && usedEstimatedRmb < budgetLimit,
    isOverLimit: usedEstimatedRmb >= budgetLimit,
  };
}

export function canRedeemReward(
  state: AppState,
  reward: RewardItem,
  now: Date = new Date()
): { allowed: boolean; reason?: string; usedCount: number } {
  if (!reward.enabled) {
    return { allowed: false, reason: '该奖品暂未上架', usedCount: 0 };
  }
  if (state.coins < reward.costCoins) {
    return {
      allowed: false,
      reason: `还差 ${reward.costCoins - state.coins} 颗草莓币，再跑个番茄就够啦！`,
      usedCount: 0,
    };
  }

  const weekKey = formatWeekKey(now);
  const monthKey = formatMonthKey(now);

  if (reward.limitPeriod === 'weekly') {
    const usedCount = state.redemptions.filter(
      (r) => r.rewardId === reward.id && r.weekKey === weekKey
    ).length;
    if (usedCount >= reward.limitCount) {
      return {
        allowed: false,
        reason: `本周已兑换 ${usedCount}/${reward.limitCount} 次，下周刷新再换哟～`,
        usedCount,
      };
    }
    return { allowed: true, usedCount };
  }

  if (reward.limitPeriod === 'monthly') {
    const usedCount = state.redemptions.filter(
      (r) => r.rewardId === reward.id && r.monthKey === monthKey
    ).length;
    if (usedCount >= reward.limitCount) {
      return {
        allowed: false,
        reason: `本月已兑换 ${usedCount}/${reward.limitCount} 次，下个月开启新额度～`,
        usedCount,
      };
    }
    return { allowed: true, usedCount };
  }

  return { allowed: true, usedCount: 0 };
}

/**
 * 住校免断签护盾计算：
 * - 若今天已打卡，连胜保持不变；
 * - 若上次打卡是昨天，连胜 +1；
 * - 若上次打卡在最近 5 天内（覆盖周一~周四住校未拿手机的情况），护盾自动生效，连胜依然 +1 绝不归零！
 */
export function computeNextStreak(
  currentStreak: number,
  lastActiveDateKey: string | null,
  todayDateKey: string
): number {
  if (!lastActiveDateKey) return 1;
  if (lastActiveDateKey === todayDateKey) return Math.max(1, currentStreak);

  const prevMs = new Date(`${lastActiveDateKey}T00:00:00`).getTime();
  const todayMs = new Date(`${todayDateKey}T00:00:00`).getTime();
  const gapDays = Math.round((todayMs - prevMs) / 86400000);

  if (gapDays <= 5) {
    // 住校免断签护盾覆盖周一~周四
    return currentStreak + 1;
  }
  return 1;
}
