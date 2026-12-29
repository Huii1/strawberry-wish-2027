import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, ShieldCheck, Sparkles, Lock, Smartphone, Monitor } from 'lucide-react';
import type { ProfileSettings, UserRole } from '../types';
import { StrawberryBunny } from './StrawberryBunny';
import { getGaokaoCountdown } from '../utils/scheduleEngine';

interface AuthGateProps {
  settings: ProfileSettings;
  syncMode: 'cloud' | 'local';
  onEnter: (role: UserRole) => void;
}

export function AuthGate({ settings, syncMode, onEnter }: AuthGateProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('girl');
  const [passcode, setPasscode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const countdown = getGaokaoCountdown(new Date(), settings.examDateIso);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = selectedRole === 'girl' ? settings.girlPasscode : settings.boyPasscode;
    if (passcode.trim() === expected) {
      setErrorMsg('');
      onEnter(selectedRole);
    } else {
      setErrorMsg(
        selectedRole === 'girl'
          ? `小暗号不对哦～默认暗号是 ${settings.girlPasscode}`
          : `陪伴官暗号不对哦～默认暗号是 ${settings.boyPasscode}`
      );
    }
  };

  const quickFillAndEnter = (role: UserRole) => {
    onEnter(role);
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45 }}
        className="card-kawaii w-full max-w-md p-6 text-center"
      >
        {/* 顶部 2027 倒计时糖果条 */}
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#FFD1E2] bg-[#FFF0F6] px-3.5 py-1 text-xs font-extrabold text-[#D93E74]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>距 2027 高考还有 {countdown.days} 天</span>
          <span className="ml-1 rounded-full bg-white px-1.5 py-0.5 text-[10px] text-[#FF5C93]">
            {syncMode === 'cloud' ? '☁️ 云端实时' : '✨ 演示互通'}
          </span>
        </div>

        {/* 草莓兔迎宾 */}
        <div className="my-1 flex justify-center">
          <StrawberryBunny
            mood={selectedRole === 'girl' ? 'loved' : 'shield'}
            size={122}
            speech={
              selectedRole === 'girl'
                ? `${settings.girlName}来啦！今天也要一起收集星星哟🍓`
                : `${settings.boyName}上线啦！去看看${settings.girlName}在做什么吧🛡️`
            }
          />
        </div>

        <h1 className="font-cute mt-1 text-2xl font-normal text-[#5A3643]">
          {settings.siteTitle}
        </h1>
        <p className="mt-1 text-xs font-semibold text-[#9A7281]">
          献给 {settings.girlName} 的粉色高考闯关小屋 · 手机与电脑实时同步
        </p>

        {/* 双角色糖果卡片选择 */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedRole('girl');
              setPasscode('');
              setErrorMsg('');
            }}
            className={`group relative rounded-2xl border-2 p-3.5 text-left transition-all ${
              selectedRole === 'girl'
                ? 'border-[#FF5C93] bg-gradient-to-b from-[#FFF0F6] to-[#FFE1ED] shadow-[0_4px_0_#FF9EBF]'
                : 'border-[#FFE0EC] bg-white hover:border-[#FFB8D2]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">🌸</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#D93E74]">
                <Smartphone className="h-3 w-3" /> 手机版
              </span>
            </div>
            <div className="mt-2 text-sm font-black text-[#5A3643]">{settings.girlName}</div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
              闯关打卡 · 番茄种花 · 拆盲盒
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('boy');
              setPasscode('');
              setErrorMsg('');
            }}
            className={`group relative rounded-2xl border-2 p-3.5 text-left transition-all ${
              selectedRole === 'boy'
                ? 'border-[#FF5C93] bg-gradient-to-b from-[#FFF7E6] to-[#FFE7F0] shadow-[0_4px_0_#FF9EBF]'
                : 'border-[#FFE0EC] bg-white hover:border-[#FFB8D2]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">🛡️</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#8A5A9E]">
                <Monitor className="h-3 w-3" /> 电脑/手机
              </span>
            </div>
            <div className="mt-2 text-sm font-black text-[#5A3643]">{settings.boyName}</div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#9A7281]">
              实时看状态 · 弹幕盖章 · 管基金
            </div>
          </button>
        </div>

        {/* 甜蜜暗号表单 */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FF85B0]" />
            <input
              type="password"
              inputMode="numeric"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={
                selectedRole === 'girl'
                  ? `输入${settings.girlName}的小暗号（默认 ${settings.girlPasscode}）`
                  : `输入陪伴官暗号（默认 ${settings.boyPasscode}）`
              }
              className="w-full rounded-full border-2 border-[#FFD2E3] bg-[#FFF9FB] py-3 pl-10 pr-4 text-center text-sm font-bold text-[#5A3643] outline-none transition focus:border-[#FF5C93] focus:bg-white"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-bold text-[#E04178]">{errorMsg}</p>
          )}

          <button type="submit" className="btn-kawaii w-full py-3.5 text-base">
            {selectedRole === 'girl' ? (
              <>
                <Heart className="h-4 w-4 fill-white" />
                进入{settings.girlName}的草莓小屋
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                进入陪伴官实时控制台
              </>
            )}
          </button>
        </form>

        {/* 快捷一键体验入口（方便首次体验与电脑双开演示） */}
        <div className="mt-4 flex items-center justify-center gap-2 border-t border-dashed border-[#FFE0EC] pt-3.5 text-[11px] font-bold text-[#9A7281]">
          <span>首次试玩免输暗号：</span>
          <button
            type="button"
            onClick={() => quickFillAndEnter('girl')}
            className="rounded-full bg-[#FFE6F0] px-2.5 py-1 text-[#D93E74] hover:bg-[#FFD6E7]"
          >
            秒进{settings.girlName}端
          </button>
          <button
            type="button"
            onClick={() => quickFillAndEnter('boy')}
            className="rounded-full bg-[#FFF2CC] px-2.5 py-1 text-[#8D5B16] hover:bg-[#FFE699]"
          >
            秒进陪伴官端
          </button>
        </div>
      </motion.div>
    </div>
  );
}
