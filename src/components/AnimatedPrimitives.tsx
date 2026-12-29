import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { playTapClick } from '../utils/soundEngine';

interface TactileButtonProps extends HTMLMotionProps<'button'> {
  withSound?: boolean;
  shimmer?: boolean;
}

export function TactileButton({
  children,
  onClick,
  className = '',
  disabled = false,
  withSound = true,
  shimmer = true,
  type = 'button',
  ...props
}: TactileButtonProps) {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (withSound) playTapClick();
    onClick?.(e);
  };

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.02, y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.95, y: 1 }}
      transition={{ type: 'spring', stiffness: 480, damping: 26 }}
      onClick={handleClick}
      className={`${shimmer && !disabled ? 'btn-shimmer' : ''} cursor-pointer select-none transition-shadow disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

interface SonarRingButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  ringClass?: string;
  className?: string;
  active?: boolean;
}

export function SonarRingButton({
  children,
  onClick,
  ringClass = 'bg-amber-500/35',
  className = '',
  active = false,
}: SonarRingButtonProps) {
  return (
    <div className="relative inline-flex items-center justify-center w-full">
      {active && (
        <>
          <span
            className={`absolute inset-0 rounded-2xl animate-sonar pointer-events-none ${ringClass}`}
          />
          <span
            className={`absolute inset-0 rounded-2xl animate-sonar pointer-events-none ${ringClass}`}
            style={{ animationDelay: '0.55s' }}
          />
        </>
      )}
      <TactileButton onClick={onClick} className={`relative z-10 ${className}`}>
        {children}
      </TactileButton>
    </div>
  );
}

export function AnimatedCounter({ value, className = '' }: { value: number | string; className?: string }) {
  return (
    <motion.span
      key={String(value)}
      initial={{ scale: 0.72, opacity: 0, y: -4 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      className={`inline-block ${className}`}
    >
      {value}
    </motion.span>
  );
}
