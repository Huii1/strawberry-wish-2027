import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Heart, ShieldCheck, Sparkles, Lock, Smartphone, Monitor } from 'lucide-react';
import type { ProfileSettings, UserRole } from '../types';
import { StrawberryBunny } from './StrawberryBunny';
import { getGaokaoCountdown } from '../utils/scheduleEngine';

interface AuthGateProps {
  settings: ProfileSettings;
  syncMode: 'cloud' | 'local';
  cloudReady: boolean;
  onEnter: (role: UserRole, passcode: string) => void;
}

export function AuthGate({ settings, syncMode, cloudReady, onEnter }: AuthGateProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('girl');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const countdown = getGaokaoCountdown(new Date(), settings.examDateIso);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = passcode.trim();
    if (!cleaned) {
      setErrorMsg('请先输入专属暗号才能开门哟🔐');
      return;
    }

    const expected = selectedRole === 'girl' ? settings.girlPasscode : settings.boyPasscode;
    if (cleaned === expected) {
      setErrorMsg('');
      onEnter(selectedRole, cleaned);
    } else {
      setErrorMsg(
        selectedRole === 'girl'
          ? '小暗号不对哦～再仔细想想，或者问问专属陪伴官吧🍓'
          : '陪伴官暗号不对哦，请检查后再试一次🛡️'
      );
    }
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
            {syncMode === 'cloud' ? (cloudReady ? '☁️ 云端已同步' : '☁️ 同步中…') : '✨ 本地模式'}
          </span>
        </div>

        {/* 草莓兔迎宾 */}
        <div className="my-1 flex justify-center">
          <StrawberryBunny
            mood={selectedRole === 'girl' ? 'loved' : 'shield'}
            size={122}
            speech={
              selectedRole === 'girl'
                ? `${settings.girlName}来啦！输入咱俩的小暗号开门吧🍓`
                : `${settings.boyName}你好呀！请验证身份进入控制台🛡️`
            }
          />
        </div>

        <h1 className="font-cute mt-1 text-2xl font-normal text-[#5A3643]">
          {settings.siteTitle}
        </h1>
        <p className="mt-1 text-xs font-semibold text-[#9A7281]">
          献给 {settings.girlName} 的私密粉色高考闯关小屋 · 手机与电脑实时同步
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
              实时看状态 · 弹幕盖章 · 管惊喜
            </div>
          </button>
        </div>

        {/* 甜蜜暗号表单（无免密快捷入口、无明文密码提示） */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FF85B0]" />
            <input
              type={showPasscode ? 'text' : 'password'}
              autoComplete="current-password"
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder={
                selectedRole === 'girl'
                  ? `请输入${settings.girlName}的专属登录暗号`
                  : '请输入专属陪伴官的登录暗号'
              }
              className="w-full rounded-full border-2 border-[#FFD2E3] bg-[#FFF9FB] py-3 pl-10 pr-11 text-center text-sm font-bold text-[#5A3643] outline-none transition focus:border-[#FF5C93] focus:bg-white"
            />
            <button
              type="button"
              onClick={() => setShowPasscode((v) => !v)}
              aria-label={showPasscode ? '隐藏暗号' : '显示暗号'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#B58999] hover:text-[#FF5C93]"
            >
              {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {errorMsg && (
            <p className="rounded-2xl bg-[#FFF0F6] px-3 py-1.5 text-xs font-bold text-[#E04178]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={!cloudReady}
            className="btn-kawaii w-full py-3.5 text-base disabled:opacity-60"
          >
            {selectedRole === 'girl' ? (
              <>
                <Heart className="h-4 w-4 fill-white" />
                {cloudReady ? `验证暗号进入${settings.girlName}的小屋` : '正在连接云端小屋…'}
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                {cloudReady ? '验证暗号进入陪伴官控制台' : '正在连接云端控制台…'}
              </>
            )}
          </button>
        </form>

        <p className="mt-4 border-t border-dashed border-[#FFE0EC] pt-3 text-[11px] font-semibold text-[#A88290]">
          🔐 专属二人私密空间，输入正确暗号即可记住本机设备
        </p>
      </motion.div>
    </div>
  );
}
