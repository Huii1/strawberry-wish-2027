import { describe, expect, it } from 'vitest';
import authGateRaw from '../components/AuthGate.tsx?raw';
import adventureMapRaw from '../pages/AdventureMapPage.tsx?raw';
import pomodoroRaw from '../pages/PomodoroPage.tsx?raw';
import checkinWallRaw from '../pages/CheckinWallPage.tsx?raw';
import rewardShopRaw from '../pages/RewardShopPage.tsx?raw';
import loveMailboxRaw from '../pages/LoveMailboxPage.tsx?raw';
import {
  DAILY_FOCUS_COIN_CAP,
  NIGHT_CHECKIN_REWARD_COINS,
  PHOTO_CHECKIN_REWARD_COINS,
  buildRecentActivityCalendar,
  computeSessionToken,
  validateAndComputeCheckinReward,
  verifyAndComputeFocusSettlement,
  verifyStoredSession,
} from './antiCheat';
import { migrateAppState } from './stateMigration';
import { mergeStates } from '../services/dataStore';
import { DEFAULT_REWARDS, GACHA_PRIZES, createInitialState } from '../data/defaultState';
import { formatDateKey } from './scheduleEngine';

describe('antiCheat - 彻底防无限刷草莓币与鉴权校验', () => {
  it('番茄钟未跑完真实倒计时禁止提前结算领币', () => {
    const startMs = new Date('2027-01-10T10:00:00+08:00').getTime();
    const state = createInitialState(new Date(startMs));
    state.liveFocus = {
      ...state.liveFocus,
      isFocusing: true,
      sessionId: 'fs-test-1',
      subject: '数学',
      durationMinutes: 90,
      startedAt: startMs,
      endsAt: startMs + 90 * 60 * 1000,
    };

    // 刚开始 1 秒尝试结算：拦截！
    const tooEarly = verifyAndComputeFocusSettlement(state, startMs + 1000);
    expect(tooEarly.allowed).toBe(false);
    expect(tooEarly.grantedCoins).toBe(0);

    // 跑了 45 分钟尝试提前结算：拦截！
    const halfWay = verifyAndComputeFocusSettlement(state, startMs + 45 * 60 * 1000);
    expect(halfWay.allowed).toBe(false);

    // 跑满 90 分钟自然结束：放行 +65 草莓币！
    const completed = verifyAndComputeFocusSettlement(state, startMs + 90 * 60 * 1000, 90 * 60 * 1000);
    expect(completed.allowed).toBe(true);
    expect(completed.grantedCoins).toBe(65);

    // 手机手动调快系统时间（墙钟满 90 分但单调时钟只过了 5 秒）：拦截！
    const clockCheated = verifyAndComputeFocusSettlement(state, startMs + 90 * 60 * 1000, 5000);
    expect(clockCheated.allowed).toBe(false);
    expect(clockCheated.grantedCoins).toBe(0);
  });

  it('同一个番茄会话 sessionId 不可重复结算领币', () => {
    const startMs = new Date('2027-01-10T10:00:00+08:00').getTime();
    const state = createInitialState(new Date(startMs));
    state.liveFocus = {
      ...state.liveFocus,
      isFocusing: true,
      sessionId: 'fs-dup-1',
      durationMinutes: 25,
      startedAt: startMs,
      endsAt: startMs + 25 * 60 * 1000,
    };
    state.lastCompletedSessionId = 'fs-dup-1';

    const dup = verifyAndComputeFocusSettlement(state, startMs + 25 * 60 * 1000);
    expect(dup.allowed).toBe(false);
  });

  it('番茄钟每日基础领币不超过每日上限', () => {
    const startMs = new Date('2027-01-10T10:00:00+08:00').getTime();
    const todayKey = formatDateKey(new Date(startMs));
    const state = createInitialState(new Date(startMs));
    state.focusLogs = [
      {
        id: 'fl-real-1',
        subject: '数学',
        durationMinutes: 90,
        coinsEarned: DAILY_FOCUS_COIN_CAP - 10,
        expEarned: 145,
        completedAt: new Date(startMs - 60000).toISOString(),
        dateKey: todayKey,
        leaveCount: 0,
      },
    ];
    state.liveFocus = {
      ...state.liveFocus,
      isFocusing: true,
      sessionId: 'fs-cap-1',
      durationMinutes: 45,
      startedAt: startMs,
      endsAt: startMs + 45 * 60 * 1000,
    };

    const res = verifyAndComputeFocusSettlement(state, startMs + 45 * 60 * 1000);
    expect(res.allowed).toBe(true);
    expect(res.grantedCoins).toBe(10);
    expect(res.cappedByDailyLimit).toBe(true);
  });

  it('晚安轻打卡每日仅可领 1 次，不能无限连点刷币', () => {
    const now = new Date('2027-01-10T22:10:00+08:00');
    const state = createInitialState(now);

    const first = validateAndComputeCheckinReward(state, { kind: 'night_quick' }, now);
    expect(first.allowed).toBe(true);
    expect(first.grantedCoins).toBe(NIGHT_CHECKIN_REWARD_COINS);

    state.checkins.unshift({
      id: 'ck-real-night-1',
      kind: 'night_quick',
      dateKey: formatDateKey(now),
      createdAt: now.toISOString(),
      subject: '综合',
      tag: '晚安打卡',
      mood: '元气满满',
      effortStars: 3,
      note: '晚安',
      coinsEarned: NIGHT_CHECKIN_REWARD_COINS,
    });

    const second = validateAndComputeCheckinReward(state, { kind: 'night_quick' }, now);
    expect(second.allowed).toBe(false);
    expect(second.grantedCoins).toBe(0);
  });

  it('拍立得打卡必须上传真实照片，且每日仅前 2 次领币', () => {
    const now = new Date('2027-01-10T16:00:00+08:00');
    const state = createInitialState(now);
    const fakePhoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==';

    // 无照片直接拒绝
    const noPhoto = validateAndComputeCheckinReward(state, { kind: 'photo' }, now);
    expect(noPhoto.allowed).toBe(false);

    // 第 1 次拍照：+20
    const p1 = validateAndComputeCheckinReward(
      state,
      { kind: 'photo', photoDataUrl: fakePhoto },
      now
    );
    expect(p1.allowed).toBe(true);
    expect(p1.grantedCoins).toBe(PHOTO_CHECKIN_REWARD_COINS);

    // 写入 2 次已领币拍照记录
    for (let i = 1; i <= 2; i += 1) {
      state.checkins.unshift({
        id: `ck-photo-${i}`,
        kind: 'photo',
        dateKey: formatDateKey(now),
        createdAt: now.toISOString(),
        subject: '数学',
        tag: '错题本',
        mood: '认真刷题',
        effortStars: 3,
        note: `拍照 ${i}`,
        photoDataUrl: fakePhoto,
        coinsEarned: PHOTO_CHECKIN_REWARD_COINS,
      });
    }

    // 第 3 次拍照：仍允许记录手账，但基础草莓币为 0，杜绝刷币
    const p3 = validateAndComputeCheckinReward(
      state,
      { kind: 'photo', photoDataUrl: fakePhoto },
      now
    );
    expect(p3.allowed).toBe(true);
    expect(p3.grantedCoins).toBe(0);
  });

  it('登录口令指纹在陪伴官改密后自动失效', () => {
    const token = computeSessionToken('girl', '2027');
    expect(verifyStoredSession(token, { girlPasscode: '2027', boyPasscode: '5200' })).toBe('girl');
    expect(verifyStoredSession(token, { girlPasscode: '8888', boyPasscode: '5200' })).toBeNull();
  });

  it('近 14 天小草莓学习足迹日历准确统计', () => {
    const now = new Date('2027-01-14T20:00:00+08:00');
    const state = createInitialState(now);
    const cells = buildRecentActivityCalendar(state, 14, now);
    expect(cells).toHaveLength(14);
    expect(cells[13].isToday).toBe(true);
    expect(cells[13].active).toBe(true);
  });
});

describe('stateMigration & 文案红线检查', () => {
  it('旧云端数据自动迁移：删除情侣头像、升级浪漫文案、保留用户余额与自定义奖品', () => {
    const legacyState = {
      coins: 320,
      exp: 680,
      rewards: [
        {
          id: 'rw-avatar-decide',
          title: '情侣头像一周决定权',
          description: '旧情侣头像描述',
          emoji: '🎀',
          category: 'free_love' as const,
          costCoins: 45,
          estimatedRmb: 0,
          limitPeriod: 'none' as const,
          limitCount: 99,
          enabled: true,
        },
        {
          id: 'rw-chips-pack',
          title: '宅家快乐薯片 / 零食投喂券',
          description: '约 ¥15 的旧文案',
          emoji: '🍟',
          category: 'snack_treat' as const,
          costCoins: 170,
          estimatedRmb: 15,
          limitPeriod: 'weekly' as const,
          limitCount: 1,
          enabled: false,
        },
        {
          id: 'rw-custom-999',
          title: '陪伴官自定义大草莓礼盒',
          description: '陪伴官自己上架的奖品',
          emoji: '🍓',
          category: 'monthly_boss' as const,
          costCoins: 500,
          estimatedRmb: 50,
          limitPeriod: 'monthly' as const,
          limitCount: 1,
          enabled: true,
        },
      ],
    };

    const { state, migrated } = migrateAppState(legacyState);
    expect(migrated).toBe(true);
    expect(state.coins).toBe(320);
    expect(state.exp).toBe(680);
    expect(state.rewards.some((r) => r.id === 'rw-avatar-decide')).toBe(false);
    expect(state.rewards.some((r) => r.id === 'rw-handwrite-card')).toBe(true);
    expect(state.rewards.some((r) => r.id === 'rw-custom-999')).toBe(true);

    const chips = state.rewards.find((r) => r.id === 'rw-chips-pack')!;
    expect(chips.enabled).toBe(false); // 保留陪伴官手动下架状态
    expect(chips.description).not.toContain('¥');
  });

  it('双端并发 mergeStates 保留双方新增记录与盖章/核销状态不互相覆盖', () => {
    const now = new Date('2027-01-12T20:00:00+08:00');
    const local = createInitialState(now);
    const remote = createInitialState(now);

    local.updatedAt = 2000;
    local.checkins.unshift({
      id: 'ck-girl-new',
      kind: 'night_quick',
      dateKey: '2027-01-12',
      createdAt: '2027-01-12T22:05:00+08:00',
      subject: '综合',
      tag: '晚安打卡',
      mood: '元气满满',
      effortStars: 3,
      note: '女生新打卡',
      coinsEarned: 15,
    });

    remote.updatedAt = 2500;
    remote.mailboxNotes.unshift({
      id: 'note-boy-new',
      sender: 'boy',
      text: '男生新纸条',
      createdAt: '2027-01-12T22:06:00+08:00',
      read: false,
      kind: 'mailbox',
    });

    const merged = mergeStates(local, remote);
    expect(merged.checkins.some((c) => c.id === 'ck-girl-new')).toBe(true);
    expect(merged.mailboxNotes.some((n) => n.id === 'note-boy-new')).toBe(true);
  });

  it('所有王木木可见奖品、扭蛋与前端页面严禁出现金额、0元、概率、情侣头像、免密秒进与提前结算', () => {
    const forbidden = [
      '0元',
      '0 元',
      '¥',
      '10元',
      '10 元',
      '概率',
      '白嫖',
      '情侣头像',
      '秒进',
      '提前完成结算',
      '欧皇',
      '隐藏款',
      '稀有款',
    ];

    for (const rw of DEFAULT_REWARDS) {
      for (const word of forbidden) {
        expect(`${rw.title} ${rw.description}`).not.toContain(word);
      }
      expect(`${rw.title} ${rw.description}`).not.toMatch(/\d+\s*%/);
    }
    for (const gp of GACHA_PRIZES) {
      for (const word of forbidden) {
        expect(`${gp.title} ${gp.description}`).not.toContain(word);
      }
      expect(`${gp.title} ${gp.description}`).not.toMatch(/\d+\s*%/);
    }

    const girlFacingSources: { name: string; content: string }[] = [
      { name: 'src/components/AuthGate.tsx', content: authGateRaw },
      { name: 'src/pages/AdventureMapPage.tsx', content: adventureMapRaw },
      { name: 'src/pages/PomodoroPage.tsx', content: pomodoroRaw },
      { name: 'src/pages/CheckinWallPage.tsx', content: checkinWallRaw },
      { name: 'src/pages/RewardShopPage.tsx', content: rewardShopRaw },
      { name: 'src/pages/LoveMailboxPage.tsx', content: loveMailboxRaw },
    ];

    for (const { name, content } of girlFacingSources) {
      for (const word of forbidden) {
        expect(content, `${name} 不得包含敏感词: ${word}`).not.toContain(word);
      }
      // 确保中文文案里不暴露抽奖概率百分比（不误伤 CSS/SVG 的 offset="55%"、w-[90%]）
      expect(content, `${name} 不得暴露抽奖概率`).not.toMatch(/(?:^|[^0-9\[="])(?:5%|15%|80%)/);
    }
  });
});
