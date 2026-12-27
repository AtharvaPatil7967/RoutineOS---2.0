"use client";
import { useState, useRef, useEffect } from "react";
import { CornerDownLeft, Search, X, type LucideIcon } from "lucide-react";
import Dialog from "@/components/Dialog";

export type Command = {
  label: string;
  icon: LucideIcon;
  run: () => void;
  keywords?: string;
};

export default function CommandPalette({
  commands,
  close,
}: {
  commands: Command[];
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const results = commands.filter((item) =>
    (item.label + " " + (item.keywords ?? ""))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    document
      .getElementById("command-" + index)
      ?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  function choose(item: Command) {
    close();
    item.run();
  }
  return (
    <Dialog title="Command palette" onClose={close} className="os-palette">
      <div className="os-popup">
        <div className="os-query">
          <Search size={19} />
          <input
            ref={input}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-label="Find a command"
            aria-controls="commands"
            aria-activedescendant={
              results.length ? "command-" + index : undefined
            }
            placeholder="Find a command…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {
              if (!results.length || event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setIndex(
                  (index +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    results.length) %
                    results.length,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                choose(results[index]);
              }
            }}
          />
          <button
            className="os-icon"
            aria-label="Close commands"
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        <div role="listbox" aria-label="Commands" id="commands">
          {results.map((item, i) => (
            <button
              type="button"
              key={item.label}
              id={"command-" + i}
              role="option"
              tabIndex={-1}
              aria-selected={index === i}
              onClick={() => choose(item)}
            >
              <item.icon size={18} />
              {item.label}
              {index === i && <CornerDownLeft size={16} />}
            </button>
          ))}
        </div>
        {!results.length && (
          <p role="status">No matching commands. Try “planner” or “theme”.</p>
        )}
      </div>
    </Dialog>
  );
}
