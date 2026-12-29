import { useEffect, useState } from 'react';
import { Camera, Gift, Heart, LogOut, Map, Timer, ArrowLeftRight } from 'lucide-react';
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
import { dataStore } from './services/dataStore';
import {
  computeNextStreak,
  formatDateKey,
  formatMonthKey,
  formatWeekKey,
  getPomodoroRewards,
} from './utils/scheduleEngine';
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

const ROLE_STORAGE_KEY = 'strawberry_wish_active_role';

export function App() {
  const [state, setState] = useState<AppState>(() => dataStore.getState());
  const [role, setRole] = useState<UserRole | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRole = params.get('role');
    const urlCode = params.get('code');
    const initial = dataStore.getState();

    if (urlRole === 'girl' && urlCode === initial.settings.girlPasscode) {
      window.localStorage.setItem(ROLE_STORAGE_KEY, 'girl');
      window.history.replaceState({}, '', window.location.pathname);
      return 'girl';
    }
    if (urlRole === 'boy' && urlCode === initial.settings.boyPasscode) {
      window.localStorage.setItem(ROLE_STORAGE_KEY, 'boy');
      window.history.replaceState({}, '', window.location.pathname);
      return 'boy';
    }

    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
    return saved === 'girl' || saved === 'boy' ? saved : null;
  });

  const [girlTab, setGirlTab] = useState<GirlTab>('map');
  const [bubbles, setBubbles] = useState<DanmakuBubble[]>([]);
  const [bunnyLovedFlash, setBunnyLovedFlash] = useState<'loved' | null>(null);

  useEffect(() => {
    void dataStore.init();
    const unsubState = dataStore.subscribeState((next) => setState(next));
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
    return () => {
      unsubState();
      unsubDanmaku();
    };
  }, []);

  const syncMode = dataStore.getSyncMode();

  const handleEnterRole = (nextRole: UserRole) => {
    setRole(nextRole);
    window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
  };

  const handleSwitchRole = () => {
    const next: UserRole = role === 'girl' ? 'boy' : 'girl';
    handleEnterRole(next);
  };

  const handleLogout = () => {
    setRole(null);
    window.localStorage.removeItem(ROLE_STORAGE_KEY);
  };

  // ==================== 业务动作（自动本地+Supabase双同步） ====================
  const handleStartFocus = (subject: SubjectName, minutes: number) => {
    const now = Date.now();
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        isFocusing: true,
        subject,
        durationMinutes: minutes,
        startedAt: now,
        endsAt: now + minutes * 60 * 1000,
        leaveCount: 0,
      },
    }));
  };

  const handleStopFocus = () => {
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        isFocusing: false,
        startedAt: null,
        endsAt: null,
      },
    }));
  };

  const handleLeaveScreen = () => {
    dataStore.update((prev) => ({
      ...prev,
      liveFocus: {
        ...prev.liveFocus,
        leaveCount: prev.liveFocus.leaveCount + 1,
      },
    }));
  };

  const handleCompleteFocus = (subject: SubjectName, minutes: number, leaveCount: number) => {
    const now = new Date();
    const todayKey = formatDateKey(now);
    const { coins, exp } = getPomodoroRewards(minutes);

    dataStore.update((prev) => ({
      ...prev,
      coins: prev.coins + coins,
      exp: prev.exp + exp,
      streakDays: computeNextStreak(prev.streakDays, prev.lastActiveDateKey, todayKey),
      lastActiveDateKey: todayKey,
      liveFocus: {
        ...prev.liveFocus,
        isFocusing: false,
        startedAt: null,
        endsAt: null,
        leaveCount: 0,
      },
      focusLogs: [
        {
          id: `fl-${Date.now()}`,
          subject,
          durationMinutes: minutes,
          coinsEarned: coins,
          expEarned: exp,
          completedAt: now.toISOString(),
          dateKey: todayKey,
          leaveCount,
        },
        ...prev.focusLogs,
      ].slice(0, 60),
    }));
  };

  const handleAddCheckin = (record: Omit<CheckinRecord, 'id' | 'createdAt' | 'dateKey'>) => {
    const now = new Date();
    const todayKey = formatDateKey(now);
    const expGain = record.kind === 'photo' ? 45 : 25;

    dataStore.update((prev) => ({
      ...prev,
      coins: prev.coins + record.coinsEarned,
      exp: prev.exp + expGain,
      streakDays: computeNextStreak(prev.streakDays, prev.lastActiveDateKey, todayKey),
      lastActiveDateKey: todayKey,
      checkins: [
        {
          ...record,
          id: `ck-${Date.now()}`,
          createdAt: now.toISOString(),
          dateKey: todayKey,
        },
        ...prev.checkins,
      ].slice(0, 50),
    }));
  };

  const handleToggleMastered = (checkinId: string) => {
    dataStore.update((prev) => ({
      ...prev,
      checkins: prev.checkins.map((c) =>
        c.id === checkinId ? { ...c, mastered: !c.mastered } : c
      ),
    }));
  };

  const handleOpenChest = (chestId: string) => {
    dataStore.update((prev) => ({
      ...prev,
      chests: prev.chests.map((c) =>
        c.id === chestId ? { ...c, opened: true, openedAt: new Date().toISOString() } : c
      ),
    }));
  };

  const handleMarkNotesRead = () => {
    dataStore.update((prev) => ({
      ...prev,
      mailboxNotes: prev.mailboxNotes.map((n) =>
        n.sender === 'boy' ? { ...n, read: true } : n
      ),
    }));
  };

  const handleRedeem = (reward: RewardItem) => {
    const now = new Date();
    dataStore.update((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - reward.costCoins),
      redemptions: [
        {
          id: `rd-${Date.now()}`,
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
    }));
  };

  const handlePullGacha = (prize: GachaPrize, cost: number) => {
    const now = new Date();
    const weekKey = formatWeekKey(now);

    dataStore.update((prev) => {
      const pulls = prev.gachaWeekKey === weekKey ? prev.gachaPullsThisWeek + 1 : 1;
      const bonus = prize.effect === 'bonus_coins' ? prize.bonusCoins || 0 : 0;
      const extraPass = prize.effect === 'leave_pass' ? 1 : 0;

      const nextRedemptions =
        prize.effect === 'voucher'
          ? [
              {
                id: `gacha-${Date.now()}`,
                rewardId: prize.id,
                rewardTitle: prize.title,
                rewardEmoji: prize.emoji,
                category: (prize.estimatedRmb > 0 ? 'snack_treat' : 'free_love') as RewardItem['category'],
                costCoins: cost,
                estimatedRmb: prize.estimatedRmb,
                source: 'gacha' as const,
                redeemedAt: now.toISOString(),
                monthKey: formatMonthKey(now),
                weekKey,
                status: 'pending' as const,
              },
              ...prev.redemptions,
            ]
          : prev.redemptions;

      return {
        ...prev,
        coins: Math.max(0, prev.coins - cost + bonus),
        weeklyLeavePasses: prev.weeklyLeavePasses + extraPass,
        gachaPullsThisWeek: pulls,
        gachaWeekKey: weekKey,
        redemptions: nextRedemptions,
      };
    });
  };

  // 男友陪伴官端操作
  const handleToggleAccompany = () => {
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
    dataStore.update((prev) => ({
      ...prev,
      mailboxNotes: [
        {
          id: `note-${Date.now()}`,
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
    dataStore.update((prev) => ({
      ...prev,
      coins: prev.coins + bonusCoins,
      exp: prev.exp + 20,
      checkins: prev.checkins.map((c) =>
        c.id === checkinId
          ? {
              ...c,
              review: {
                stamp,
                comment,
                bonusCoins,
                reviewedAt: new Date().toISOString(),
              },
            }
          : c
      ),
    }));
    void dataStore.sendDanmaku(
      'boy',
      `给你盖了一枚【${stamp}】印章 +${bonusCoins}🍓：${comment.slice(0, 22)}`,
      '🌸'
    );
  };

  const handleFulfillRedemption = (redemptionId: string, boyNote: string) => {
    dataStore.update((prev) => ({
      ...prev,
      redemptions: prev.redemptions.map((r) =>
        r.id === redemptionId ? { ...r, status: 'fulfilled', boyNote } : r
      ),
    }));
    void dataStore.sendDanmaku('boy', `你的奖励券已兑现啦：${boyNote}`, '🎁');
  };

  const handleUpdateSettings = (partial: Partial<AppState['settings']>) => {
    dataStore.update((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const handleToggleRewardEnabled = (rewardId: string) => {
    dataStore.update((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) =>
        r.id === rewardId ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  };

  const handleAddReward = (reward: Omit<RewardItem, 'id'>) => {
    dataStore.update((prev) => ({
      ...prev,
      rewards: [{ ...reward, id: `rw-custom-${Date.now()}` }, ...prev.rewards],
    }));
  };

  const handleUpdateChestContent = (chestId: string, title: string, content: string) => {
    dataStore.update((prev) => ({
      ...prev,
      chests: prev.chests.map((c) => (c.id === chestId ? { ...c, title, content } : c)),
    }));
  };

  // 未选角色时展示高颜值开屏入口
  if (!role) {
    return (
      <>
        <SakuraBackground disabled={state.settings.eyeCareMode} />
        <AuthGate settings={state.settings} syncMode={syncMode} onEnter={handleEnterRole} />
      </>
    );
  }

  const isGirl = role === 'girl';

  return (
    <div className="relative min-h-screen">
      <SakuraBackground disabled={state.settings.eyeCareMode} />
      <DanmakuOverlay
        bubbles={bubbles}
        boyName={state.settings.boyName}
        girlName={state.settings.girlName}
      />

      {/* 顶部温柔导航栏 */}
      <header className="sticky top-0 z-30 border-b-2 border-[#FFE0EC] bg-[#FFF5F8]/88 backdrop-blur-md">
        <div
          className={`mx-auto flex items-center justify-between px-4 py-2.5 ${
            isGirl ? 'max-w-md' : 'max-w-6xl'
          }`}
        >
          <div className="flex items-center gap-2">
            <img src="./bunny-icon.svg" alt="草莓兔" className="h-8 w-8 rounded-xl shadow-sm" />
            <div>
              <div className="font-cute text-base leading-tight text-[#5A3643]">
                {isGirl ? state.settings.siteTitle : `${state.settings.boyName} · 控制台`}
              </div>
              <div className="text-[10px] font-extrabold text-[#B58999]">
                {isGirl
                  ? `🌸 ${state.settings.girlName}手机版 · 2027高考冲刺`
                  : `🛡️ 正在实时同步 ${state.settings.girlName} 的学习动态`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSwitchRole}
              title="切换王木木端 / 陪伴官端"
              className="inline-flex items-center gap-1 rounded-full border border-[#FFD2E3] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#D93E74] hover:bg-[#FFF0F6]"
            >
              <ArrowLeftRight className="h-3 w-3" />
              {isGirl ? '陪伴官端' : '看木木手机版'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="返回开屏入口"
              className="rounded-full border border-[#FFE0EC] bg-white p-1.5 text-[#9A7281] hover:text-[#FF5C93]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 主内容区：不设 z-index 避免限制内部 fixed 弹窗层叠上下文 */}
      <main
        className={`relative mx-auto px-4 pt-4 ${
          isGirl ? 'pb-safe max-w-md' : 'max-w-6xl pb-10'
        }`}
      >
        {isGirl ? (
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
                onSendGirlDanmaku={(text, emoji) => void dataStore.sendDanmaku('girl', text, emoji)}
                onUpdateSettings={handleUpdateSettings}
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
            onUpdateBudgetLimit={(limit) => handleUpdateSettings({ monthlyBudgetLimit: limit })}
            onToggleRewardEnabled={handleToggleRewardEnabled}
            onAddReward={handleAddReward}
            onUpdateChestContent={handleUpdateChestContent}
          />
        )}
      </main>

      {/* 王木木手机端专属悬浮糖果底部 5 栏导航 */}
      {isGirl && (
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
