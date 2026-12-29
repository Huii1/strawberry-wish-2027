import { useState } from 'react';
import { Eye, Heart, Send, Smartphone, Settings2, CalendarClock } from 'lucide-react';
import type { AppState, SchedulePreviewOverride } from '../types';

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

  const totalMinutes = state.focusLogs.reduce((acc, l) => acc + l.durationMinutes, 0);
  const flowerCount = state.checkins.filter((c) => Boolean(c.review)).length;

  const handleSend = () => {
    if (!customMsg.trim()) return;
    onSendGirlDanmaku(customMsg.trim(), '💗');
    setCustomMsg('');
  };

  return (
    <div className="space-y-4">
      {/* 1. 专属成长战报 */}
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

        {/* 作息模式预览切换（方便平时演示两种界面） */}
        <div className="border-t border-dashed border-[#FFE0EC] pt-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-black text-[#8C6573]">
            <CalendarClock className="h-3.5 w-3.5 text-[#FF8FB5]" />
            住校 / 周末作息展示模式
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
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
                className={`rounded-xl border py-1.5 text-[10px] font-extrabold transition ${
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
      </section>
    </div>
  );
}
