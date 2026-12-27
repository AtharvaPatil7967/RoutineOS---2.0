"use client";

import Dialog from "@/components/Dialog";
import React, { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { formatDisplayDate } from "@/lib/dateUtils";

interface DeleteConfirmDialogProps {
  isOpen: boolean;
  dateStr: string;
  itemType?: string; // "routine" | "plan"
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export default function DeleteConfirmDialog({
  isOpen,
  dateStr,
  itemType = "routine",
  onConfirm,
  onClose,
}: DeleteConfirmDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  const formattedDate = formatDisplayDate(dateStr, { month: "long", day: "numeric", year: "numeric" });

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog title="Confirm deletion" onClose={onClose}>
      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start space-x-4">
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-white">Delete {itemType === "plan" ? "Plan" : "Routine"}</h3>
            <p className="text-sm text-zinc-400 mt-1">
              Are you sure you want to delete the {itemType} for{" "}
              <strong className="text-white font-medium">{formattedDate}</strong>? This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-3 mt-6 pt-4 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose} aria-label="Close dialog"
            disabled={isDeleting}
            className="px-4 py-2 text-sm text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="flex items-center space-x-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-rose-600/20 transition disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>{isDeleting ? "Deleting..." : "Confirm Delete"}</span>
          </button>
        </div>
      </div>
    </Dialog>
  );
}
