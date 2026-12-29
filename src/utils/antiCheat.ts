import type { AppState, CheckinRecord, UserRole } from '../types';
import { formatDateKey, getPomodoroRewards } from './scheduleEngine';

/** 经济防刷硬配置 */
export const DAILY_NIGHT_CHECKIN_LIMIT = 1;
export const DAILY_PHOTO_REWARD_LIMIT = 2;
export const DAILY_FOCUS_COIN_CAP = 300;
export const PHOTO_CHECKIN_REWARD_COINS = 20;
export const NIGHT_CHECKIN_REWARD_COINS = 15;
export const FOCUS_CLOCK_TOLERANCE_MS = 3000;

/** 冲突安全 ID 生成器（避免同毫秒 Date.now() 碰撞） */
export function makeUniqueId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export interface DailyQuotaSnapshot {
  todayKey: string;
  nightCheckinCount: number;
  canNightCheckin: boolean;
  photoCheckinCount: number;
  photoRewardRemaining: number;
  todayFocusCoins: number;
  focusCoinRemaining: number;
}

export function getDailyQuotaSnapshot(state: AppState, now: Date = new Date()): DailyQuotaSnapshot {
  const todayKey = formatDateKey(now);
  const todayCheckins = state.checkins.filter((c) => c.dateKey === todayKey);

  // 演示初始化记录 ck-demo-1 不占用真实当天晚安打卡额度
  const realTodayCheckins = todayCheckins.filter((c) => c.id !== 'ck-demo-1');
  const nightCheckinCount = realTodayCheckins.filter((c) => c.kind === 'night_quick').length;
  const photoCheckinCount = realTodayCheckins.filter((c) => c.kind === 'photo').length;
  const photoRewardedCount = realTodayCheckins.filter(
    (c) => c.kind === 'photo' && c.coinsEarned > 0
  ).length;

  const todayFocusCoins = state.focusLogs
    .filter((l) => l.dateKey === todayKey && l.id !== 'log-demo-1')
    .reduce((acc, l) => acc + l.coinsEarned, 0);

  return {
    todayKey,
    nightCheckinCount,
    canNightCheckin: nightCheckinCount < DAILY_NIGHT_CHECKIN_LIMIT,
    photoCheckinCount,
    photoRewardRemaining: Math.max(0, DAILY_PHOTO_REWARD_LIMIT - photoRewardedCount),
    todayFocusCoins,
    focusCoinRemaining: Math.max(0, DAILY_FOCUS_COIN_CAP - todayFocusCoins),
  };
}

export interface CheckinValidationResult {
  allowed: boolean;
  reason?: string;
  grantedCoins: number;
  grantedExp: number;
}

export function validateAndComputeCheckinReward(
  state: AppState,
  draft: Pick<CheckinRecord, 'kind' | 'photoDataUrl'>,
  now: Date = new Date()
): CheckinValidationResult {
  const quota = getDailyQuotaSnapshot(state, now);

  if (draft.kind === 'night_quick') {
    if (!quota.canNightCheckin) {
      return {
        allowed: false,
        reason: '今天的晚安轻打卡已经完成啦，早点乖乖休息哟🌙',
        grantedCoins: 0,
        grantedExp: 0,
      };
    }
    return {
      allowed: true,
      grantedCoins: NIGHT_CHECKIN_REWARD_COINS,
      grantedExp: 25,
    };
  }

  // photo 拍立得打卡必须附带真实照片
  if (!draft.photoDataUrl || draft.photoDataUrl.trim().length < 20) {
    return {
      allowed: false,
      reason: '请先拍一张草稿纸 / 错题本 / 笔记照片再打卡哟📸',
      grantedCoins: 0,
      grantedExp: 0,
    };
  }

  if (quota.photoRewardRemaining > 0) {
    return {
      allowed: true,
      grantedCoins: PHOTO_CHECKIN_REWARD_COINS,
      grantedExp: 45,
    };
  }

  // 超出每日拍照领币上限后，仍允许记录手账发给陪伴官盖章，但不重复给基础币
  return {
    allowed: true,
    grantedCoins: 0,
    grantedExp: 15,
  };
}

export interface FocusSettlementResult {
  allowed: boolean;
  reason?: string;
  grantedCoins: number;
  grantedExp: number;
  cappedByDailyLimit: boolean;
}

/**
 * 番茄钟真实流逝时间 + 单调时钟防拨表 + 幂等会话防刷校验：
 * 1. 必须处于专注中且 startedAt / endsAt / sessionId 合法；
 * 2. 不能重复结算同一个 sessionId；
 * 3. 真实经过时间必须达到设定时长（允许 3 秒定时器抖动）；
 * 4. 若提供了单调时钟 monotonicElapsedMs，核验其同样达到设定时长（防手调手机系统时钟白嫖）；
 * 5. 每日专注基础领币不超过 DAILY_FOCUS_COIN_CAP。
 */
export function verifyAndComputeFocusSettlement(
  state: AppState,
  nowMs: number = Date.now(),
  monotonicElapsedMs?: number
): FocusSettlementResult {
  const lf = state.liveFocus;
  if (!lf.isFocusing || !lf.startedAt || !lf.endsAt) {
    return {
      allowed: false,
      reason: '当前没有进行中的专注会话',
      grantedCoins: 0,
      grantedExp: 0,
      cappedByDailyLimit: false,
    };
  }

  if (lf.sessionId) {
    if (
      state.lastCompletedSessionId === lf.sessionId ||
      state.focusLogs.some((l) => l.sessionId === lf.sessionId)
    ) {
      return {
        allowed: false,
        reason: '本次专注已经结算过啦，不能重复领草莓币哟',
        grantedCoins: 0,
        grantedExp: 0,
        cappedByDailyLimit: false,
      };
    }
  }

  const requiredMs = Math.max(1, lf.durationMinutes) * 60 * 1000;
  const elapsedMs = nowMs - lf.startedAt;
  if (
    elapsedMs < requiredMs - FOCUS_CLOCK_TOLERANCE_MS ||
    nowMs < lf.endsAt - FOCUS_CLOCK_TOLERANCE_MS
  ) {
    return {
      allowed: false,
      reason: '专注倒计时还没结束哦，坚持跑完就能收获草莓币🍓',
      grantedCoins: 0,
      grantedExp: 0,
      cappedByDailyLimit: false,
    };
  }

  // 单调时钟防拨表拦截：若手机本地时间被往后手动调快，单调时钟仍会如实暴露
  if (
    typeof monotonicElapsedMs === 'number' &&
    monotonicElapsedMs < requiredMs - FOCUS_CLOCK_TOLERANCE_MS - 15000
  ) {
    return {
      allowed: false,
      reason: '检测到系统时间变化，草莓兔只认可踏踏实实跑完的专注时间哟🐰',
      grantedCoins: 0,
      grantedExp: 0,
      cappedByDailyLimit: false,
    };
  }

  const base = getPomodoroRewards(lf.durationMinutes);
  const quota = getDailyQuotaSnapshot(state, new Date(nowMs));
  const grantedCoins = Math.min(base.coins, quota.focusCoinRemaining);
  const cappedByDailyLimit = grantedCoins < base.coins;

  return {
    allowed: true,
    grantedCoins,
    grantedExp: base.exp,
    cappedByDailyLimit,
  };
}

/** 轻量会话口令指纹：陪伴官修改密码后，旧设备会话自动失效需重输新密码 */
export function computeSessionToken(role: UserRole, passcode: string): string {
  const raw = `${role}::strawberry2027::${passcode.trim()}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${role}:${(hash >>> 0).toString(36)}`;
}

export function verifyStoredSession(
  storedToken: string | null,
  settings: { girlPasscode: string; boyPasscode: string }
): UserRole | null {
  if (!storedToken) return null;
  if (storedToken === computeSessionToken('girl', settings.girlPasscode)) return 'girl';
  if (storedToken === computeSessionToken('boy', settings.boyPasscode)) return 'boy';
  return null;
}

export interface ActivityDayCell {
  dateKey: string;
  label: string;
  weekdayLabel: string;
  active: boolean;
  focusMinutes: number;
  checkinCount: number;
  isToday: boolean;
}

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

/** 生成近 N 天（默认 14 天）小草莓学习足迹热力格 */
export function buildRecentActivityCalendar(
  state: AppState,
  days = 14,
  now: Date = new Date()
): ActivityDayCell[] {
  const todayKey = formatDateKey(now);
  const cells: ActivityDayCell[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = formatDateKey(d);
    const focusMinutes = state.focusLogs
      .filter((l) => l.dateKey === key)
      .reduce((acc, l) => acc + l.durationMinutes, 0);
    const checkinCount = state.checkins.filter((c) => c.dateKey === key).length;
    cells.push({
      dateKey: key,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      weekdayLabel: WEEKDAY_NAMES[d.getDay()],
      active: focusMinutes > 0 || checkinCount > 0,
      focusMinutes,
      checkinCount,
      isToday: key === todayKey,
    });
  }

  return cells;
}
