import { useEffect, useState } from 'react';
import { Eye, Heart, Send, Smartphone, Settings2, CalendarHeart } from 'lucide-react';
import type { AppState } from '../types';
import { buildRecentActivityCalendar } from '../utils/antiCheat';

const QUICK_PING_BOY = [
  { emoji: '🥺', text: '陪伴官我好想你呀，快夸夸我！' },
  { emoji: '📚', text: '我刚做完一组题，快去看看我的拍立得盖小红花！' },
  { emoji: '🌙', text: '住校下晚自习啦，准备睡觉，晚安呀～' },
];

interface LoveMailboxPageProps {
  state: AppState;
  onSendGirlDanmaku: (text: string, emoji: string) => void;
  onUpdateSettings: (partial: Partial<AppState['settings']>) => void;
}

export function LoveMailboxPage({
  state,
  onSendGirlDanmaku,
  onUpdateSettings,
}: LoveMailboxPageProps) {
  const [customMsg, setCustomMsg] = useState('');
  const [targetCollegeInput, setTargetCollegeInput] = useState(state.settings.targetCollege);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setTargetCollegeInput(state.settings.targetCollege);
  }, [state.settings.targetCollege]);

  const totalMinutes = state.focusLogs.reduce((acc, l) => acc + l.durationMinutes, 0);
  const flowerCount = state.checkins.filter((c) => Boolean(c.review)).length;
  const calendarCells = buildRecentActivityCalendar(state, 14);
  const activeDaysCount = calendarCells.filter((c) => c.active).length;

  const handleSend = () => {
    if (!customMsg.trim()) return;
    onSendGirlDanmaku(customMsg.trim(), '💗');
    setCustomMsg('');
  };

  return (
    <div className="space-y-4">
      {/* 1. 专属成长战报 + 近 14 天小草莓足迹日历 */}
      <section className="card-kawaii p-4">
        <h2 className="font-cute text-lg text-[#5A3643]">📊 {state.settings.girlName}的闪光战报</h2>
        <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF8FB] p-3">
            <div className="font-cute text-2xl text-[#FF5C93]">{totalMinutes}</div>
            <div className="text-[10px] font-extrabold text-[#9A7281]">累计专注(分)</div>
          </div>
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF8FB] p-3">
            <div className="font-cute text-2xl text-[#F59E0B]">{flowerCount}</div>
            <div className="text-[10px] font-extrabold text-[#9A7281]">收获小红花</div>
          </div>
          <div className="rounded-2xl border border-[#FFE0EC] bg-[#FFF8FB] p-3">
            <div className="font-cute text-2xl text-[#8B5CF6]">{state.weeklyLeavePasses}</div>
            <div className="text-[10px] font-extrabold text-[#9A7281]">周末请假免责卡</div>
          </div>
        </div>

        {/* 近 14 天元气学习草莓足迹 */}
        <div className="mt-4 rounded-2xl border border-[#FFE0EC] bg-[#FFF9FB] p-3">
          <div className="flex items-center justify-between text-[11px] font-black text-[#5A3643]">
            <span className="inline-flex items-center gap-1">
              <CalendarHeart className="h-3.5 w-3.5 text-[#FF5C93]" />
              近 14 天草莓学习足迹
            </span>
            <span className="text-[#D93E74]">已点亮 {activeDaysCount}/14 天</span>
          </div>
          <div className="mt-2.5 grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => (
              <div
                key={cell.dateKey}
                title={`${cell.dateKey} · 专注 ${cell.focusMinutes} 分钟 · 打卡 ${cell.checkinCount} 次`}
                className={`flex flex-col items-center justify-center rounded-xl border py-1.5 text-center transition ${
                  cell.active
                    ? 'border-[#FF8FB5] bg-gradient-to-b from-[#FFF0F6] to-[#FFE1ED]'
                    : 'border-[#F2E2E8] bg-white'
                } ${cell.isToday ? 'ring-2 ring-[#FF5C93]/50' : ''}`}
              >
                <span className="text-[9px] font-bold text-[#9A7281]">周{cell.weekdayLabel}</span>
                <span className="my-0.5 text-sm leading-none">{cell.active ? '🍓' : '🤍'}</span>
                <span className="text-[9px] font-extrabold text-[#6E4956]">{cell.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. 给专属陪伴官发思念弹幕 */}
      <section className="card-kawaii-soft p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
          <Heart className="h-4 w-4 fill-[#FF5C93] text-[#FF5C93]" />
          戳一戳 {state.settings.boyName}
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {QUICK_PING_BOY.map((q) => (
            <button
              key={q.text}
              type="button"
              onClick={() => onSendGirlDanmaku(q.text, q.emoji)}
              className="rounded-full border border-[#FFD2E3] bg-white px-3 py-1.5 text-[11px] font-bold text-[#6E4956] hover:bg-[#FFF0F6]"
            >
              {q.emoji} {q.text}
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={customMsg}
            onChange={(e) => setCustomMsg(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
            placeholder="发一条飘屏弹幕给电脑前的陪伴官…"
            className="flex-1 rounded-full border-2 border-[#FFD2E3] bg-white px-4 py-2 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
          />
          <button type="button" onClick={handleSend} className="btn-kawaii px-4 py-2 text-xs">
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* 3. 添加到手机桌面指南 */}
      <section className="card-kawaii-soft p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
          <Smartphone className="h-4 w-4 text-[#FF5C93]" />
          变成手机桌面粉色草莓 App
        </h3>
        <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#8C6573]">
          • <strong>苹果手机（Safari）</strong>：点底部「分享」图标 → 往下滑点「添加到主屏幕」，桌面就会出现粉色草莓兔图标啦！
          <br />• <strong>安卓手机（自带浏览器/Chrome）</strong>：点右上角「⋮」菜单 →「添加到主屏幕 / 安装应用」。以后更新功能自动同步，不用重发二维码！
        </p>
      </section>

      {/* 4. 小屋偏好设置 */}
      <section className="card-kawaii-soft space-y-3 p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-black text-[#5A3643]">
          <Settings2 className="h-4 w-4 text-[#FF5C93]" />
          小屋个性化设置
        </h3>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#5A3643]">
            <Eye className="h-4 w-4 text-[#FF8FB5]" />
            护眼模式（暂停背景樱花飘落）
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ eyeCareMode: !state.settings.eyeCareMode })}
            className={`h-7 w-12 rounded-full p-1 transition ${
              state.settings.eyeCareMode ? 'bg-[#FF5C93]' : 'bg-[#EED6DF]'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                state.settings.eyeCareMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div>
          <label className="text-[11px] font-black text-[#8C6573]">我的 2027 梦想目标</label>
          <div className="mt-1 flex gap-2">
            <input
              type="text"
              value={targetCollegeInput}
              onChange={(e) => setTargetCollegeInput(e.target.value)}
              className="flex-1 rounded-full border-2 border-[#FFD2E3] bg-white px-3.5 py-1.5 text-xs font-bold text-[#5A3643] outline-none focus:border-[#FF5C93]"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ targetCollege: targetCollegeInput.trim() || '2027 梦校上岸' });
                setSavedNotice(true);
                window.setTimeout(() => setSavedNotice(false), 2000);
              }}
              className="btn-kawaii-cream px-3.5 py-1.5 text-xs"
            >
              {savedNotice ? '已保存✓' : '保存'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
