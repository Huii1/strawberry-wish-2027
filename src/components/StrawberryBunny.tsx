import { motion } from 'framer-motion';
import type { BunnyMood } from '../types';

interface StrawberryBunnyProps {
  mood?: BunnyMood;
  size?: number;
  className?: string;
  speech?: string;
}

export function StrawberryBunny({
  mood = 'happy',
  size = 112,
  className = '',
  speech,
}: StrawberryBunnyProps) {
  const isCheering = mood === 'cheering';
  const isStudying = mood === 'studying';
  const isSleepy = mood === 'sleepy';
  const isLoved = mood === 'loved';
  const isShield = mood === 'shield';

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {speech && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          key={speech}
          className="mb-2 max-w-[230px] rounded-2xl border-2 border-[#FFD2E3] bg-white/95 px-3.5 py-1.5 text-center text-xs font-bold text-[#5A3643] shadow-[0_4px_0_#FFE2EE]"
        >
          {speech}
          <div className="mx-auto -mb-3 mt-1 h-2.5 w-2.5 rotate-45 border-b-2 border-r-2 border-[#FFD2E3] bg-white" />
        </motion.div>
      )}

      <motion.div
        animate={
          isCheering
            ? { y: [0, -10, 0, -6, 0], rotate: [0, -4, 4, -2, 0] }
            : isLoved
              ? { scale: [1, 1.07, 1], rotate: [0, -3, 3, 0] }
              : { y: [0, -4, 0] }
        }
        transition={{
          duration: isCheering ? 1.4 : 2.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 220 220" fill="none" className="h-full w-full drop-shadow-[0_8px_14px_rgba(255,112,163,0.22)]">
          {/* 底部软阴影 */}
          <ellipse cx="110" cy="198" rx="54" ry="11" fill="#FFD3E4" opacity="0.65" />

          {/* 左耳 */}
          <g transform="rotate(-14 74 62)">
            <ellipse cx="74" cy="62" rx="19" ry="44" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="5" />
            <ellipse cx="74" cy="65" rx="9.5" ry="29" fill="#FFD4E5" />
          </g>

          {/* 右耳 */}
          <g transform="rotate(14 146 62)">
            <ellipse cx="146" cy="62" rx="19" ry="44" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="5" />
            <ellipse cx="146" cy="65" rx="9.5" ry="29" fill="#FFD4E5" />
          </g>

          {/* 圆滚滚身体 */}
          <ellipse cx="110" cy="164" rx="44" ry="30" fill="#FFF2F7" stroke="#FF8CB4" strokeWidth="5" />
          {/* 粉嫩小蝴蝶结领结 */}
          <path d="M98 152 L110 158 L98 164 Z" fill="#FF6B9D" />
          <path d="M122 152 L110 158 L122 164 Z" fill="#FF6B9D" />
          <circle cx="110" cy="158" r="4.5" fill="#FFE17D" />

          {/* 大圆脸 */}
          <ellipse cx="110" cy="116" rx="64" ry="54" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="5" />

          {/* 腮红 */}
          <ellipse cx="68" cy="126" rx="13" ry="8" fill={isLoved ? '#FF6B9D' : '#FFA9C7'} opacity={isLoved ? 0.78 : 0.65} />
          <ellipse cx="152" cy="126" rx="13" ry="8" fill={isLoved ? '#FF6B9D' : '#FFA9C7'} opacity={isLoved ? 0.78 : 0.65} />

          {/* 眼睛按状态切换 */}
          {isSleepy ? (
            <>
              <path d="M74 114 Q84 122 94 114" stroke="#5A3643" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M126 114 Q136 122 146 114" stroke="#5A3643" strokeWidth="4.5" strokeLinecap="round" />
              <text x="160" y="76" fontSize="18" fontWeight="900" fill="#FF7CAB">Z</text>
              <text x="174" y="60" fontSize="13" fontWeight="900" fill="#FFA4C4">z</text>
            </>
          ) : isLoved ? (
            <>
              <path d="M84 119 C76 111, 76 102, 84 106 C92 102, 92 111, 84 119Z" fill="#FF5C93" />
              <path d="M136 119 C128 111, 128 102, 136 106 C144 102, 144 111, 136 119Z" fill="#FF5C93" />
              <path d="M172 86 C166 80, 166 72, 172 76 C178 72, 178 80, 172 86Z" fill="#FF5C93" />
              <path d="M44 92 C39 87, 39 81, 44 84 C49 81, 49 87, 44 92Z" fill="#FF8FB5" />
            </>
          ) : isCheering ? (
            <>
              <path d="M75 114 Q84 104 93 114" stroke="#5A3643" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M127 114 Q136 104 145 114" stroke="#5A3643" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="84" cy="112" r="8" fill="#5A3643" />
              <circle cx="81" cy="109" r="3" fill="#FFFFFF" />
              <circle cx="136" cy="112" r="8" fill="#5A3643" />
              <circle cx="133" cy="109" r="3" fill="#FFFFFF" />
            </>
          )}

          {/* 专注学习时戴上圆框小眼镜 */}
          {isStudying && (
            <g stroke="#E06D97" strokeWidth="3.2" fill="rgba(255,245,248,0.28)">
              <circle cx="84" cy="112" r="14" />
              <circle cx="136" cy="112" r="14" />
              <line x1="98" y1="112" x2="122" y2="112" />
            </g>
          )}

          {/* 小鼻子与软萌嘴 */}
          <ellipse cx="110" cy="121" rx="5" ry="3.5" fill="#FF6B9D" />
          {isCheering || isLoved ? (
            <path d="M101 127 Q110 139 119 127 Z" fill="#FF8EB4" stroke="#5A3643" strokeWidth="3" strokeLinejoin="round" />
          ) : (
            <path d="M102 127 Q106 133 110 128 Q114 133 118 127" stroke="#5A3643" strokeWidth="3.6" strokeLinecap="round" />
          )}

          {/* 招牌草莓发卡 */}
          <g transform="translate(132, 68) rotate(12)">
            <path d="M8 14 C14 2, 32 4, 30 19 C28 30, 15 35, 8 30 C1 26, 2 20, 8 14Z" fill="#FF5C93" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M16 5 L21 -2 L26 6" stroke="#6ED8B3" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="14" cy="18" r="1.8" fill="#FFE69A" />
            <circle cx="22" cy="21" r="1.8" fill="#FFE69A" />
            <circle cx="15" cy="25" r="1.8" fill="#FFE69A" />
          </g>

          {/* 小手爪与道具 */}
          {isCheering ? (
            <>
              <ellipse cx="58" cy="144" rx="11" ry="9" transform="rotate(-35 58 144)" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
              <ellipse cx="162" cy="144" rx="11" ry="9" transform="rotate(35 162 144)" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
              <circle cx="42" cy="72" r="4.5" fill="#FFE17D" />
              <circle cx="180" cy="78" r="5" fill="#FF7CAB" />
              <circle cx="174" cy="116" r="3.5" fill="#72D8B5" />
            </>
          ) : isShield ? (
            <>
              {/* 住校免断签粉色爱心护盾 */}
              <g transform="translate(136, 134)">
                <path
                  d="M22 4 L40 11 V24 C40 36 31 44 22 49 C13 44 4 36 4 24 V11 Z"
                  fill="#FFE2EE"
                  stroke="#FF5C93"
                  strokeWidth="4"
                />
                <path d="M22 33 C15 27, 15 20, 22 23 C29 20, 29 27, 22 33Z" fill="#FF5C93" />
              </g>
              <ellipse cx="72" cy="164" rx="11" ry="8" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
            </>
          ) : isStudying ? (
            <>
              <ellipse cx="74" cy="164" rx="10" ry="8" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
              <ellipse cx="146" cy="164" rx="10" ry="8" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
              {/* 小粉铅笔 */}
              <g transform="translate(148, 136) rotate(28)">
                <rect x="0" y="0" width="9" height="32" rx="3" fill="#FFE17D" stroke="#E09F3E" strokeWidth="2.5" />
                <polygon points="0,32 9,32 4.5,41" fill="#5A3643" />
              </g>
            </>
          ) : (
            <>
              <ellipse cx="74" cy="166" rx="10" ry="8" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
              <ellipse cx="146" cy="166" rx="10" ry="8" fill="#FFFFFF" stroke="#FF8CB4" strokeWidth="4" />
            </>
          )}
        </svg>
      </motion.div>
    </div>
  );
}
