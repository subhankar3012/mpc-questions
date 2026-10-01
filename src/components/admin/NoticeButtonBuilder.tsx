import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import React from "react";
import {
  INTERNAL_NOTICE_ROUTES,
  type ButtonActionType,
  type ButtonStyle,
  type NoticeButton,
} from "@/services/noticeService";

interface NoticeButtonBuilderProps {
  buttons: NoticeButton[];
  onChange: (buttons: NoticeButton[]) => void;
}

export function NoticeButtonBuilder({
  buttons,
  onChange,
}: NoticeButtonBuilderProps) {
  const handleAddButton = () => {
    const newBtn: NoticeButton = {
      label: buttons.length === 0 ? "Upload Question Paper" : "Browse Archive",
      action_type: "internal",
      target: buttons.length === 0 ? "/upload" : "/questions",
      sort_order: buttons.length,
      style: buttons.length === 0 ? "primary" : "secondary",
    };
    onChange([...buttons, newBtn]);
  };

  const handleRemoveButton = (index: number) => {
    const updated = buttons.filter((_, idx) => idx !== index).map((b, i) => ({
      ...b,
      sort_order: i,
    }));
    onChange(updated);
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    if (
      (direction === "up" && index === 0) ||
      (direction === "down" && index === buttons.length - 1)
    ) {
      return;
    }
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    const copy = [...buttons];
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;

    const reindexed = copy.map((b, i) => ({ ...b, sort_order: i }));
    onChange(reindexed);
  };

  const handleUpdate = (index: number, patch: Partial<NoticeButton>) => {
    const updated = buttons.map((b, idx) => (idx === index ? { ...b, ...patch } : b));
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider">
          Call-to-Action Buttons ({buttons.length})
        </label>
        <button
          type="button"
          onClick={handleAddButton}
          className="flex h-7 items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 font-mono text-xs font-bold text-[#2563EB] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          <span>Add Button</span>
        </button>
      </div>

      {buttons.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D9DEE5] p-5 text-center bg-[#F7F7F4]/50">
          <p className="font-mono text-xs text-[#667085]">
            No action buttons configured yet. Click "Add Button" to guide students.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {buttons.map((btn, index) => (
            <div
              key={index}
              className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4]/70 p-3.5 space-y-3 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#D9DEE5]/60 pb-2">
                <span className="font-mono text-[11px] font-bold text-[#4B5563]">
                  Button #{index + 1}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, "up")}
                    className="grid h-6 w-6 place-items-center rounded text-[#667085] hover:bg-white hover:text-[#081C2C] disabled:opacity-30 cursor-pointer"
                    title="Move up"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === buttons.length - 1}
                    onClick={() => handleMove(index, "down")}
                    className="grid h-6 w-6 place-items-center rounded text-[#667085] hover:bg-white hover:text-[#081C2C] disabled:opacity-30 cursor-pointer"
                    title="Move down"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveButton(index)}
                    className="grid h-6 w-6 place-items-center rounded text-red-500 hover:bg-red-50 hover:text-red-700 cursor-pointer ml-1"
                    title="Remove button"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Form Controls Row 1: Label & Style */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase text-[#667085] mb-1">
                    Button Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={btn.label}
                    onChange={(e) => handleUpdate(index, { label: e.target.value })}
                    placeholder="e.g. Upload Question Paper"
                    className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase text-[#667085] mb-1">
                    Visual Style
                  </label>
                  <select
                    value={btn.style}
                    onChange={(e) =>
                      handleUpdate(index, { style: e.target.value as ButtonStyle })
                    }
                    className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="primary">Primary (Solid Dark #081C2C)</option>
                    <option value="secondary">Secondary (White Outline)</option>
                  </select>
                </div>
              </div>

              {/* Form Controls Row 2: Action Type & Target */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase text-[#667085] mb-1">
                    Action Type
                  </label>
                  <div className="flex items-center gap-4 mt-1">
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#081C2C] cursor-pointer">
                      <input
                        type="radio"
                        name={`action_${index}`}
                        checked={btn.action_type === "internal"}
                        onChange={() =>
                          handleUpdate(index, {
                            action_type: "internal",
                            target: "/upload",
                          })
                        }
                        className="text-[#2563EB]"
                      />
                      <span>Internal Route</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs text-[#081C2C] cursor-pointer">
                      <input
                        type="radio"
                        name={`action_${index}`}
                        checked={btn.action_type === "external"}
                        onChange={() =>
                          handleUpdate(index, {
                            action_type: "external",
                            target: "https://",
                          })
                        }
                        className="text-[#2563EB]"
                      />
                      <span>External URL</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase text-[#667085] mb-1">
                    Destination Target *
                  </label>
                  {btn.action_type === "internal" ? (
                    <select
                      value={btn.target}
                      onChange={(e) => handleUpdate(index, { target: e.target.value })}
                      className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                    >
                      {INTERNAL_NOTICE_ROUTES.map((route) => (
                        <option key={route.path} value={route.path}>
                          {route.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="url"
                      value={btn.target}
                      onChange={(e) => handleUpdate(index, { target: e.target.value })}
                      placeholder="https://example.com"
                      className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                    />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
