"use client";

import { X, Sparkles } from "lucide-react";

interface UpgradePremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function UpgradePremiumModal({
  isOpen,
  onClose,
  onSuccess,
}: UpgradePremiumModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl overflow-hidden flex flex-col text-left text-foreground">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#087F5B] to-[#10B981]" />

        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-bold">Unlock Premium Resume Templates</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 dark:text-emerald-400">
            <p className="text-sm font-bold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-500" />
              <span>All templates are currently unlocked for academic/portfolio evaluation.</span>
            </p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            No checkout charge is required while evaluation mode is active. You have full access to
            all professional templates and clean PDF exports.
          </p>

          <button
            onClick={() => {
              onSuccess();
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md cursor-pointer"
          >
            <span>Start Building for Free</span>
          </button>
        </div>
      </div>
    </div>
  );
}
