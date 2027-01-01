import React, { useEffect, useState } from 'react';
import { animate, useMotionValue } from 'framer-motion';

export function SpringCounter({ value }) {
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(mv, value, {
      type: 'spring',
      stiffness: 180,
      damping: 18,
      mass: 0.7,
      onUpdate: (latest) => setDisplay(Math.round(latest))
    });
    return () => controls.stop();
  }, [value, mv]);

  return <span>{display}</span>;
}
