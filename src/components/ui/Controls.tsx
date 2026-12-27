"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import Dialog from "@/components/Dialog";
type Children = { children: ReactNode };
export function Button({
  tone = "primary",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { tone?: "primary" | "secondary" | "danger" }) {
  return (
    <button
      type={type}
      className={"os-btn " + className}
      data-tone={tone}
      {...props}
    />
  );
}
export function Form(props: ComponentProps<"form">) {
  return <form className="os-stack" {...props} />;
}
export function Input({
  label,
  error,
  ...props
}: ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <label className="os-field">
      {label}
      <input
        {...props}
        aria-invalid={!!error}
        aria-describedby={error ? id : undefined}
      />
      {error && (
        <span id={id} role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
export function DateControl(props: ComponentProps<typeof Input>) {
  return <Input {...props} type="date" />;
}
export function Select({
  label,
  ...props
}: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="os-field">
      {label}
      <select {...props} />
    </label>
  );
}
export function Checkbox({
  label,
  ...props
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="os-check">
      <input {...props} type="checkbox" />
      {label}
    </label>
  );
}
export function Switch(props: ComponentProps<typeof Checkbox>) {
  return <Checkbox {...props} role="switch" />;
}
export function Tabs({
  tabs,
  label,
}: {
  tabs: { name: string; content: ReactNode }[];
  label: string;
}) {
  const id = useId();
  const [active, setActive] = useState(0);
  return (
    <div>
      <div role="tablist" className="os-tabs" aria-label={label}>
        {tabs.map(({ name }, i) => (
          <button
            type="button"
            key={name}
            role="tab"
            id={id + i}
            aria-selected={active === i}
            aria-controls={id + "panel" + i}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(event) => {
              const next = (
                {
                  ArrowRight: (i + 1) % tabs.length,
                  ArrowLeft: (i + tabs.length - 1) % tabs.length,
                  Home: 0,
                  End: tabs.length - 1,
                } as Record<string, number>
              )[event.key];
              if (next !== undefined) {
                event.preventDefault();
                setActive(next);
                document.getElementById(id + next)?.focus();
              }
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {tabs.map(({ name, content }, i) => (
        <div
          role="tabpanel"
          tabIndex={0}
          id={id + "panel" + i}
          key={name}
          hidden={active !== i}
          aria-labelledby={id + i}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
export function Tooltip({ text, children }: Children & { text: string }) {
  const id = useId();
  const [dismissed, dismiss] = useState(false);
  return (
    <span
      className="os-tooltip"
      onMouseEnter={() => dismiss(false)}
      onFocus={() => dismiss(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss(true);
      }}
    >
      <button type="button" aria-describedby={id}>
        {children}
      </button>
      <span hidden={dismissed} role="tooltip" id={id}>
        {text}
      </span>
    </span>
  );
}
export function Dropdown({
  trigger,
  label,
  children,
}: {
  trigger: ReactNode;
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [opener, setOpener] = useState<HTMLButtonElement | null>(null);
  const close = () => {
    setOpen(false);
    opener?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className="os-dropdown"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
    >
      <button
        ref={setOpener}
        type="button"
        aria-label={label}
        className="os-icon"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      {open && (
        <div className="os-popup" role="group" aria-label={label}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
type ModalProps = Children & { title: string; onClose: () => void };
export function Drawer(props: ModalProps) {
  return <Dialog {...props} className="os-drawer" />;
}
export function Confirmation({
  title,
  children,
  onClose,
  onConfirm,
}: ModalProps & { onConfirm: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="os-panel os-stack">
        <h2>{title}</h2>
        {children}
        <div className="actions">
          <Button tone="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>Confirm</Button>
        </div>
      </div>
    </Dialog>
  );
}
