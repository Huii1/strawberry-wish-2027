import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Camera, Moon, Download, CheckCircle2, Sparkles, BookOpen, X } from 'lucide-react';
import type { AppState, CheckinRecord, CheckinTag, MoodType, SubjectName } from '../types';
import { composePolaroidDataUrl } from '../components/PolaroidComposer';
import { getGaokaoCountdown } from '../utils/scheduleEngine';
import {
  NIGHT_CHECKIN_REWARD_COINS,
  PHOTO_CHECKIN_REWARD_COINS,
  getDailyQuotaSnapshot,
} from '../utils/antiCheat';
import { dataStore } from '../services/dataStore';

const SUBJECTS: SubjectName[] = ['数学', '英语', '语文', '物理', '化学', '生物', '政治', '历史', '地理', '综合'];
const PHOTO_TAGS: CheckinTag[] = ['错题本', '草稿纸', '课堂笔记', '刷完的卷子'];
const MOODS: { value: MoodType; emoji: string }[] = [
  { value: '元气满满', emoji: '✨' },
  { value: '认真刷题', emoji: '✍️' },
  { value: '超有成就感', emoji: '🎉' },
  { value: '有点累累', emoji: '🥺' },
  { value: '委屈求抱抱', emoji: '🫂' },
];

const STAMP_STYLE: Record<string, { bg: string; emoji: string }> = {
  小红花: { bg: 'from-[#FFE0EC] to-[#FFB8D2] text-[#C82861]', emoji: '🌸' },
  满昏宝贝: { bg: 'from-[#FFF4CC] to-[#FFE082] text-[#9A580B]', emoji: '💯' },
  摸头抱抱: { bg: 'from-[#F0E6FF] to-[#D8BFFF] text-[#6B3EA6]', emoji: '🧸' },
  超级努力: { bg: 'from-[#DFFBF0] to-[#9EEAD0] text-[#177858]', emoji: '🔥' },
};

interface CheckinWallPageProps {
  state: AppState;
  onAddCheckin: (
    record: Omit<CheckinRecord, 'id' | 'createdAt' | 'dateKey' | 'coinsEarned'>
  ) => { ok: boolean; reason?: string; grantedCoins: number };
  onToggleMastered: (checkinId: string) => void;
}

export function CheckinWallPage({
  state,
  onAddCheckin,
  onToggleMastered,
}: CheckinWallPageProps) {
  const [viewMode, setViewMode] = useState<'wall' | 'flashcards'>('wall');
  const [modalMode, setModalMode] = useState<'none' | 'photo' | 'night'>('none');
  const [toast, setToast] = useState<string | null>(null);

  // 表单状态
  const [subject, setSubject] = useState<SubjectName>('数学');
  const [tag, setTag] = useState<CheckinTag>('错题本');
  const [mood, setMood] = useState<MoodType>('元气满满');
  const [effortStars, setEffortStars] = useState<1 | 2 | 3>(3);
  const [note, setNote] = useState('');
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const submitLockRef = useRef(false);
  const previewSeqRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const daysLeft = getGaokaoCountdown(new Date(), state.settings.examDateIso).days;
  const quota = getDailyQuotaSnapshot(state);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const generatePreview = async (
    file: File,
    s: SubjectName,
    t: CheckinTag,
    m: MoodType,
    n: string
  ) => {
    const seq = ++previewSeqRef.current;
    try {
      const composed = await composePolaroidDataUrl({
        file,
        girlName: state.settings.girlName,
        daysLeft,
        subject: s,
        tag: t,
        mood: m,
        note: n,
      });
      if (seq === previewSeqRef.current) {
        setPreviewUrl(composed);
      }
    } catch {
      if (seq === previewSeqRef.current) {
        showToast('图片解析失败啦，换一张清晰的照片试试吧📸');
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRawFile(file);
    await generatePreview(file, subject, tag, mood, note);
  };

  const handleSubmitPhoto = async () => {
    if (submitLockRef.current || submitting) return;
    if (!rawFile || !previewUrl) {
      showToast('请先拍一张草稿纸 / 错题本 / 笔记照片再打卡哟📸');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const composed = await composePolaroidDataUrl({
        file: rawFile,
        girlName: state.settings.girlName,
        daysLeft,
        subject,
        tag,
        mood,
        note,
      });
      const uploadRes = await dataStore.uploadPhoto(composed);

      const res = onAddCheckin({
        kind: 'photo',
        subject,
        tag,
        mood,
        effortStars,
        note: note.trim() || `${state.settings.girlName}完成一次超棒的${subject}${tag}打卡！`,
        photoDataUrl: uploadRes.url,
        mastered: false,
      });

      if (!res.ok) {
        showToast(res.reason || '打卡提交失败');
        return;
      }

      void confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#FF6B9D', '#FFE17D', '#FFFFFF'],
      });

      showToast(
        res.grantedCoins > 0
          ? `拍立得打卡成功！入账 +${res.grantedCoins} 🍓${uploadRes.cloudUploaded ? '，已同步给陪伴官盖小红花啦' : '（当前照片暂存本机）'}`
          : '拍立得手账已送达陪伴官啦！今天的小金库已满满当当，等他来盖小红花哟🌸'
      );
      resetModal();
    } catch {
      showToast('拍立得合成或上传失败了，请换一张图或稍后再试📸');
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleSubmitNight = () => {
    if (submitLockRef.current) return;
    if (!quota.canNightCheckin) {
      showToast('今天的晚安轻打卡已经完成啦，早点乖乖休息哟🌙');
      resetModal();
      return;
    }

    submitLockRef.current = true;
    try {
      const res = onAddCheckin({
        kind: 'night_quick',
        subject: '综合',
        tag: '晚安打卡',
        mood,
        effortStars,
        note: note.trim() || '今天住校也有认真听课写作业，晚安陪伴官🌙',
      });
      if (!res.ok) {
        showToast(res.reason || '今日已完成晚安打卡');
        return;
      }

      void confetti({
        particleCount: 45,
        spread: 55,
        origin: { y: 0.65 },
        colors: ['#C8A6FF', '#FF9EBB', '#FFE17D'],
      });
      showToast(`晚安打卡成功！入账 +${res.grantedCoins} 🍓，早点盖好被子睡觉哟🌙`);
      resetModal();
    } finally {
      submitLockRef.current = false;
    }
  };

  const resetModal = () => {
    setModalMode('none');
    setNote('');
    setRawFile(null);
    setPreviewUrl('');
    setEffortStars(3);
  };

  const downloadPolaroid = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `王木木-2027高考打卡-${Date.now()}.jpg`;
    a.click();
  };

  const flashcardItems = state.checkins.filter(
    (c) => c.tag === '错题本' || c.tag === '课堂笔记' || c.tag === '刷完的卷子'
  );

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed left-1/2 top-16 z-50 w-[90%] max-w-sm -translate-x-1/2 rounded-full border-2 border-[#FF8FB5] bg-white px-4 py-2.5 text-center text-xs font-black text-[#D93E74] shadow-lg">
          {toast}
        </div>
      )}

      {/* 双打卡入口卡片 */}
      <section className="card-kawaii p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-cute text-lg text-[#5A3643]">📸 拍立得学习手账</h2>
          <span className="rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[10px] font-black text-[#D93E74]">
            🌸 实时同步给陪伴官
          </span>
        </div>
        <p className="mt-0.5 text-xs font-semibold text-[#9A7281]">
          拍下真实草稿纸或错题本生成粉色 2027 高考拍立得，同步给专属陪伴官盖小红花！
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setModalMode('photo')}
            className="btn-kawaii whitespace-nowrap px-2 py-3 text-[11px]"
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            {quota.photoRewardRemaining > 0
              ? `拍立得打卡 +${PHOTO_CHECKIN_REWARD_COINS}🍓`
              : '拍立得记手账'}
          </button>
          <button
            type="button"
            disabled={!quota.canNightCheckin}
            onClick={() => setModalMode('night')}
            className={`whitespace-nowrap px-2 py-3 text-[11px] ${
              quota.canNightCheckin
                ? 'btn-kawaii-cream'
                : 'inline-flex cursor-not-allowed items-center justify-center gap-1 rounded-full border-2 border-[#EBD6DE] bg-[#F8EFF3] font-black text-[#B395A1]'
            }`}
          >
            <Moon className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
            {quota.canNightCheckin
              ? `晚安轻打卡 +${NIGHT_CHECKIN_REWARD_COINS}🍓`
              : '今日已晚安打卡 ✓'}
          </button>
        </div>
      </section>

      {/* 拍立得墙 vs 睡前5分钟错题快刷 切换 */}
      <div className="flex rounded-full border-2 border-[#FFD2E3] bg-white/90 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setViewMode('wall')}
          className={`flex-1 rounded-full py-2 text-xs font-black transition ${
            viewMode === 'wall' ? 'bg-[#FF5C93] text-white shadow' : 'text-[#8C6573]'
          }`}
        >
          📷 拍立得时光墙 ({state.checkins.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('flashcards')}
          className={`flex-1 rounded-full py-2 text-xs font-black transition ${
            viewMode === 'flashcards' ? 'bg-[#FF5C93] text-white shadow' : 'text-[#8C6573]'
          }`}
        >
          🃏 5分钟错题快刷 ({flashcardItems.length})
        </button>
      </div>

      {/* 内容流 */}
      {viewMode === 'wall' ? (
        <div className="space-y-4">
          {state.checkins.map((item) => {
            const stampMeta = item.review ? STAMP_STYLE[item.review.stamp] : null;
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="polaroid-card"
              >
                <div className="washi-tape" />

                {/* 陪伴官批改印章 */}
                {item.review && stampMeta && (
                  <div
                    className={`absolute -right-2 top-3 z-10 rotate-12 rounded-2xl border-2 border-white bg-gradient-to-br ${stampMeta.bg} px-3 py-1 text-xs font-black shadow-md`}
                  >
                    {stampMeta.emoji} {item.review.stamp} +{item.review.bonusCoins}🍓
                  </div>
                )}

                {item.photoDataUrl ? (
                  <img
                    src={item.photoDataUrl}
                    alt="拍立得打卡图"
                    className="w-full rounded-xl border border-[#FFE4EE] object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[#FFF0F6] via-[#FFF9FB] to-[#F3ECFF] p-4">
                    <div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-black text-[#8B5CF6]">
                        🌙 住校 30秒晚安轻打卡
                      </span>
                      <div className="mt-2 text-sm font-black text-[#5A3643]">
                        今日在校努力度：{'🍓'.repeat(item.effortStars)}
                      </div>
                    </div>
                    <span className="text-3xl">🌙</span>
                  </div>
                )}

                <div className="mt-3 px-1">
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
                    <span className="ml-auto text-[10px] text-[#B58999]">{item.dateKey}</span>
                  </div>

                  <p className="mt-2 text-xs font-bold leading-relaxed text-[#5A3643]">
                    {item.note}
                  </p>

                  {item.review ? (
                    <div className="mt-2.5 rounded-xl border border-[#FFD8E7] bg-[#FFF5F9] p-2.5 text-xs font-bold text-[#7A4A5B]">
                      <span className="text-[#FF5C93]">🛡️ {state.settings.boyName}评语：</span>
                      {item.review.comment}
                    </div>
                  ) : (
                    <div className="mt-2 text-[11px] font-bold text-[#B58999]">
                      ⏳ 已同步给{state.settings.boyName}，等待盖小红花印章哟～
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {flashcardItems.length === 0 ? (
            <div className="card-kawaii-soft p-6 text-center text-xs font-bold text-[#9A7281]">
              <BookOpen className="mx-auto mb-2 h-8 w-8 text-[#FF9EBB]" />
              拍下你的「错题本」或「课堂笔记」后，就会自动沉淀在这里，睡前 5 分钟滑一滑就能复习啦！
            </div>
          ) : (
            flashcardItems.map((card) => (
              <div key={card.id} className="card-kawaii-soft p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#D93E74]">
                    <span>#{card.subject}</span>
                    <span>· {card.tag}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleMastered(card.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black transition ${
                      card.mastered
                        ? 'bg-[#DFFBF0] text-[#177858]'
                        : 'bg-[#FFF0F6] text-[#FF5C93]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {card.mastered ? '已掌握 👑' : '点亮已掌握'}
                  </button>
                </div>
                {card.photoDataUrl && (
                  <img
                    src={card.photoDataUrl}
                    alt="错题卡片"
                    className="mt-2.5 max-h-64 w-full rounded-xl object-cover"
                  />
                )}
                <p className="mt-2 text-xs font-bold text-[#5A3643]">{card.note}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* 拍立得拍照打卡弹窗（强制必须选图/拍照才可提交） */}
      <AnimatePresence>
        {modalMode === 'photo' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5A3643]/45 p-4 backdrop-blur-sm"
            onClick={resetModal}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="card-kawaii max-h-[88vh] w-full max-w-md overflow-y-auto p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-cute text-lg text-[#FF5C93]">📸 粉色拍立得学习打卡</h3>
                <button type="button" onClick={resetModal} className="rounded-full bg-[#FFF0F6] p-1.5">
                  <X className="h-4 w-4 text-[#9A7281]" />
                </button>
              </div>

              {/* 去掉 capture="environment" 让手机同时支持拍照和从相册挑图 */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* 拍照 / 预览区 */}
              <div className="mt-3">
                {previewUrl ? (
                  <div className="space-y-2">
                    <img
                      src={previewUrl}
                      alt="拍立得合成预览"
                      className="mx-auto max-h-64 rounded-2xl border-2 border-[#FFD2E3] shadow"
                    />
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-kawaii-cream px-3 py-1.5 text-xs"
                      >
                        重拍/换图
                      </button>
                      <button
                        type="button"
                        onClick={downloadPolaroid}
                        className="btn-kawaii-butter px-3 py-1.5 text-xs"
                      >
                        <Download className="h-3.5 w-3.5" /> 保存美图
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#FF9EBB] bg-[#FFF5F9] py-8 text-[#D93E74]"
                  >
                    <Camera className="h-9 w-9" />
                    <span className="mt-2 text-sm font-black">点击拍照或从相册选图（必填）</span>
                    <span className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
                      自动合成粉色「2027高考倒计时 {daysLeft} 天」拍立得水印
                    </span>
                  </button>
                )}
              </div>

              {/* 学科与标签 */}
              <div className="mt-3 space-y-2.5">
                <div>
                  <label className="text-[11px] font-black text-[#8C6573]">学科</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SUBJECTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setSubject(s);
                          if (rawFile) void generatePreview(rawFile, s, tag, mood, note);
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          subject === s ? 'bg-[#FF5C93] text-white' : 'bg-[#FFF0F6] text-[#7A5260]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-black text-[#8C6573]">打卡标签（错题/笔记自动进复习流）</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {PHOTO_TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setTag(t);
                          if (rawFile) void generatePreview(rawFile, subject, t, mood, note);
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          tag === t ? 'bg-[#FF8FB5] text-white' : 'bg-[#FFF5F9] text-[#7A5260]'
                        }`}
                      >
                        #{t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-black text-[#8C6573]">今日心情</label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {MOODS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          setMood(m.value);
                          if (rawFile) void generatePreview(rawFile, subject, tag, m.value, note);
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          mood === m.value ? 'bg-[#FFE17D] text-[#6B4423]' : 'bg-[#FFF9EB] text-[#8C6573]'
                        }`}
                      >
                        {m.emoji} {m.value}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="写一句给陪伴官看的碎碎念吧～（比如：这道圆锥曲线终于啃下来啦！）"
                  className="w-full rounded-2xl border-2 border-[#FFD2E3] bg-[#FFFBFD] p-3 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
                />
              </div>

              <button
                type="button"
                disabled={submitting || !rawFile || !previewUrl}
                onClick={handleSubmitPhoto}
                className="btn-kawaii mt-4 w-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {submitting
                  ? '正在合成同步中…'
                  : !rawFile
                    ? '先拍一张学习照片才能发布哟📸'
                    : quota.photoRewardRemaining > 0
                      ? `发布打卡并领 +${PHOTO_CHECKIN_REWARD_COINS} 草莓币🍓`
                      : '发布拍立得手账发给陪伴官🌸'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 30秒住校晚安轻打卡弹窗（每日限领 1 次） */}
      <AnimatePresence>
        {modalMode === 'night' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5A3643]/45 p-4 backdrop-blur-sm"
            onClick={resetModal}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="card-kawaii w-full max-w-md p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-cute text-lg text-[#8B5CF6]">🌙 住校 30 秒晚安轻打卡</h3>
                <button type="button" onClick={resetModal} className="rounded-full bg-[#FFF0F6] p-1.5">
                  <X className="h-4 w-4 text-[#9A7281]" />
                </button>
              </div>
              <p className="mt-1 text-xs font-semibold text-[#9A7281]">
                22:00 下晚自习辛苦啦！每天睡前报一次平安领草莓币，早点休息哦～
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <div className="text-xs font-black text-[#5A3643]">今天在学校的认真度：</div>
                  <div className="mt-1.5 flex gap-2">
                    {([1, 2, 3] as const).map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setEffortStars(star)}
                        className={`flex-1 rounded-2xl border-2 py-2.5 text-xs font-black transition ${
                          effortStars === star
                            ? 'border-[#FF5C93] bg-[#FFF0F6] text-[#D93E74]'
                            : 'border-[#FFE4EE] bg-white text-[#9A7281]'
                        }`}
                      >
                        {'🍓'.repeat(star)}
                        <div className="mt-0.5 text-[10px]">
                          {star === 1 ? '有点困但坚持了' : star === 2 ? '稳稳完成作业' : '今天状态拉满！'}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-black text-[#5A3643]">今晚心情：</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {MOODS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setMood(m.value)}
                        className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                          mood === m.value ? 'bg-[#FFE17D] text-[#6B4423]' : 'bg-[#FFF5F9] text-[#7A5260]'
                        }`}
                      >
                        {m.emoji} {m.value}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="睡前跟陪伴官说一句悄悄话（选填）…"
                  className="w-full rounded-2xl border-2 border-[#FFD2E3] bg-[#FFFBFD] p-3 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
                />
              </div>

              <button
                type="button"
                disabled={!quota.canNightCheckin}
                onClick={handleSubmitNight}
                className="btn-kawaii mt-4 w-full py-3 text-sm disabled:opacity-50"
              >
                {quota.canNightCheckin
                  ? `🌙 提交晚安打卡 (+${NIGHT_CHECKIN_REWARD_COINS} 草莓币)`
                  : '今日已完成晚安打卡 ✓'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
