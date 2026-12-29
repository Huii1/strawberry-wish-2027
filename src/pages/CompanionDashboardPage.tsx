import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Gift,
  Heart,
  Link2,
  Mail,
  Plus,
  Send,
  Shield,
  Sparkles,
  Stamp,
  Timer,
  Wallet,
  Edit3,
  Clock,
  BookOpen,
  KeyRound,
  CalendarClock,
} from 'lucide-react';
import type {
  AppState,
  CheckinRecord,
  LimitPeriod,
  RewardCategory,
  RewardItem,
  SchedulePreviewOverride,
  StampType,
} from '../types';
import {
  calculateMonthlyBudget,
  formatDateKey,
  getGaokaoCountdown,
  getScheduleContext,
} from '../utils/scheduleEngine';
import { StrawberryBunny } from '../components/StrawberryBunny';

const QUICK_DANMAKU = [
  { emoji: '🧸', text: '专属陪伴官隔空摸了摸王木木的头～超棒的！' },
  { emoji: '✨', text: '认真刷题的王木木闪闪发光，我在电脑前陪着你哟！' },
  { emoji: '🧋', text: '累了就歇 5 分钟喝口水，周末回家给你点奶茶！' },
  { emoji: '🌙', text: '住校乖乖早点盖被子睡觉，明天继续加油🍓' },
];

const STAMPS: { value: StampType; emoji: string }[] = [
  { value: '小红花', emoji: '🌸' },
  { value: '满昏宝贝', emoji: '💯' },
  { value: '摸头抱抱', emoji: '🧸' },
  { value: '超级努力', emoji: '🔥' },
];

interface CompanionDashboardPageProps {
  state: AppState;
  syncMode: 'cloud' | 'local';
  onToggleAccompany: () => void;
  onSendDanmaku: (text: string, emoji: string) => void;
  onSendMailboxNote: (text: string) => void;
  onReviewCheckin: (checkinId: string, stamp: StampType, comment: string, bonusCoins: number) => void;
  onFulfillRedemption: (redemptionId: string, boyNote: string) => void;
  onUpdateSettings: (partial: Partial<AppState['settings']>) => void;
  onToggleRewardEnabled: (rewardId: string) => void;
  onAddReward: (reward: Omit<RewardItem, 'id'>) => void;
  onUpdateChestContent: (chestId: string, title: string, content: string) => void;
}

export function CompanionDashboardPage({
  state,
  syncMode,
  onToggleAccompany,
  onSendDanmaku,
  onSendMailboxNote,
  onReviewCheckin,
  onFulfillRedemption,
  onUpdateSettings,
  onToggleRewardEnabled,
  onAddReward,
  onUpdateChestContent,
}: CompanionDashboardPageProps) {
  const [now, setNow] = useState(() => new Date());
  const [danmakuInput, setDanmakuInput] = useState('');
  const [mailboxInput, setMailboxInput] = useState('');
  const [copiedTip, setCopiedTip] = useState('');

  // 批改打卡状态（按 checkinId 保存独立草稿）
  const [reviewFilter, setReviewFilter] = useState<'pending' | 'all'>('all');
  const [stampDrafts, setStampDrafts] = useState<Record<string, StampType>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [bonusDrafts, setBonusDrafts] = useState<Record<string, number>>({});

  // 核销备注
  const [fulfillNotes, setFulfillNotes] = useState<Record<string, string>>({});

  // 新增自定义奖品
  const [showAddReward, setShowAddReward] = useState(false);
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardDesc, setNewRewardDesc] = useState('');
  const [newRewardEmoji, setNewRewardEmoji] = useState('🍬');
  const [newRewardCategory, setNewRewardCategory] = useState<RewardCategory>('snack_treat');
  const [newRewardCoins, setNewRewardCoins] = useState(160);
  const [newRewardRmb, setNewRewardRmb] = useState(15);
  const [newRewardLimit, setNewRewardLimit] = useState<LimitPeriod>('weekly');

  // 宝箱编辑
  const [editingChestId, setEditingChestId] = useState<string | null>(null);
  const [chestTitleDraft, setChestTitleDraft] = useState('');
  const [chestContentDraft, setChestContentDraft] = useState('');

  // 登录暗号管理
  const [girlCodeDraft, setGirlCodeDraft] = useState(state.settings.girlPasscode);
  const [boyCodeDraft, setBoyCodeDraft] = useState(state.settings.boyPasscode);
  const [codeSavedTip, setCodeSavedTip] = useState('');

  useEffect(() => {
    setGirlCodeDraft(state.settings.girlPasscode);
    setBoyCodeDraft(state.settings.boyPasscode);
  }, [state.settings.girlPasscode, state.settings.boyPasscode]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const countdown = getGaokaoCountdown(now, state.settings.examDateIso);
  const schedule = getScheduleContext(now, state.settings.scheduleOverride);
  const budget = calculateMonthlyBudget(state.redemptions, state.settings.monthlyBudgetLimit, now);

  const liveRemainingSec =
    state.liveFocus.isFocusing && state.liveFocus.endsAt
      ? Math.max(0, Math.ceil((state.liveFocus.endsAt - now.getTime()) / 1000))
      : 0;
  const liveMm = String(Math.floor(liveRemainingSec / 60)).padStart(2, '0');
  const liveSs = String(liveRemainingSec % 60).padStart(2, '0');

  const todayKey = formatDateKey(now);
  const todayMinutes = state.focusLogs
    .filter((l) => l.dateKey === todayKey)
    .reduce((acc, l) => acc + l.durationMinutes, 0);
  const pendingReviews = state.checkins.filter((c) => !c.review);
  const pendingRedemptions = state.redemptions.filter((r) => r.status === 'pending');

  const visibleCheckins: CheckinRecord[] =
    reviewFilter === 'pending' ? pendingReviews : state.checkins;

  const copySiteUrl = async () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTip(`已复制官网网址！发给${state.settings.girlName}，凭登录暗号「${state.settings.girlPasscode}」进入🍓`);
    } catch {
      setCopiedTip(`请手动复制：${url}`);
    }
    window.setTimeout(() => setCopiedTip(''), 4500);
  };

  const handleSavePasscodes = () => {
    const g = girlCodeDraft.trim();
    const b = boyCodeDraft.trim();
    if (g.length < 4 || b.length < 4) {
      setCodeSavedTip('暗号至少需要 4 位字符哦～');
      return;
    }
    if (g === b) {
      setCodeSavedTip('木木暗号和陪伴官暗号不能相同哦，请区分设置！');
      return;
    }
    onUpdateSettings({ girlPasscode: g, boyPasscode: b });
    setCodeSavedTip('登录暗号已同步到云端！旧设备需要用新暗号重新验证🔐');
    window.setTimeout(() => setCodeSavedTip(''), 4000);
  };

  const handleReviewSubmit = (item: CheckinRecord) => {
    const stamp = stampDrafts[item.id] || '小红花';
    const bonus = bonusDrafts[item.id] ?? 15;
    const comment =
      commentDrafts[item.id]?.trim() ||
      `${state.settings.girlName}今天超级努力！盖一枚${stamp}，继续冲鸭🍓`;
    onReviewCheckin(item.id, stamp, comment, bonus);
  };

  const handleCreateReward = () => {
    if (!newRewardTitle.trim()) return;
    onAddReward({
      title: newRewardTitle.trim(),
      description: newRewardDesc.trim() || '专属陪伴官特别定制的惊喜奖励！',
      emoji: newRewardEmoji || '🎁',
      category: newRewardCategory,
      costCoins: Math.max(10, Number(newRewardCoins) || 50),
      estimatedRmb: Math.max(0, Number(newRewardRmb) || 0),
      limitPeriod: newRewardLimit,
      limitCount: newRewardLimit === 'none' ? 99 : 1,
      enabled: true,
    });
    setNewRewardTitle('');
    setNewRewardDesc('');
    setShowAddReward(false);
  };

  return (
    <div className="space-y-5">
      {copiedTip && (
        <div className="rounded-2xl border-2 border-[#72D8B5] bg-[#E9FBF3] px-4 py-2.5 text-center text-xs font-black text-[#177858] shadow-sm">
          {copiedTip}
        </div>
      )}

      {/* 顶部电脑宽屏实时状态大看板 */}
      <section className="card-kawaii p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-4">
            <StrawberryBunny
              mood={state.liveFocus.isFocusing ? 'studying' : 'shield'}
              size={92}
              className="shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FFE4EE] px-3 py-0.5 text-xs font-black text-[#D93E74]">
                  🛡️ {state.settings.boyName} · 电脑实时监控与陪伴大屏
                </span>
                <span className="rounded-full bg-[#FFF7D6] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9A580B]">
                  距 2027 高考 {countdown.days} 天
                </span>
                <span className="rounded-full bg-[#F3ECFF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#7C4DFF]">
                  {syncMode === 'cloud' ? '☁️ Supabase 云端实时同步' : '⚡ 本地跨窗口实时演示'}
                </span>
              </div>

              {/* 王木木此刻实时学习状态 */}
              <div className="mt-2">
                {state.liveFocus.isFocusing ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9FBF3] px-3 py-1 text-xs font-black text-[#177858]">
                      <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#22C55E]" />
                      {state.settings.girlName}正在专注「{state.liveFocus.subject}」
                    </span>
                    <span className="font-cute text-3xl tabular-nums text-[#FF5C93]">
                      {liveMm}:{liveSs}
                    </span>
                    <span className="text-xs font-bold text-[#9A7281]">
                      （预设 {state.liveFocus.durationMinutes} 分钟 · 切屏 {state.liveFocus.leaveCount} 次）
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-black text-[#5A3643]">
                      {state.settings.girlName}当前未开启番茄钟
                    </span>
                    <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-xs font-extrabold text-[#C94877]">
                      {schedule.badgeText}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 快捷顶部操作 */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleAccompany}
              className={`rounded-full border-2 px-4 py-2.5 text-xs font-black transition ${
                state.liveFocus.boyAccompanying
                  ? 'border-[#47C998] bg-[#E9FBF3] text-[#177858] shadow-[0_3px_0_#A6EBD0]'
                  : 'border-[#FFD2E3] bg-white text-[#8C6573]'
              }`}
            >
              {state.liveFocus.boyAccompanying ? '🟢 已亮起「我在陪你」' : '⚪ 点亮「我在陪你」'}
            </button>
            <button
              type="button"
              onClick={copySiteUrl}
              className="btn-kawaii px-4 py-2.5 text-xs"
            >
              <Link2 className="h-4 w-4" />
              复制官网网址（需暗号登录）
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 四格核心实时指标 */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3">
            <div className="text-[11px] font-extrabold text-[#9A7281]">今日累计专注</div>
            <div className="font-cute mt-0.5 text-2xl text-[#FF5C93]">{todayMinutes} 分钟</div>
          </div>
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3">
            <div className="text-[11px] font-extrabold text-[#9A7281]">连胜 / 当前经验</div>
            <div className="font-cute mt-0.5 text-2xl text-[#F59E0B]">
              {state.streakDays} 天 · {state.exp} EXP
            </div>
          </div>
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3">
            <div className="text-[11px] font-extrabold text-[#9A7281]">待盖小红花 / 待兑现券</div>
            <div className="font-cute mt-0.5 text-2xl text-[#8B5CF6]">
              {pendingReviews.length} 打卡 · {pendingRedemptions.length} 券
            </div>
          </div>
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3">
            <div className="text-[11px] font-extrabold text-[#9A7281]">本月基金估算支出</div>
            <div
              className={`font-cute mt-0.5 text-2xl ${
                budget.isOverLimit ? 'text-[#E11D48]' : 'text-[#177858]'
              }`}
            >
              ¥{budget.usedEstimatedRmb} / ¥{budget.budgetLimit}
            </div>
          </div>
        </div>
      </section>

      {/* 电脑宽屏两栏主工作区 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 左栏（5列）：实时弹幕/住校纸条 + 月度基金管家 & 核销台 */}
        <div className="space-y-5 lg:col-span-5">
          {/* 1. 温柔互动发射台 */}
          <section className="card-kawaii-soft p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
              <Heart className="h-4 w-4 fill-[#FF5C93] text-[#FF5C93]" />
              实时飘屏夸夸弹幕 & 住校小纸条
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
              点一下立刻飘过王木木手机顶部并触发草莓兔冒爱心，零压迫感超甜蜜！
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_DANMAKU.map((q) => (
                <button
                  key={q.text}
                  type="button"
                  onClick={() => onSendDanmaku(q.text, q.emoji)}
                  className="rounded-full border border-[#FFD2E3] bg-white px-3 py-1.5 text-[11px] font-bold text-[#6E4956] transition hover:border-[#FF5C93] hover:bg-[#FFF0F6]"
                >
                  {q.emoji} {q.text.slice(0, 14)}…
                </button>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={danmakuInput}
                onChange={(e) => setDanmakuInput(e.target.value)}
                placeholder="输入一句实时飘屏夸夸弹幕…"
                className="flex-1 rounded-full border-2 border-[#FFD2E3] bg-white px-3.5 py-2 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!danmakuInput.trim()) return;
                  onSendDanmaku(danmakuInput.trim(), '🍓');
                  setDanmakuInput('');
                }}
                className="btn-kawaii px-4 py-2 text-xs"
              >
                <Send className="h-3.5 w-3.5" /> 飘屏
              </button>
            </div>

            {/* 住校思念信箱投递 */}
            <div className="mt-4 border-t border-dashed border-[#FFE0EC] pt-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#5A3643]">
                <Mail className="h-3.5 w-3.5 text-[#FF5C93]" />
                塞进她的「住校能量信箱」（下晚自习拆信）
              </div>
              <textarea
                rows={2}
                value={mailboxInput}
                onChange={(e) => setMailboxInput(e.target.value)}
                placeholder="写一封给住校王木木的小纸条（比如：周五放学别着凉，到家拆我给你准备的惊喜）…"
                className="mt-2 w-full rounded-2xl border-2 border-[#FFD2E3] bg-white p-2.5 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!mailboxInput.trim()) return;
                  onSendMailboxNote(mailboxInput.trim());
                  setMailboxInput('');
                }}
                className="btn-kawaii-butter mt-2 w-full py-2 text-xs"
              >
                💌 投递进王木木的小信箱
              </button>
            </div>
          </section>

          {/* 2. 私密月度基金管家 (100-200元控预算) & 兑换券核销 */}
          <section className="card-kawaii p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
                <Wallet className="h-4 w-4 text-[#FF5C93]" />
                月度基金预算管家（仅陪伴官可见）
              </h2>
              <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[10px] font-black text-[#D93E74]">
                {budget.monthKey}
              </span>
            </div>

            {/* 预算滑块 100~200 */}
            <div className="mt-3 rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3">
              <div className="flex items-center justify-between text-xs font-black text-[#5A3643]">
                <span>本月实体盲盒基金上限</span>
                <span className="text-[#FF5C93]">¥{state.settings.monthlyBudgetLimit} / 月</span>
              </div>
              <input
                type="range"
                min={100}
                max={200}
                step={10}
                value={state.settings.monthlyBudgetLimit}
                onChange={(e) => onUpdateSettings({ monthlyBudgetLimit: Number(e.target.value) })}
                className="mt-2 w-full accent-[#FF5C93]"
              />
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#FFE4EE]">
                <div
                  style={{ width: `${budget.usagePercent}%` }}
                  className={`h-full rounded-full transition-all ${
                    budget.isOverLimit
                      ? 'bg-[#E11D48]'
                      : budget.isNearLimit
                        ? 'bg-[#F59E0B]'
                        : 'bg-gradient-to-r from-[#72D8B5] to-[#FF6B9D]'
                  }`}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] font-bold text-[#8C6573]">
                <span>已兑现 ¥{budget.fulfilledEstimatedRmb} · 待兑现 ¥{budget.pendingEstimatedRmb}</span>
                <span>剩余 ¥{budget.remainingRmb}</span>
              </div>
            </div>

            {/* 待核销与已核销兑换记录 */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-black text-[#5A3643]">
                  🎟️ 王木木的兑换申请 ({pendingRedemptions.length} 待兑现)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddReward((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFE4EE] px-2.5 py-1 text-[10px] font-black text-[#D93E74]"
                >
                  <Plus className="h-3 w-3" /> {showAddReward ? '收起' : '上架新奖品'}
                </button>
              </div>

              {showAddReward && (
                <div className="mb-3 space-y-2 rounded-2xl border-2 border-dashed border-[#FFB8D2] bg-[#FFF8FB] p-3 text-xs">
                  <div className="grid grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={newRewardEmoji}
                      onChange={(e) => setNewRewardEmoji(e.target.value)}
                      placeholder="Emoji"
                      className="rounded-xl border border-[#FFD2E3] bg-white px-2 py-1.5 text-center font-bold"
                    />
                    <input
                      type="text"
                      value={newRewardTitle}
                      onChange={(e) => setNewRewardTitle(e.target.value)}
                      placeholder="奖品名称（如：草莓大福外卖）"
                      className="col-span-3 rounded-xl border border-[#FFD2E3] bg-white px-3 py-1.5 font-bold"
                    />
                  </div>
                  <input
                    type="text"
                    value={newRewardDesc}
                    onChange={(e) => setNewRewardDesc(e.target.value)}
                    placeholder="简短甜蜜说明…"
                    className="w-full rounded-xl border border-[#FFD2E3] bg-white px-3 py-1.5 font-bold"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={newRewardCoins}
                      onChange={(e) => setNewRewardCoins(Number(e.target.value))}
                      placeholder="草莓币"
                      className="rounded-xl border border-[#FFD2E3] bg-white px-2.5 py-1.5 font-bold"
                    />
                    <input
                      type="number"
                      value={newRewardRmb}
                      onChange={(e) => setNewRewardRmb(Number(e.target.value))}
                      placeholder="估算¥"
                      className="rounded-xl border border-[#FFD2E3] bg-white px-2.5 py-1.5 font-bold"
                    />
                    <select
                      value={newRewardLimit}
                      onChange={(e) => setNewRewardLimit(e.target.value as LimitPeriod)}
                      className="rounded-xl border border-[#FFD2E3] bg-white px-2 py-1.5 font-bold"
                    >
                      <option value="none">不限次</option>
                      <option value="weekly">周限1次</option>
                      <option value="monthly">月限1次</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={newRewardCategory}
                      onChange={(e) => setNewRewardCategory(e.target.value as RewardCategory)}
                      className="rounded-xl border border-[#FFD2E3] bg-white px-2.5 py-1.5 font-bold"
                    >
                      <option value="free_love">甜蜜心动特权 (¥0)</option>
                      <option value="snack_treat">馋嘴投喂小食</option>
                      <option value="monthly_boss">月度星光大赏</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleCreateReward}
                      className="btn-kawaii px-4 py-1.5 text-xs"
                    >
                      确认上架
                    </button>
                  </div>
                </div>
              )}

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {state.redemptions.length === 0 ? (
                  <p className="rounded-2xl bg-[#FFF9FB] py-5 text-center text-xs font-bold text-[#9A7281]">
                    王木木还没有兑换奖品，她一兑换或抽中扭蛋，这里会立刻提醒你核销！
                  </p>
                ) : (
                  state.redemptions.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-[#5A3643]">
                          {r.rewardEmoji} {r.rewardTitle}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-[#D93E74]">
                          估算 ¥{r.estimatedRmb}
                        </span>
                      </div>
                      {r.status === 'pending' ? (
                        <div className="mt-2 flex gap-1.5">
                          <input
                            type="text"
                            value={fulfillNotes[r.id] || ''}
                            onChange={(e) =>
                              setFulfillNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            placeholder="写一句兑现备注（如：美团已下单薯片！）"
                            className="flex-1 rounded-full border border-[#FFD2E3] bg-white px-3 py-1 text-[11px] font-bold outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onFulfillRedemption(
                                r.id,
                                fulfillNotes[r.id]?.trim() || '专属陪伴官已开心为你兑现啦🍓'
                              )
                            }
                            className="btn-kawaii px-3 py-1 text-[11px]"
                          >
                            确认兑现
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#177858]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> 已兑现：{r.boyNote}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* 快捷开关现有实体奖品上下架 */}
              <details className="mt-3 rounded-2xl border border-[#FFE4EE] bg-[#FFFBFD] p-2.5 text-xs">
                <summary className="cursor-pointer font-black text-[#8C6573]">
                  管理全部商城奖品上下架 ({state.rewards.length})
                </summary>
                <div className="mt-2 space-y-1.5">
                  {state.rewards.map((rw) => (
                    <div key={rw.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-bold text-[#5A3643]">
                        {rw.emoji} {rw.title}（{rw.costCoins}🍓 / ¥{rw.estimatedRmb}）
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleRewardEnabled(rw.id)}
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                          rw.enabled ? 'bg-[#E9FBF3] text-[#177858]' : 'bg-[#F3E6EC] text-[#9A7281]'
                        }`}
                      >
                        {rw.enabled ? '已上架' : '已下架'}
                      </button>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          </section>
        </div>

        {/* 右栏（7列）：小红花批改台 + 情书宝箱编辑 + 专注日志 */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. 打卡拍立得小红花批改台 */}
          <section className="card-kawaii p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 font-cute text-lg text-[#5A3643]">
                <Stamp className="h-5 w-5 text-[#FF5C93]" />
                {state.settings.girlName}的学习打卡批改台
              </h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setReviewFilter('pending')}
                  className={`rounded-full px-3 py-1 text-xs font-black ${
                    reviewFilter === 'pending'
                      ? 'bg-[#FF5C93] text-white'
                      : 'bg-[#FFF0F6] text-[#8C6573]'
                  }`}
                >
                  待盖章 ({pendingReviews.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('all')}
                  className={`rounded-full px-3 py-1 text-xs font-black ${
                    reviewFilter === 'all'
                      ? 'bg-[#FF5C93] text-white'
                      : 'bg-[#FFF0F6] text-[#8C6573]'
                  }`}
                >
                  全部 ({state.checkins.length})
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-4">
              {visibleCheckins.length === 0 ? (
                <div className="rounded-2xl bg-[#FFF9FB] py-10 text-center text-xs font-bold text-[#9A7281]">
                  <Sparkles className="mx-auto mb-2 h-7 w-7 text-[#FF9EBB]" />
                  太棒了，当前没有待批改的打卡啦！
                </div>
              ) : (
                visibleCheckins.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border-2 border-[#FFE0EC] bg-[#FFFBFD] p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row">
                      {item.photoDataUrl && (
                        <img
                          src={item.photoDataUrl}
                          alt="王木木打卡照片"
                          className="h-44 w-full shrink-0 rounded-xl border border-[#FFE0EC] object-cover sm:w-44"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                          <span className="rounded-full bg-[#FFE4EE] px-2.5 py-0.5 text-[#D93E74]">
                            #{item.subject}
                          </span>
                          <span className="rounded-full bg-[#FFF4D6] px-2.5 py-0.5 text-[#9A580B]">
                            #{item.tag}
                          </span>
                          <span className="rounded-full bg-[#F3ECFF] px-2.5 py-0.5 text-[#7C4DFF]">
                            {item.mood}
                          </span>
                          <span className="ml-auto text-[#B58999]">{item.dateKey}</span>
                        </div>

                        <p className="mt-2 text-sm font-bold text-[#5A3643]">{item.note}</p>

                        {item.review ? (
                          <div className="mt-3 rounded-xl border border-[#CBEFE2] bg-[#E9FBF3] p-2.5 text-xs font-bold text-[#177858]">
                            ✓ 已盖章【{item.review.stamp}】并打赏 +{item.review.bonusCoins} 🍓：
                            {item.review.comment}
                          </div>
                        ) : (
                          <div className="mt-3 space-y-2 rounded-xl border border-[#FFD8E7] bg-[#FFF5F9] p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {STAMPS.map((st) => (
                                <button
                                  key={st.value}
                                  type="button"
                                  onClick={() =>
                                    setStampDrafts((prev) => ({ ...prev, [item.id]: st.value }))
                                  }
                                  className={`rounded-full px-2.5 py-1 text-[11px] font-black transition ${
                                    (stampDrafts[item.id] || '小红花') === st.value
                                      ? 'bg-[#FF5C93] text-white'
                                      : 'bg-white text-[#7A5260]'
                                  }`}
                                >
                                  {st.emoji} {st.value}
                                </button>
                              ))}
                              <select
                                value={bonusDrafts[item.id] ?? 15}
                                onChange={(e) =>
                                  setBonusDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: Number(e.target.value),
                                  }))
                                }
                                className="ml-auto rounded-full border border-[#FFD2E3] bg-white px-2.5 py-1 text-[11px] font-black text-[#D93E74]"
                              >
                                <option value={10}>+10 🍓</option>
                                <option value={15}>+15 🍓</option>
                                <option value={20}>+20 🍓</option>
                              </select>
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={commentDrafts[item.id] || ''}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                placeholder="写一句夸夸评语同步到她的拍立得下方…"
                                className="flex-1 rounded-full border border-[#FFD2E3] bg-white px-3.5 py-1.5 text-xs font-bold outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleReviewSubmit(item)}
                                className="btn-kawaii px-4 py-1.5 text-xs"
                              >
                                盖章发币
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 2. 闯关情书宝箱编辑 + 最近专注日志 */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* 沿途情书宝箱自定义 */}
            <section className="card-kawaii-soft p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
                <Gift className="h-4 w-4 text-[#FF5C93]" />
                地图情书宝箱内容编辑
              </h3>
              <p className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
                提前写好藏在 5 个关卡里的浪漫情书，她一闯到就能拆封！
              </p>
              <div className="mt-3 space-y-2">
                {state.chests.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-[#FFE0EC] bg-white p-2.5 text-xs">
                    {editingChestId === c.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={chestTitleDraft}
                          onChange={(e) => setChestTitleDraft(e.target.value)}
                          className="w-full rounded-xl border border-[#FFD2E3] px-2.5 py-1 font-bold"
                        />
                        <textarea
                          rows={3}
                          value={chestContentDraft}
                          onChange={(e) => setChestContentDraft(e.target.value)}
                          className="w-full rounded-xl border border-[#FFD2E3] p-2 font-semibold"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingChestId(null)}
                            className="rounded-full bg-[#F5EAEF] px-3 py-1 text-[11px] font-bold text-[#8C6573]"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateChestContent(c.id, chestTitleDraft, chestContentDraft);
                              setEditingChestId(null);
                            }}
                            className="btn-kawaii px-3 py-1 text-[11px]"
                          >
                            保存情书
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-black text-[#5A3643]">{c.title}</div>
                          <div className="text-[10px] font-bold text-[#9A7281]">
                            解锁需 {c.requiredExp} EXP · {c.opened ? '木木已拆封💗' : '等待解锁'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChestId(c.id);
                            setChestTitleDraft(c.title);
                            setChestContentDraft(c.content);
                          }}
                          className="shrink-0 rounded-full bg-[#FFF0F6] p-1.5 text-[#D93E74]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* 最近番茄专注时间轴 */}
            <section className="card-kawaii-soft p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
                <Timer className="h-4 w-4 text-[#FF5C93]" />
                {state.settings.girlName}的近期专注日志
              </h3>
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                {state.focusLogs.length === 0 ? (
                  <p className="py-6 text-center text-xs font-bold text-[#9A7281]">
                    暂无专注记录
                  </p>
                ) : (
                  state.focusLogs.slice(0, 12).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-xl border border-[#FFE4EE] bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 text-[#FF7CAB]" />
                        <div>
                          <div className="font-black text-[#5A3643]">
                            {log.subject} · {log.durationMinutes}分钟
                          </div>
                          <div className="flex items-center gap-1 text-[10px] font-bold text-[#9A7281]">
                            <Clock className="h-3 w-3" />
                            {new Date(log.completedAt).toLocaleString('zh-CN', {
                              month: 'numeric',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {log.leaveCount > 0 && ` · 切屏${log.leaveCount}次`}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-full bg-[#FFF7D6] px-2 py-0.5 text-[10px] font-black text-[#9A580B]">
                        +{log.coinsEarned}🍓
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-[#FFF0F6] px-3 py-2 text-[11px] font-bold text-[#8C6573]">
                <Shield className="h-4 w-4 shrink-0 text-[#FF5C93]" />
                <span>
                  作息提示：周一~周四住校自动开护盾；周五 16:00 ~ 周日 15:00 自动切周末冲刺副本。
                </span>
              </div>
            </section>
          </div>

          {/* 3. 安全暗号管理 & 作息演示控制（仅陪伴官可见） */}
          <section className="card-kawaii-soft p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
                  <KeyRound className="h-4 w-4 text-[#FF5C93]" />
                  官网登录暗号管理（仅陪伴官可改）
                </h3>
                <p className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
                  修改后实时同步云端，所有设备都需要用新暗号才能进入小屋。
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-black text-[#8C6573]">
                      {state.settings.girlName}登录暗号
                    </label>
                    <input
                      type="text"
                      value={girlCodeDraft}
                      onChange={(e) => setGirlCodeDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#FFD2E3] bg-white px-3 py-1.5 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-[#8C6573]">
                      {state.settings.boyName}登录暗号
                    </label>
                    <input
                      type="text"
                      value={boyCodeDraft}
                      onChange={(e) => setBoyCodeDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#FFD2E3] bg-white px-3 py-1.5 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSavePasscodes}
                    className="btn-kawaii px-4 py-1.5 text-xs"
                  >
                    保存新暗号
                  </button>
                  {codeSavedTip && (
                    <span className="text-[11px] font-bold text-[#D93E74]">{codeSavedTip}</span>
                  )}
                </div>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
                  <CalendarClock className="h-4 w-4 text-[#FF5C93]" />
                  住校 / 周末作息展示模式
                </h3>
                <p className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
                  平时请保持「自动按实际时间」，仅在调试预览界面时临时切换。
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { v: 'auto', label: '自动按实际时间' },
                      { v: 'boarding_night', label: '预览住校晚间' },
                      { v: 'weekend_sprint', label: '预览周末副本' },
                    ] as { v: SchedulePreviewOverride; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => onUpdateSettings({ scheduleOverride: opt.v })}
                      className={`rounded-xl border py-2 text-[11px] font-extrabold transition ${
                        state.settings.scheduleOverride === opt.v
                          ? 'border-[#FF5C93] bg-[#FFF0F6] text-[#D93E74]'
                          : 'border-[#FFE4EE] bg-white text-[#8C6573]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
