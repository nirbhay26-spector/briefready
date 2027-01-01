import React from 'react';
import { motion } from 'framer-motion';

export function WavePhrase({ text, triggerKey }) {
  const chars = Array.from(text || '');
  return (
    <div className="wave-stage" aria-live="polite" key={triggerKey}>
      {chars.map((ch, idx) => (
        <motion.span
          key={idx}
          className="wave-char"
          initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{
            delay: Math.min(idx * 0.014, 0.55),
            type: 'spring',
            stiffness: 260,
            damping: 22
          }}
        >
          {ch}
        </motion.span>
      ))}
    </div>
  );
}
