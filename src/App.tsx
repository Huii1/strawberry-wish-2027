import { useEffect, useState } from 'react';
import { Camera, Eye, Gift, Heart, LogOut, Map, Shield, Timer } from 'lucide-react';
import type {
  AppState,
  CheckinRecord,
  DanmakuBubble,
  GachaPrize,
  RewardItem,
  StampType,
  SubjectName,
  UserRole,
} from './types';
import { GACHA_PRIZES } from './data/defaultState';
import { dataStore } from './services/dataStore';
import {
  canRedeemReward,
  computeNextStreak,
  formatDateKey,
  formatMonthKey,
  formatWeekKey,
} from './utils/scheduleEngine';
import {
  computeSessionToken,
  makeUniqueId,
  validateAndComputeCheckinReward,
  verifyAndComputeFocusSettlement,
  verifyStoredSession,
} from './utils/antiCheat';
import { SakuraBackground } from './components/SakuraBackground';
import { DanmakuOverlay } from './components/DanmakuOverlay';
import { AuthGate } from './components/AuthGate';
import { AdventureMapPage } from './pages/AdventureMapPage';
import { PomodoroPage } from './pages/PomodoroPage';
import { CheckinWallPage } from './pages/CheckinWallPage';
import { RewardShopPage } from './pages/RewardShopPage';
import { LoveMailboxPage } from './pages/LoveMailboxPage';
import { CompanionDashboardPage } from './pages/CompanionDashboardPage';

type GirlTab = 'map' | 'pomodoro' | 'checkin' | 'shop' | 'mailbox';

const SESSION_STORAGE_KEY = 'strawberry_wish_session_v2';
const LEGACY_ROLE_STORAGE_KEY = 'strawberry_wish_active_role';

export function App() {
  const [state, setState] = useState<AppState>(() => dataStore.getState());
  const [cloudReady, setCloudReady] = useState<boolean>(() => dataStore.isCloudReady());
  const [role, setRole] = useState<UserRole | null>(() => {
    // 清理旧版无口令指纹的遗留登录态，并废弃 URL 明文带密码登录，确保始终经由密码验证
    window.localStorage.removeItem(LEGACY_ROLE_STORAGE_KEY);
    if (window.location.search.includes('code=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }

    const initial = dataStore.getState();
    const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return verifyStoredSession(stored, initial.settings);
  });

  // 仅陪伴官登录后允许切换「只读预览木木视图」，王木木端完全隔离无任何后台入口
  const [previewGirlView, setPreviewGirlView] = useState(false);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const [girlTab, setGirlTab] = useState<GirlTab>('map');
  const [bubbles, setBubbles] = useState<DanmakuBubble[]>([]);
  const [bunnyLovedFlash, setBunnyLovedFlash] = useState<'loved' | null>(null);

  const showPreviewReadOnlyTip = () => {
    setPreviewNotice('当前处于陪伴官只读预览模式，不会改写王木木的数据哟🛡️');
    window.setTimeout(() => setPreviewNotice(null), 2800);
  };

  useEffect(() => {
    void dataStore.init();
    const unsubState = dataStore.subscribeState((next) => {
      setState(next);
      // 每次云端配置更新（含陪伴官修改暗号）后复核当前会话指纹
      const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
      const validRole = verifyStoredSession(stored, next.settings);
      setRole((current) => {
        if (!current) return null;
        if (validRole !== current) {
          window.localStorage.removeItem(SESSION_STORAGE_KEY);
          setPreviewGirlView(false);
          return null;
        }
        return current;
      });
    });
    const unsubSync = dataStore.subscribeSyncStatus((ready) => setCloudReady(ready));
    const unsubDanmaku = dataStore.subscribeDanmaku((bubble) => {
      setBubbles((prev) => [...prev.slice(-3), bubble]);
      if (bubble.sender === 'boy') {
        setBunnyLovedFlash('loved');
        window.setTimeout(() => setBunnyLovedFlash(null), 4500);
      }
      window.setTimeout(() => {
        setBubbles((prev) => prev.filter((item) => item.id !== bubble.id));
      }, 4800);
    });

    // 手机锁屏/切回前台时主动刷新一次云端状态，防止长挂机断连
    const onVisible = () => {
      if (!document.hidden) {
        void dataStore.refreshFromCloud();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      unsubState();
      unsubSync();
      unsubDanmaku();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const syncMode = dataStore.getSyncMode();

  const handleEnterRole = (nextRole: UserRole, passcode: string) => {
    const token = computeSessionToken(nextRole, passcode);
    window.localStorage.setItem(SESSION_STORAGE_KEY, token);
    setPreviewGirlView(false);
    setRole(nextRole);
  };

  const handleLogout = () => {
    setRole(null);
    setPreviewGirlView(false);
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  // 严格角色写权限守卫：王木木动作仅允许 girl 真身触发（陪伴官预览态严格只读）
  const canGirlWrite = () => {
    if (role === 'girl' && !previewGirlView) return true;
    if (previewGirlView) showPreviewReadOnlyTip();
    return false;
  };

  // ==================== 王木木端业务动作（全部内置角色守卫、防刷币与幂等校验） ====================
  const handleStartFocus = (subject: SubjectName, minutes: number) => {
    if (!canGirlWrite()) return;
    const now = Date.now();
    const sessionId = makeUniqueId('fs');
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        isFocusing: true,
        sessionId,
        subject,
        durationMinutes: minutes,
        startedAt: now,
        endsAt: now + minutes * 60 * 1000,
        leaveCount: 0,
      },
    }));
  };

  const handleStopFocus = () => {
    if (!canGirlWrite()) return;
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        isFocusing: false,
        sessionId: null,
        startedAt: null,
        endsAt: null,
      },
    }));
  };

  const handleLeaveScreen = () => {
    if (role !== 'girl' || previewGirlView) return;
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        leaveCount: prev.liveFocus.leaveCount + 1,
      },
    }));
  };

  const handleCompleteFocus = (monotonicElapsedMs?: number): {
    settled: boolean;
    coins: number;
    exp: number;
    cappedByDailyLimit: boolean;
    reason?: string;
  } => {
    if (!canGirlWrite()) {
      return { settled: false, coins: 0, exp: 0, cappedByDailyLimit: false };
    }
    const nowMs = Date.now();
    const now = new Date(nowMs);
    const todayKey = formatDateKey(now);

    let outcome = {
      settled: false,
      coins: 0,
      exp: 0,
      cappedByDailyLimit: false,
      reason: undefined as string | undefined,
    };

    dataStore.update((prev) => {
      const check = verifyAndComputeFocusSettlement(prev, nowMs, monotonicElapsedMs);
      if (!check.allowed) {
        outcome = {
          settled: false,
          coins: 0,
          exp: 0,
          cappedByDailyLimit: false,
          reason: check.reason,
        };
        return prev;
      }

      const lf = prev.liveFocus;
      outcome = {
        settled: true,
        coins: check.grantedCoins,
        exp: check.grantedExp,
        cappedByDailyLimit: check.cappedByDailyLimit,
        reason: undefined,
      };

      return {
        ...prev,
        coins: prev.coins + check.grantedCoins,
        exp: prev.exp + check.grantedExp,
        streakDays: computeNextStreak(prev.streakDays, prev.lastActiveDateKey, todayKey),
        lastActiveDateKey: todayKey,
        lastCompletedSessionId: lf.sessionId || makeUniqueId('fs'),
        liveFocus: {
          ...prev.liveFocus,
          isFocusing: false,
          sessionId: null,
          startedAt: null,
          endsAt: null,
          leaveCount: 0,
        },
        focusLogs: [
          {
            id: makeUniqueId('fl'),
            sessionId: lf.sessionId || undefined,
            subject: lf.subject,
            durationMinutes: lf.durationMinutes,
            coinsEarned: check.grantedCoins,
            expEarned: check.grantedExp,
            completedAt: now.toISOString(),
            dateKey: todayKey,
            leaveCount: lf.leaveCount,
          },
          ...prev.focusLogs,
        ].slice(0, 80),
      };
    });

    return outcome;
  };

  const handleAddCheckin = (
    record: Omit<CheckinRecord, 'id' | 'createdAt' | 'dateKey' | 'coinsEarned'>
  ): { ok: boolean; reason?: string; grantedCoins: number } => {
    if (!canGirlWrite()) {
      return { ok: false, reason: '预览模式不可提交打卡', grantedCoins: 0 };
    }
    const now = new Date();
    const todayKey = formatDateKey(now);
    let result: { ok: boolean; reason?: string; grantedCoins: number } = {
      ok: false,
      reason: '提交失败',
      grantedCoins: 0,
    };

    dataStore.update((prev) => {
      const verdict = validateAndComputeCheckinReward(prev, record, now);
      if (!verdict.allowed) {
        result = { ok: false, reason: verdict.reason, grantedCoins: 0 };
        return prev;
      }

      result = { ok: true, grantedCoins: verdict.grantedCoins };
      return {
        ...prev,
        coins: prev.coins + verdict.grantedCoins,
        exp: prev.exp + verdict.grantedExp,
        streakDays: computeNextStreak(prev.streakDays, prev.lastActiveDateKey, todayKey),
        lastActiveDateKey: todayKey,
        checkins: [
          {
            ...record,
            id: makeUniqueId('ck'),
            createdAt: now.toISOString(),
            dateKey: todayKey,
            coinsEarned: verdict.grantedCoins,
          },
          ...prev.checkins,
        ].slice(0, 60),
      };
    });

    return result;
  };

  const handleToggleMastered = (checkinId: string) => {
    if (!canGirlWrite()) return;
    dataStore.update((prev) => ({
      ...prev,
      checkins: prev.checkins.map((c) =>
        c.id === checkinId ? { ...c, mastered: !c.mastered } : c
      ),
    }));
  };

  const handleOpenChest = (chestId: string) => {
    if (!canGirlWrite()) return;
    dataStore.update((prev) => ({
      ...prev,
      chests: prev.chests.map((c) =>
        c.id === chestId && prev.exp >= c.requiredExp
          ? { ...c, opened: true, openedAt: c.openedAt || new Date().toISOString() }
          : c
      ),
    }));
  };

  const handleMarkNotesRead = () => {
    if (role !== 'girl' || previewGirlView) return;
    dataStore.update((prev) => ({
      ...prev,
      mailboxNotes: prev.mailboxNotes.map((n) =>
        n.sender === 'boy' ? { ...n, read: true } : n
      ),
    }));
  };

  const handleRedeem = (reward: RewardItem): boolean => {
    if (!canGirlWrite()) return false;
    const now = new Date();
    let redeemed = false;

    dataStore.update((prev) => {
      if (!canRedeemReward(prev, reward, now).allowed) return prev;
      redeemed = true;
      return {
        ...prev,
        coins: Math.max(0, prev.coins - reward.costCoins),
        redemptions: [
          {
            id: makeUniqueId('rd'),
            rewardId: reward.id,
            rewardTitle: reward.title,
            rewardEmoji: reward.emoji,
            category: reward.category,
            costCoins: reward.costCoins,
            estimatedRmb: reward.estimatedRmb,
            source: 'shop',
            redeemedAt: now.toISOString(),
            monthKey: formatMonthKey(now),
            weekKey: formatWeekKey(now),
            status: 'pending',
          },
          ...prev.redemptions,
        ],
      };
    });
    return redeemed;
  };

  /** 扭蛋抽取收口在应用核心层：UI 层只传消耗额，禁止从外部指定奖品 */
  const handlePullGacha = (
    cost: number
  ): { ok: boolean; prize?: GachaPrize; reason?: string } => {
    if (!canGirlWrite()) return { ok: false, reason: '预览模式不可操作扭蛋机' };
    if (GACHA_PRIZES.length === 0) return { ok: false, reason: '扭蛋机补货中，稍后再来哟' };

    const now = new Date();
    const weekKey = formatWeekKey(now);
    let outcome: { ok: boolean; prize?: GachaPrize; reason?: string } = {
      ok: false,
      reason: '草莓币不足或本周次数已用完哟～',
    };

    dataStore.update((prev) => {
      const currentUsed = prev.gachaWeekKey === weekKey ? prev.gachaPullsThisWeek : 0;
      if (currentUsed >= 3) {
        outcome = { ok: false, reason: '本周 3 次扭蛋已抽完，下周一刷新好运哟～' };
        return prev;
      }
      if (prev.coins < cost) {
        outcome = { ok: false, reason: `还需要 ${cost - prev.coins} 颗草莓币才能扭一次！` };
        return prev;
      }

      const totalWeight = GACHA_PRIZES.reduce((acc, p) => acc + p.weight, 0);
      let roll = Math.random() * totalWeight;
      let picked = GACHA_PRIZES[0];
      for (const p of GACHA_PRIZES) {
        roll -= p.weight;
        if (roll <= 0) {
          picked = p;
          break;
        }
      }

      const pulls = currentUsed + 1;
      const bonus = picked.effect === 'bonus_coins' ? picked.bonusCoins || 0 : 0;
      const extraPass = picked.effect === 'leave_pass' ? 1 : 0;

      const nextRedemptions =
        picked.effect === 'voucher'
          ? [
              {
                id: makeUniqueId('gacha'),
                rewardId: picked.id,
                rewardTitle: picked.title,
                rewardEmoji: picked.emoji,
                category: (picked.estimatedRmb > 0
                  ? 'snack_treat'
                  : 'free_love') as RewardItem['category'],
                costCoins: cost,
                estimatedRmb: picked.estimatedRmb,
                source: 'gacha' as const,
                redeemedAt: now.toISOString(),
                monthKey: formatMonthKey(now),
                weekKey,
                status: 'pending' as const,
              },
              ...prev.redemptions,
            ]
          : prev.redemptions;

      outcome = { ok: true, prize: picked };
      return {
        ...prev,
        coins: Math.max(0, prev.coins - cost + bonus),
        weeklyLeavePasses: prev.weeklyLeavePasses + extraPass,
        gachaPullsThisWeek: pulls,
        gachaWeekKey: weekKey,
        redemptions: nextRedemptions,
      };
    });

    return outcome;
  };

  // ==================== 专属陪伴官端操作（严格校验 role === 'boy'） ====================
  const handleToggleAccompany = () => {
    if (role !== 'boy') return;
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        boyAccompanying: !prev.liveFocus.boyAccompanying,
        boyLastActiveAt: Date.now(),
      },
    }));
  };

  const handleSendMailboxNote = (text: string) => {
    if (role !== 'boy') return;
    dataStore.update((prev) => ({
      ...prev,
      mailboxNotes: [
        {
          id: makeUniqueId('note'),
          sender: 'boy',
          text,
          createdAt: new Date().toISOString(),
          read: false,
          kind: 'mailbox',
        },
        ...prev.mailboxNotes,
      ],
    }));
    void dataStore.sendDanmaku('boy', '悄悄往你的住校小信箱塞了一封新纸条哟💌', '💌');
  };

  const handleReviewCheckin = (
    checkinId: string,
    stamp: StampType,
    comment: string,
    bonusCoins: number
  ) => {
    if (role !== 'boy') return;
    const safeBonus = Math.min(30, Math.max(0, Math.round(bonusCoins)));
    let reviewed = false;

    dataStore.update((prev) => {
      const target = prev.checkins.find((c) => c.id === checkinId);
      if (!target || target.review) return prev;
      reviewed = true;

      return {
        ...prev,
        coins: prev.coins + safeBonus,
        exp: prev.exp + 20,
        checkins: prev.checkins.map((c) =>
          c.id === checkinId
            ? {
                ...c,
                review: {
                  stamp,
                  comment,
                  bonusCoins: safeBonus,
                  reviewedAt: new Date().toISOString(),
                },
              }
            : c
        ),
      };
    });

    if (reviewed) {
      void dataStore.sendDanmaku(
        'boy',
        `给你盖了一枚【${stamp}】印章 +${safeBonus}🍓：${comment.slice(0, 22)}`,
        '🌸'
      );
    }
  };

  const handleFulfillRedemption = (redemptionId: string, boyNote: string) => {
    if (role !== 'boy') return;
    dataStore.update((prev) => ({
      ...prev,
      redemptions: prev.redemptions.map((r) =>
        r.id === redemptionId ? { ...r, status: 'fulfilled', boyNote } : r
      ),
    }));
    void dataStore.sendDanmaku('boy', `你的奖励券已兑现啦：${boyNote}`, '🎁');
  };

  const handleUpdateSettings = (partial: Partial<AppState['settings']>) => {
    // 角色权限校验：女孩端只允许修改护眼模式和目标院校，禁止改密码/预算/作息
    const safePartial: Partial<AppState['settings']> =
      role === 'boy'
        ? partial
        : {
            ...(typeof partial.eyeCareMode === 'boolean' ? { eyeCareMode: partial.eyeCareMode } : {}),
            ...(typeof partial.targetCollege === 'string'
              ? { targetCollege: partial.targetCollege }
              : {}),
          };

    if (Object.keys(safePartial).length === 0) return;

    dataStore.update((prev) => {
      const nextSettings: AppState['settings'] = {
        ...prev.settings,
        ...safePartial,
        girlPasscode: (safePartial.girlPasscode ?? prev.settings.girlPasscode).trim() || prev.settings.girlPasscode,
        boyPasscode: (safePartial.boyPasscode ?? prev.settings.boyPasscode).trim() || prev.settings.boyPasscode,
      };
      // 解耦刷新当前登录角色自己的口令指纹，绝不误踢自己下线
      if (role) {
        const key = role === 'girl' ? 'girlPasscode' : 'boyPasscode';
        if (nextSettings[key] !== prev.settings[key]) {
          window.localStorage.setItem(
            SESSION_STORAGE_KEY,
            computeSessionToken(role, nextSettings[key])
          );
        }
      }
      return {
        ...prev,
        settings: nextSettings,
      };
    });
  };

  const handleToggleRewardEnabled = (rewardId: string) => {
    if (role !== 'boy') return;
    dataStore.update((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) =>
        r.id === rewardId ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  };

  const handleAddReward = (reward: Omit<RewardItem, 'id'>) => {
    if (role !== 'boy') return;
    dataStore.update((prev) => ({
      ...prev,
      rewards: [{ ...reward, id: makeUniqueId('rw-custom') }, ...prev.rewards],
    }));
  };

  const handleUpdateChestContent = (chestId: string, title: string, content: string) => {
    if (role !== 'boy') return;
    dataStore.update((prev) => ({
      ...prev,
      chests: prev.chests.map((c) => (c.id === chestId ? { ...c, title, content } : c)),
    }));
  };

  // 未通过密码验证时一律展示高颜值密码门禁
  if (!role) {
    return (
      <>
        <SakuraBackground disabled={state.settings.eyeCareMode} />
        <AuthGate
          settings={state.settings}
          syncMode={syncMode}
          cloudReady={cloudReady}
          onEnter={handleEnterRole}
        />
      </>
    );
  }

  const showingGirlUI = role === 'girl' || previewGirlView;
  const isBoyPreviewing = role === 'boy' && previewGirlView;

  return (
    <div className="relative min-h-screen">
      <SakuraBackground disabled={state.settings.eyeCareMode} />
      <DanmakuOverlay
        bubbles={bubbles}
        boyName={state.settings.boyName}
        girlName={state.settings.girlName}
      />

      {previewNotice && (
        <div className="fixed left-1/2 top-24 z-[70] w-[90%] max-w-sm -translate-x-1/2 rounded-full border-2 border-[#FFD2E3] bg-[#5A3643] px-4 py-2 text-center text-xs font-black text-white shadow-lg">
          {previewNotice}
        </div>
      )}

      {/* 陪伴官只读预览木木端专属悬浮横幅（王木木端永不出现） */}
      {isBoyPreviewing && (
        <div className="sticky top-0 z-40 border-b border-[#FFD2E3] bg-gradient-to-r from-[#5A3643] to-[#7A4A5B] px-4 py-1.5 text-center text-[11px] font-extrabold text-white">
          <div className="mx-auto flex max-w-md items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-[#FFE17D]" />
              陪伴官只读预览（王木木看不到控制台）
            </span>
            <button
              type="button"
              onClick={() => setPreviewGirlView(false)}
              className="shrink-0 rounded-full bg-[#FF6B9D] px-2.5 py-0.5 text-[10px] font-black text-white shadow"
            >
              返回控制台
            </button>
          </div>
        </div>
      )}

      {/* 顶部温柔导航栏 */}
      <header className="sticky top-0 z-30 border-b-2 border-[#FFE0EC] bg-[#FFF5F8]/88 backdrop-blur-md">
        <div
          className={`mx-auto flex items-center justify-between px-4 py-2.5 ${
            showingGirlUI ? 'max-w-md' : 'max-w-6xl'
          }`}
        >
          <div className="flex items-center gap-2">
            <img src="./bunny-icon.svg" alt="草莓兔" className="h-8 w-8 rounded-xl shadow-sm" />
            <div>
              <div className="font-cute text-base leading-tight text-[#5A3643]">
                {showingGirlUI ? state.settings.siteTitle : `${state.settings.boyName} · 控制台`}
              </div>
              <div className="text-[10px] font-extrabold text-[#B58999]">
                {showingGirlUI
                  ? `🌸 ${state.settings.girlName}手机版 · 2027高考冲刺`
                  : `🛡️ 正在实时同步 ${state.settings.girlName} 的学习动态`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {role === 'boy' && !previewGirlView && (
              <button
                type="button"
                onClick={() => setPreviewGirlView(true)}
                title="只读预览王木木手机版界面"
                className="inline-flex items-center gap-1 rounded-full border border-[#FFD2E3] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#D93E74] hover:bg-[#FFF0F6]"
              >
                <Eye className="h-3 w-3" />
                预览木木端
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              title="退出登录"
              className="inline-flex items-center gap-1 rounded-full border border-[#FFE0EC] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#9A7281] hover:text-[#FF5C93]"
            >
              <LogOut className="h-3 w-3" />
              退出
            </button>
          </div>
        </div>
      </header>

      {/* 主内容区：不设 z-index 避免限制内部 fixed 弹窗层叠上下文 */}
      <main
        className={`relative mx-auto px-4 pt-4 ${
          showingGirlUI ? 'pb-safe max-w-md' : 'max-w-6xl pb-10'
        }`}
      >
        {showingGirlUI ? (
          <>
            {girlTab === 'map' && (
              <AdventureMapPage
                state={state}
                bunnyOverrideMood={bunnyLovedFlash}
                onNavigate={setGirlTab}
                onOpenChest={handleOpenChest}
                onMarkNotesRead={handleMarkNotesRead}
              />
            )}
            {girlTab === 'pomodoro' && (
              <PomodoroPage
                state={state}
                onStartFocus={handleStartFocus}
                onStopFocus={handleStopFocus}
                onLeaveScreen={handleLeaveScreen}
                onCompleteFocus={handleCompleteFocus}
                onGoCheckin={() => setGirlTab('checkin')}
              />
            )}
            {girlTab === 'checkin' && (
              <CheckinWallPage
                state={state}
                onAddCheckin={handleAddCheckin}
                onToggleMastered={handleToggleMastered}
              />
            )}
            {girlTab === 'shop' && (
              <RewardShopPage
                state={state}
                onRedeem={handleRedeem}
                onPullGacha={handlePullGacha}
              />
            )}
            {girlTab === 'mailbox' && (
              <LoveMailboxPage
                state={state}
                onSendGirlDanmaku={(text, emoji) => {
                  if (!canGirlWrite()) return;
                  void dataStore.sendDanmaku('girl', text, emoji);
                }}
                onUpdateSettings={(partial) => {
                  if (!canGirlWrite()) return;
                  handleUpdateSettings(partial);
                }}
              />
            )}
          </>
        ) : (
          <CompanionDashboardPage
            state={state}
            syncMode={syncMode}
            onToggleAccompany={handleToggleAccompany}
            onSendDanmaku={(text, emoji) => void dataStore.sendDanmaku('boy', text, emoji)}
            onSendMailboxNote={handleSendMailboxNote}
            onReviewCheckin={handleReviewCheckin}
            onFulfillRedemption={handleFulfillRedemption}
            onUpdateSettings={handleUpdateSettings}
            onToggleRewardEnabled={handleToggleRewardEnabled}
            onAddReward={handleAddReward}
            onUpdateChestContent={handleUpdateChestContent}
          />
        )}
      </main>

      {/* 王木木手机端专属悬浮糖果底部 5 栏导航 */}
      {showingGirlUI && (
        <nav className="bottom-nav-safe fixed inset-x-0 bottom-0 z-40 px-3 pt-1">
          <div className="mx-auto grid max-w-md grid-cols-5 items-center rounded-[28px] border-2 border-[#FFD0E1] bg-white/95 p-1.5 shadow-[0_8px_28px_rgba(255,92,147,0.2)] backdrop-blur-md">
            {(
              [
                { key: 'map', label: '闯关', icon: Map },
                { key: 'pomodoro', label: '番茄', icon: Timer },
                { key: 'checkin', label: '打卡', icon: Camera },
                { key: 'shop', label: '商城', icon: Gift },
                { key: 'mailbox', label: '信箱', icon: Heart },
              ] as { key: GirlTab; label: string; icon: typeof Map }[]
            ).map((item) => {
              const Icon = item.icon;
              const active = girlTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setGirlTab(item.key)}
                  className={`flex flex-col items-center justify-center rounded-2xl py-1.5 transition-all ${
                    active
                      ? 'bg-gradient-to-b from-[#FF85B0] to-[#FF5C93] text-white shadow-[0_3px_0_#D93E74]'
                      : 'text-[#9A7281] hover:text-[#FF5C93]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'scale-110' : ''}`} />
                  <span className="mt-0.5 text-[10px] font-black">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

export default App;
