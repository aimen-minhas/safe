import React, { useEffect, useState } from 'react';
import { useSafety } from '../context/SafetyContext';

type Op = '+' | '-' | '×' | '÷' | null;
const DURESS_PIN = '9111';

export const StealthCalculator: React.FC = () => {
  const { isCalculatorLocked, stealthPin, unlockCalculator, triggerCovertDuressSOS } = useSafety();
  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<Op>(null);
  const [resetOnNext, setResetOnNext] = useState(false);

  if (!isCalculatorLocked) return null;

  const inputDigit = (d: string) => {
    if (resetOnNext || display === '0') {
      setDisplay(d);
      setResetOnNext(false);
    } else {
      setDisplay((prev) => (prev.length < 14 ? prev + d : prev));
    }
  };

  const inputDot = () => {
    if (resetOnNext) {
      setDisplay('0.');
      setResetOnNext(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay((prev) => prev + '.');
    }
  };

  const clearAll = () => {
    setDisplay('0');
    setStoredValue(null);
    setPendingOp(null);
    setResetOnNext(false);
  };

  const toggleSign = () => {
    const val = parseFloat(display);
    if (!Number.isNaN(val) && val !== 0) {
      setDisplay(String(-val));
    }
  };

  const percent = () => {
    const val = parseFloat(display);
    if (!Number.isNaN(val)) {
      setDisplay(String(val / 100));
    }
  };

  const compute = (a: number, b: number, op: Op): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '×':
        return a * b;
      case '÷':
        return b === 0 ? 0 : a / b;
      default:
        return b;
    }
  };

  const chooseOp = (nextOp: Exclude<Op, null>) => {
    const current = parseFloat(display);
    if (storedValue !== null && pendingOp && !resetOnNext) {
      const result = compute(storedValue, current, pendingOp);
      setDisplay(String(Number(result.toFixed(8))));
      setStoredValue(result);
    } else {
      setStoredValue(current);
    }
    setPendingOp(nextOp);
    setResetOnNext(true);
  };

  const handleEquals = () => {
    // Silent Duress PIN: keeps innocent calculator lock visible while logging SOS & covert audio
    if (display === DURESS_PIN && pendingOp === null) {
      clearAll();
      triggerCovertDuressSOS();
      return;
    }

    // Check 4-digit Stealth Secret PIN
    if (display === stealthPin && pendingOp === null) {
      clearAll();
      unlockCalculator();
      return;
    }

    if (storedValue !== null && pendingOp) {
      const current = parseFloat(display);
      const result = compute(storedValue, current, pendingOp);
      setDisplay(String(Number(result.toFixed(8))));
      setStoredValue(null);
      setPendingOp(null);
      setResetOnNext(true);
    }
  };

  useEffect(() => {
    if (!isCalculatorLocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        inputDigit(e.key);
      } else if (e.key === '.') {
        inputDot();
      } else if (e.key === '+') {
        chooseOp('+');
      } else if (e.key === '-') {
        chooseOp('-');
      } else if (e.key === '*') {
        chooseOp('×');
      } else if (e.key === '/') {
        e.preventDefault();
        chooseOp('÷');
      } else if (e.key === '=' || e.key === 'Enter') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        clearAll();
      } else if (e.key === 'Backspace') {
        setDisplay((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const buttons: Array<{
    label: string;
    variant: 'func' | 'op' | 'num' | 'eq';
    span?: boolean;
    onClick: () => void;
  }> = [
    { label: 'C', variant: 'func', onClick: clearAll },
    { label: '±', variant: 'func', onClick: toggleSign },
    { label: '%', variant: 'func', onClick: percent },
    { label: '÷', variant: 'op', onClick: () => chooseOp('÷') },
    { label: '7', variant: 'num', onClick: () => inputDigit('7') },
    { label: '8', variant: 'num', onClick: () => inputDigit('8') },
    { label: '9', variant: 'num', onClick: () => inputDigit('9') },
    { label: '×', variant: 'op', onClick: () => chooseOp('×') },
    { label: '4', variant: 'num', onClick: () => inputDigit('4') },
    { label: '5', variant: 'num', onClick: () => inputDigit('5') },
    { label: '6', variant: 'num', onClick: () => inputDigit('6') },
    { label: '-', variant: 'op', onClick: () => chooseOp('-') },
    { label: '1', variant: 'num', onClick: () => inputDigit('1') },
    { label: '2', variant: 'num', onClick: () => inputDigit('2') },
    { label: '3', variant: 'num', onClick: () => inputDigit('3') },
    { label: '+', variant: 'op', onClick: () => chooseOp('+') },
    { label: '0', variant: 'num', span: true, onClick: () => inputDigit('0') },
    { label: '.', variant: 'num', onClick: inputDot },
    { label: '=', variant: 'eq', onClick: handleEquals },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#000000] p-4">
      <div className="w-full max-w-xs rounded-[32px] border border-white/10 bg-[#0B0C10] p-5 shadow-2xl">
        <div className="mb-2 flex items-center justify-between text-[11px] text-neutral-500">
          <span>Calculator</span>
          <span>Standard</span>
        </div>

        <div className="mb-5 flex h-24 items-end justify-end overflow-hidden rounded-2xl bg-[#12141A] px-4 py-3">
          <span className="font-mono-tabular truncate text-4xl font-light text-white">
            {display}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {buttons.map((b) => {
            const cls =
              b.variant === 'func'
                ? 'bg-[#2C2F38] text-white hover:bg-[#3A3E4A]'
                : b.variant === 'op' || b.variant === 'eq'
                  ? 'bg-[#D9821E] text-white hover:bg-[#EA932E]'
                  : 'bg-[#1B1D24] text-white hover:bg-[#272A34]';
            return (
              <button
                key={b.label}
                type="button"
                onClick={b.onClick}
                className={`flex h-14 items-center justify-center rounded-2xl text-xl font-medium transition active:scale-95 ${cls} ${
                  b.span ? 'col-span-2 justify-start pl-6' : ''
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
