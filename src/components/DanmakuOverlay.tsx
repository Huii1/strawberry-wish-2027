import { AnimatePresence, motion } from 'framer-motion';
import type { DanmakuBubble } from '../types';

interface DanmakuOverlayProps {
  bubbles: DanmakuBubble[];
  boyName: string;
  girlName: string;
}

export function DanmakuOverlay({ bubbles, boyName, girlName }: DanmakuOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {bubbles.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 0, y: -18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -22, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className="flex max-w-sm items-center gap-2 rounded-full border-2 border-[#FF8FB5] bg-gradient-to-r from-[#FFF0F6] via-white to-[#FFF5D9] px-4 py-2 text-xs font-extrabold text-[#5A3643] shadow-[0_6px_18px_rgba(255,92,147,0.28)]"
          >
            <span className="text-base">{b.emoji}</span>
            <span className="rounded-full bg-[#FFE0EC] px-2 py-0.5 text-[10px] text-[#D83B72]">
              {b.sender === 'boy' ? boyName : girlName}
            </span>
            <span className="line-clamp-2">{b.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
