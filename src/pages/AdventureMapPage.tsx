import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Flame,
  Gift,
  Lock,
  MailOpen,
  Shield,
  Sparkles,
  Timer,
  Camera,
  X,
  CheckCircle2,
} from 'lucide-react';
import type { AppState, LoveLetterChest } from '../types';
import {
  ADVENTURE_STAGES,
  getAdventureProgress,
  getGaokaoCountdown,
  getScheduleContext,
} from '../utils/scheduleEngine';
import { StrawberryBunny } from '../components/StrawberryBunny';

interface AdventureMapPageProps {
  state: AppState;
  bunnyOverrideMood: 'loved' | null;
  onNavigate: (tab: 'map' | 'pomodoro' | 'checkin' | 'shop' | 'mailbox') => void;
  onOpenChest: (chestId: string) => void;
  onMarkNotesRead: () => void;
}

export function AdventureMapPage({
  state,
  bunnyOverrideMood,
  onNavigate,
  onOpenChest,
  onMarkNotesRead,
}: AdventureMapPageProps) {
  const [now, setNow] = useState(() => new Date());
  const [readingChest, setReadingChest] = useState<LoveLetterChest | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const countdown = getGaokaoCountdown(now, state.settings.examDateIso);
  const schedule = getScheduleContext(now, state.settings.scheduleOverride);
  const progress = getAdventureProgress(state.exp);
  const unreadBoyNotes = state.mailboxNotes.filter((n) => n.sender === 'boy' && !n.read);

  const bunnyMood =
    bunnyOverrideMood ||
    (state.liveFocus.isFocusing
      ? 'studying'
      : schedule.isNightCheckinWindow
        ? 'sleepy'
        : schedule.mode === 'boarding'
          ? 'shield'
          : 'happy');

  const bunnySpeech = state.liveFocus.isFocusing
    ? `正在专注「${state.liveFocus.subject}」，木木超棒的！`
    : schedule.mode === 'boarding'
      ? schedule.isNightCheckinWindow
        ? '下晚自习啦～30秒晚安打卡完就乖乖睡觉哟🌙'
        : '住校连胜护盾开启中！安心听课不扣分🛡️'
      : '周末草莓冲刺开启！先跑个8分钟破冰番茄吧🍓';

  const handleChestClick = (chest: LoveLetterChest) => {
    if (state.exp < chest.requiredExp) return;
    if (!chest.opened) {
      onOpenChest(chest.id);
      void confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.65 },
        colors: ['#FF6B9D', '#FFB3CE', '#FFE17D', '#FFFFFF'],
      });
    }
    setReadingChest(chest);
  };

  return (
    <div className="space-y-4">
      {/* 1. 2027 高考倒计时奶油主看板 */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="card-kawaii relative overflow-hidden p-4"
      >
        <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#FFE0EC]/70 blur-xl" />
        <div className="relative z-10">
          {/* 顶部状态胶囊条 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE4EE] px-3 py-1 text-[11px] font-extrabold text-[#D93E74]">
              {schedule.shieldActive ? <Shield className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              {schedule.badgeText}
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FFE0A3] bg-[#FFF8DC] px-2.5 py-1 text-xs font-black text-[#A66A12]">
                🍓 {state.coins}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FFD1E2] bg-[#FFF0F6] px-2.5 py-1 text-xs font-black text-[#D93E74]">
                <Flame className="h-3.5 w-3.5 fill-[#FF6B9D] text-[#FF6B9D]" /> {state.streakDays}天
              </span>
            </div>
          </div>

          {/* 倒计时核心区 + 草莓兔 */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex-1">
              <div className="text-xs font-extrabold text-[#9A7281]">
                距离 2027 年高考 · {state.settings.targetCollege}
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-cute text-5xl leading-none text-[#FF5C93] drop-shadow-[0_3px_0_#FFD2E3]">
                  {countdown.days}
                </span>
                <span className="text-sm font-black text-[#5A3643]">天</span>
                <span className="ml-1 rounded-xl bg-[#FFF0F6] px-2 py-0.5 text-xs font-extrabold tabular-nums text-[#C94877]">
                  {String(countdown.hours).padStart(2, '0')}:
                  {String(countdown.minutes).padStart(2, '0')}:
                  {String(countdown.seconds).padStart(2, '0')}
                </span>
              </div>

              {/* 冲刺进度条 */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#9A7281]">
                  <span>
                    {progress.currentStage.emoji} {progress.currentStage.name}
                  </span>
                  <span>经验 {state.exp} EXP</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full border border-[#FFD2E3] bg-[#FFF0F6] p-0.5">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(8, progress.overallPercent)}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#FF8EB5] via-[#FF5C93] to-[#FFE17D]"
                  />
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <StrawberryBunny mood={bunnyMood} size={96} />
            </div>
          </div>

          {/* 草莓兔气泡贴心话 */}
          <div className="mt-2.5 rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] px-3 py-2 text-xs font-bold text-[#7A5260]">
            🐰 草莓兔说：{bunnySpeech}
          </div>
        </div>
      </motion.section>

      {/* 2. 住校/周末动态作息任务卡 + 陪伴官未读信封 */}
      <section className="card-kawaii-soft p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-[#5A3643]">{schedule.phaseTitle}</h2>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-[#8C6573]">
              {schedule.phaseSubtitle}
            </p>
          </div>
          {state.liveFocus.boyAccompanying && (
            <span className="shrink-0 rounded-full bg-[#E9FBF3] px-2.5 py-1 text-[10px] font-extrabold text-[#1D8A65]">
              🟢 陪伴官在线
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {schedule.mode === 'boarding' ? (
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="btn-kawaii py-2.5 text-xs"
            >
              <Camera className="h-4 w-4" />
              30秒晚安轻打卡
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('pomodoro')}
              className="btn-kawaii py-2.5 text-xs"
            >
              <Timer className="h-4 w-4" />
              开启番茄冲刺
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowNoteModal(true);
              onMarkNotesRead();
            }}
            className="btn-kawaii-butter relative py-2.5 text-xs"
          >
            <MailOpen className="h-4 w-4" />
            拆陪伴官小纸条
            {unreadBoyNotes.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF4D88] px-1 text-[10px] font-black text-white shadow">
                {unreadBoyNotes.length}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* 3. 2027 高考五大梦幻粉色冒险闯关地图 */}
      <section className="card-kawaii p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-cute text-lg text-[#5A3643]">✨ 2027 高考粉色闯关地图</h2>
            <p className="text-[11px] font-bold text-[#9A7281]">
              攒经验推进小兔前进，沿途解锁专属陪伴官偷偷藏好的情书宝箱！
            </p>
          </div>
          <span className="rounded-full bg-[#FFF0F6] px-2.5 py-1 text-[11px] font-black text-[#FF5C93]">
            {progress.overallPercent}%
          </span>
        </div>

        <div className="relative space-y-3 py-1">
          {/* 蜿蜒粉色虚线连接脊柱 */}
          <div
            aria-hidden="true"
            className="absolute bottom-6 left-7 top-6 w-1 rounded-full border-l-2 border-dashed border-[#FFB8D2]"
          />

          {ADVENTURE_STAGES.map((stage) => {
            const unlocked = state.exp >= stage.minExp;
            const isCurrent = progress.currentStage.index === stage.index;
            const stageChest = state.chests.find((c) => c.stageIndex === stage.index);
            const chestUnlockable = Boolean(stageChest && state.exp >= stageChest.requiredExp);

            return (
              <div key={stage.index} className="relative pl-14">
                {/* 关卡圆点节点 */}
                <div
                  className={`absolute left-2.5 top-3.5 flex h-10 w-10 items-center justify-center rounded-full border-2 text-lg shadow-sm transition-all ${
                    isCurrent
                      ? 'scale-110 border-[#FF5C93] bg-[#FF5C93] text-white shadow-[0_0_0_5px_rgba(255,92,147,0.2)]'
                      : unlocked
                        ? 'border-[#FF92B7] bg-[#FFE6F0]'
                        : 'border-[#EBD6DE] bg-[#FBF4F7] opacity-65'
                  }`}
                >
                  {stage.emoji}
                </div>

                {/* 关卡奶油卡片 */}
                <div
                  className={`rounded-2xl border-2 p-3 transition-all ${
                    isCurrent
                      ? 'border-[#FF7CAB] bg-gradient-to-r from-[#FFF0F6] via-white to-[#FFF8E1] shadow-[0_4px_0_#FFD0E0]'
                      : unlocked
                        ? 'border-[#FFE0EC] bg-white'
                        : 'border-[#F2E2E8] bg-[#FCF7F9]/80 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-[#5A3643]">
                          第{stage.index + 1}关 · {stage.name}
                        </span>
                        {isCurrent && (
                          <span className="shrink-0 whitespace-nowrap rounded-full bg-[#FF5C93] px-2 py-0.5 text-[10px] font-black text-white">
                            🐰 木木在这里
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
                        {stage.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-extrabold text-[#B58999]">
                      {stage.minExp} EXP
                    </span>
                  </div>

                  {/* 沿途情书宝箱按钮 */}
                  {stageChest && (
                    <button
                      type="button"
                      disabled={!chestUnlockable}
                      onClick={() => handleChestClick(stageChest)}
                      className={`mt-2.5 flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition ${
                        chestUnlockable
                          ? stageChest.opened
                            ? 'border-[#FFE0EC] bg-[#FFF9FB] text-[#8E6272]'
                            : 'animate-pulse border-[#FFB649] bg-gradient-to-r from-[#FFF6D6] to-[#FFE7F0] text-[#9A580B] shadow-sm'
                          : 'cursor-not-allowed border-[#F0DFE6] bg-[#F9F2F5] text-[#B597A2]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {chestUnlockable ? (
                          stageChest.opened ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#58C49E]" />
                          ) : (
                            <Gift className="h-4 w-4 shrink-0 text-[#FF5C93]" />
                          )
                        ) : (
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {stageChest.opened
                            ? `重温：${stageChest.title}`
                            : chestUnlockable
                              ? `✨ 可拆封！${stageChest.title}`
                              : `情书宝箱（需 ${stageChest.requiredExp} EXP）`}
                        </span>
                      </span>
                      <span className="ml-2 shrink-0 whitespace-nowrap text-[10px]">
                        {chestUnlockable ? (stageChest.opened ? '再看一次' : '点击拆信') : '未解锁'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 情书宝箱拆封弹窗 */}
      <AnimatePresence>
        {readingChest && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5A3643]/40 p-4 backdrop-blur-sm"
            onClick={() => setReadingChest(null)}
          >
            <motion.div
              initial={{ scale: 0.88, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="card-kawaii relative w-full max-w-sm p-5"
            >
              <button
                type="button"
                onClick={() => setReadingChest(null)}
                className="absolute right-3 top-3 rounded-full bg-[#FFF0F6] p-1.5 text-[#9A7281]"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="mb-2 flex justify-center">
                <StrawberryBunny mood="loved" size={84} />
              </div>
              <h3 className="font-cute text-center text-lg text-[#FF5C93]">{readingChest.title}</h3>
              <div className="mt-3 rounded-2xl border-2 border-dashed border-[#FFD2E3] bg-[#FFF9FB] p-4 text-sm font-semibold leading-relaxed text-[#5A3643]">
                {readingChest.content}
              </div>
              <p className="mt-3 text-right text-xs font-extrabold text-[#B07B8E]">
                —— 永远为你加油的 {state.settings.boyName} 💌
              </p>
              <button
                type="button"
                onClick={() => setReadingChest(null)}
                className="btn-kawaii mt-4 w-full py-2.5 text-sm"
              >
                收进心里，继续冲鸭！
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 陪伴官小纸条快速查看弹窗 */}
      <AnimatePresence>
        {showNoteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5A3643]/40 p-4 backdrop-blur-sm"
            onClick={() => setShowNoteModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="card-kawaii relative w-full max-w-sm p-5"
            >
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="absolute right-3 top-3 rounded-full bg-[#FFF0F6] p-1.5 text-[#9A7281]"
              >
                <X className="h-4 w-4" />
              </button>
              <h3 className="font-cute text-lg text-[#FF5C93]">💌 陪伴官的思念小纸条</h3>
              <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {state.mailboxNotes.filter((n) => n.sender === 'boy').length === 0 ? (
                  <p className="py-6 text-center text-xs font-bold text-[#9A7281]">
                    还没有小纸条，提醒专属陪伴官快去写一封吧～
                  </p>
                ) : (
                  state.mailboxNotes
                    .filter((n) => n.sender === 'boy')
                    .slice(0, 8)
                    .map((n) => (
                      <div
                        key={n.id}
                        className="rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3 text-xs font-semibold leading-relaxed text-[#5A3643]"
                      >
                        <p>{n.text}</p>
                        <div className="mt-1.5 text-right text-[10px] font-bold text-[#B58999]">
                          {new Date(n.createdAt).toLocaleString('zh-CN', {
                            month: 'numeric',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    ))
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="btn-kawaii mt-4 w-full py-2.5 text-sm"
              >
                好甜，收到啦！
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
