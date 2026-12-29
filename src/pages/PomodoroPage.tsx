import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Play, Square, Volume2, VolumeX, Sparkles, Camera, ShieldCheck } from 'lucide-react';
import type { AppState, SubjectName } from '../types';
import { formatDateKey, getPomodoroRewards } from '../utils/scheduleEngine';
import { getDailyQuotaSnapshot } from '../utils/antiCheat';
import { StrawberryBunny } from '../components/StrawberryBunny';
import { whiteNoiseEngine, type NoiseType } from '../utils/whiteNoise';

const PRESETS = [
  { minutes: 8, label: '8分破冰', desc: '治不想开始', emoji: '⚡', coins: 6 },
  { minutes: 25, label: '25分背诵', desc: '经典节奏', emoji: '📖', coins: 15 },
  { minutes: 45, label: '45分单科', desc: '模拟堂课', emoji: '🔥', coins: 30 },
  { minutes: 90, label: '90分套卷', desc: '全真冲刺', emoji: '👑', coins: 65 },
];

const SUBJECTS: SubjectName[] = ['数学', '语文', '英语', '物理', '化学', '生物', '政治', '历史', '地理', '综合'];

const NOISE_OPTIONS: { type: NoiseType; label: string; emoji: string }[] = [
  { type: 'off', label: '静音', emoji: '🔇' },
  { type: 'rain', label: '细雨', emoji: '🌧️' },
  { type: 'warm', label: '暖风', emoji: '☕' },
  { type: 'ocean', label: '海浪', emoji: '🌊' },
];

interface PomodoroPageProps {
  state: AppState;
  onStartFocus: (subject: SubjectName, minutes: number) => void;
  onStopFocus: () => void;
  onLeaveScreen: () => void;
  onCompleteFocus: (monotonicElapsedMs?: number) => {
    settled: boolean;
    coins: number;
    exp: number;
    cappedByDailyLimit: boolean;
    reason?: string;
  };
  onGoCheckin: () => void;
}

export function PomodoroPage({
  state,
  onStartFocus,
  onStopFocus,
  onLeaveScreen,
  onCompleteFocus,
  onGoCheckin,
}: PomodoroPageProps) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectName>(state.liveFocus.subject || '数学');
  const [selectedMinutes, setSelectedMinutes] = useState<number>(state.liveFocus.durationMinutes || 25);
  const [noise, setNoise] = useState<NoiseType>(() => whiteNoiseEngine.getCurrent());
  const [remainingSec, setRemainingSec] = useState<number>(selectedMinutes * 60);
  const [gentleTip, setGentleTip] = useState<string | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [justFinished, setJustFinished] = useState<{
    coins: number;
    exp: number;
    cappedByDailyLimit: boolean;
  } | null>(null);
  const completedSessionRef = useRef<string | null>(null);
  const monotonicStartRef = useRef<number | null>(null);

  const isFocusing = state.liveFocus.isFocusing;
  const endsAt = state.liveFocus.endsAt;
  const activeSessionId = state.liveFocus.sessionId || (endsAt ? String(endsAt) : null);

  // 页面卸载时若未处于专注中则自动停止白噪音，避免幽灵背景音
  useEffect(() => {
    return () => {
      if (!state.liveFocus.isFocusing) {
        whiteNoiseEngine.stop();
      }
    };
  }, [state.liveFocus.isFocusing]);

  // 同步倒计时跳动（仅真实倒计时自然归零后触发结算，叠加单调时钟防拨表）
  useEffect(() => {
    if (!isFocusing || !endsAt) {
      setRemainingSec(selectedMinutes * 60);
      setConfirmStop(false);
      monotonicStartRef.current = null;
      return;
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(left);
      if (left === 0 && activeSessionId && completedSessionRef.current !== activeSessionId) {
        completedSessionRef.current = activeSessionId;
        whiteNoiseEngine.stop();
        setNoise('off');
        const monoElapsed =
          monotonicStartRef.current !== null
            ? performance.now() - monotonicStartRef.current
            : undefined;
        const res = onCompleteFocus(monoElapsed);
        if (res.settled) {
          setJustFinished({
            coins: res.coins,
            exp: res.exp,
            cappedByDailyLimit: res.cappedByDailyLimit,
          });
          void confetti({
            particleCount: 85,
            spread: 75,
            origin: { y: 0.55 },
            colors: ['#FF5C93', '#FF9EBB', '#FFE17D', '#72D8B5'],
          });
        } else if (res.reason) {
          setGentleTip(res.reason);
          window.setTimeout(() => setGentleTip(null), 6000);
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocusing, endsAt, activeSessionId, selectedMinutes]);

  // 切屏温柔提醒（不扣分、不严厉责备）
  useEffect(() => {
    if (!isFocusing) return;
    const onVisibility = () => {
      if (document.hidden) {
        onLeaveScreen();
      } else {
        setGentleTip('木木回来啦～别走神哟，专属陪伴官和草莓兔都在等你呢🍓');
        window.setTimeout(() => setGentleTip(null), 5000);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isFocusing, onLeaveScreen]);

  const handleNoiseSelect = (type: NoiseType) => {
    setNoise(type);
    whiteNoiseEngine.start(type);
  };

  const handleConfirmStop = () => {
    whiteNoiseEngine.stop();
    setNoise('off');
    setConfirmStop(false);
    onStopFocus();
  };

  const totalSec = (isFocusing ? state.liveFocus.durationMinutes : selectedMinutes) * 60;
  const safeRemainingSec = Math.min(totalSec, remainingSec);
  const elapsedRatio = totalSec > 0 ? (totalSec - safeRemainingSec) / totalSec : 0;
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const ss = String(remainingSec % 60).padStart(2, '0');
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.min(1, Math.max(0, elapsedRatio)));

  const todayKey = formatDateKey(new Date());
  const todayMinutes = state.focusLogs
    .filter((l) => l.dateKey === todayKey)
    .reduce((acc, l) => acc + l.durationMinutes, 0);
  const quota = getDailyQuotaSnapshot(state);

  return (
    <div className="space-y-4">
      {/* 顶部陪伴官实时状态条 */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#FFD2E3] bg-white/90 px-3.5 py-2.5 shadow-sm">
        <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-[#5A3643]">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              state.liveFocus.boyAccompanying ? 'animate-pulse bg-[#47C998]' : 'bg-[#D8B8C4]'
            }`}
          />
          <span className="truncate">
            {state.liveFocus.boyAccompanying
              ? `${state.settings.boyName}正在实时陪你学习 💗`
              : `${state.settings.boyName}会在电脑端同步看到你的番茄钟`}
          </span>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[11px] font-black text-[#FF5C93]">
          今日 {todayMinutes} 分钟
        </span>
      </div>

      {/* 主番茄表盘卡片 */}
      <section className="card-kawaii flex flex-col items-center p-5 text-center">
        {gentleTip && (
          <div className="mb-3 w-full rounded-2xl border border-[#FFE0A3] bg-[#FFF8DC] px-3 py-2 text-xs font-extrabold text-[#9A580B]">
            🐰 {gentleTip}
          </div>
        )}

        {/* 环形表盘 + 草莓兔 */}
        <div className="relative flex h-56 w-56 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 210 210">
            <circle cx="105" cy="105" r={radius} stroke="#FFE4EE" strokeWidth="14" fill="#FFFBFD" />
            <circle
              cx="105"
              cy="105"
              r={radius}
              stroke="url(#pomoGrad)"
              strokeWidth="14"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500"
            />
            <defs>
              <linearGradient id="pomoGrad" x1="0" y1="0" x2="210" y2="210">
                <stop offset="0%" stopColor="#FF8FB5" />
                <stop offset="55%" stopColor="#FF5C93" />
                <stop offset="100%" stopColor="#FFE17D" />
              </linearGradient>
            </defs>
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <StrawberryBunny
              mood={justFinished ? 'cheering' : isFocusing ? 'studying' : 'happy'}
              size={84}
            />
            <div className="font-cute mt-1 text-3xl tabular-nums text-[#5A3643]">
              {mm}:{ss}
            </div>
            <div className="text-[11px] font-extrabold text-[#D93E74]">
              {isFocusing ? `正在专注 · ${state.liveFocus.subject}` : `准备冲刺 · ${selectedSubject}`}
            </div>
          </div>
        </div>

        {/* 专注控制按钮（移除提前结算，严守真实专注） */}
        <div className="mt-4 flex w-full flex-col gap-2.5">
          {!isFocusing ? (
            <button
              type="button"
              onClick={() => {
                setJustFinished(null);
                monotonicStartRef.current = performance.now();
                onStartFocus(selectedSubject, selectedMinutes);
              }}
              className="btn-kawaii w-full py-3.5 text-base"
            >
              <Play className="h-5 w-5 fill-white" />
              开始 {selectedMinutes} 分钟专注（+{getPomodoroRewards(selectedMinutes).coins} 草莓币）
            </button>
          ) : !confirmStop ? (
            <div className="space-y-2">
              <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#FFE0EC] bg-[#FFF8FB] px-3 py-2 text-[11px] font-bold text-[#8C6573]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#FF5C93]" />
                倒计时自然跑完后自动撒花入账草莓币，加油坚持住呀🍓
              </div>
              <button
                type="button"
                onClick={() => setConfirmStop(true)}
                className="btn-kawaii-cream w-full py-3 text-xs"
              >
                <Square className="h-4 w-4 text-[#FF5C93]" />
                中途放弃本轮（不发放草莓币）
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-[#FFD2E3] bg-[#FFF5F9] p-3 text-center">
              <p className="text-xs font-black text-[#5A3643]">
                真的要提前停下吗？现在退出本轮不会拿到草莓币哦🥺
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmStop(false)}
                  className="btn-kawaii flex-1 py-2 text-xs"
                >
                  继续坚持冲完！
                </button>
                <button
                  type="button"
                  onClick={handleConfirmStop}
                  className="btn-kawaii-cream flex-1 py-2 text-xs"
                >
                  确认歇一会
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 温柔元气鼓励提示（不在女友端暴露生硬数字上限） */}
        <div className="mt-3 text-[11px] font-bold text-[#9A7281]">
          {quota.focusCoinRemaining === 0
            ? '今天学得超级努力，草莓币小罐子装满啦！继续学习依然记入专注战报哟🍓'
            : '每一次踏实专注，草莓兔都会为你点亮星光经验值✨'}
        </div>

        {/* 完成庆祝卡 */}
        {justFinished && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-4 w-full rounded-2xl border-2 border-[#FFD2E3] bg-gradient-to-r from-[#FFF0F6] to-[#FFF9DC] p-3.5 text-center"
          >
            <div className="flex items-center justify-center gap-1 text-sm font-black text-[#FF5C93]">
              <Sparkles className="h-4 w-4" />
              太棒啦！{state.settings.girlName}完成一次真实专注！
            </div>
            <p className="mt-1 text-xs font-bold text-[#6E4956]">
              入账 <strong>+{justFinished.coins} 草莓币</strong> · <strong>+{justFinished.exp} 经验值</strong>
              {justFinished.cappedByDailyLimit && '（今日草莓币小罐子已装满，明天继续攒哟）'}
            </p>
            <button
              type="button"
              onClick={onGoCheckin}
              className="btn-kawaii mt-2.5 px-5 py-2 text-xs"
            >
              <Camera className="h-3.5 w-3.5" />
              顺手拍张草稿纸打卡找陪伴官盖小红花！
            </button>
          </motion.div>
        )}
      </section>

      {/* 多挡位高三节奏选择 */}
      <section className="card-kawaii-soft p-4">
        <h3 className="mb-2.5 text-xs font-black text-[#5A3643]">⏱️ 选择高三专属番茄挡位</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {PRESETS.map((p) => {
            const active = selectedMinutes === p.minutes;
            return (
              <button
                key={p.minutes}
                type="button"
                disabled={isFocusing}
                onClick={() => setSelectedMinutes(p.minutes)}
                className={`rounded-2xl border-2 p-3 text-left transition ${
                  active
                    ? 'border-[#FF5C93] bg-[#FFF0F6] shadow-[0_3px_0_#FF9EBF]'
                    : 'border-[#FFE0EC] bg-white hover:border-[#FFB8D2]'
                } ${isFocusing ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="whitespace-nowrap text-[13px] font-black text-[#5A3643]">
                    {p.emoji} {p.label}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#FFF7D6] px-2 py-0.5 text-[10px] font-black text-[#9A580B]">
                    +{p.coins}🍓
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">{p.desc}</div>
              </button>
            );
          })}
        </div>

        {/* 学科胶囊 */}
        <h3 className="mb-2 mt-4 text-xs font-black text-[#5A3643]">📚 本次冲刺科目</h3>
        <div className="flex flex-wrap gap-1.5">
          {SUBJECTS.map((sub) => (
            <button
              key={sub}
              type="button"
              disabled={isFocusing}
              onClick={() => setSelectedSubject(sub)}
              className={`rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                selectedSubject === sub
                  ? 'border-[#FF5C93] bg-[#FF5C93] text-white'
                  : 'border-[#FFD9E7] bg-white text-[#6D4754]'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>

        {/* 零流量助学白噪音 */}
        <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#FFE0EC] pt-3">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#5A3643]">
            {noise === 'off' ? (
              <VolumeX className="h-4 w-4 text-[#B58999]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#FF5C93]" />
            )}
            助学白噪音
          </div>
          <div className="flex gap-1.5">
            {NOISE_OPTIONS.map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => handleNoiseSelect(opt.type)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                  noise === opt.type
                    ? 'border-[#FF5C93] bg-[#FFE4EE] text-[#D93E74]'
                    : 'border-[#FFE4EE] bg-white text-[#8C6573]'
                }`}
              >
                {opt.emoji} {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
