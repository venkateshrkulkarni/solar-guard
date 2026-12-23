import * as React from "react";
import { cn } from "@/lib/utils";

interface SliderProps {
  value: number[];
  min?: number;
  max?: number;
  step?: number;
  onValueChange: (val: number[]) => void;
  className?: string;
  disabled?: boolean;
}

export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onValueChange,
  className,
  disabled = false,
}: SliderProps) {
  const currentVal = value[0] ?? min;
  const pct = Math.min(100, Math.max(0, ((currentVal - min) / ((max - min) || 1)) * 100));

  return (
    <div className={cn("relative flex w-full touch-none select-none items-center py-1", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={currentVal}
        disabled={disabled}
        onChange={(e) => onValueChange([parseFloat(e.target.value)])}
        className="w-full h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary focus:outline-none"
        style={{
          background: `linear-gradient(to right, var(--color-primary, #38bdf8) 0%, var(--color-primary, #38bdf8) ${pct}%, hsl(var(--secondary, 215 28% 17%)) ${pct}%, hsl(var(--secondary, 215 28% 17%)) 100%)`,
        }}
      />
    </div>
  );
}
