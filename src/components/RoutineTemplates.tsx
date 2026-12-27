"use client";

import { useCallback, useEffect, useState } from "react";
import Dialog from "@/components/Dialog";
import PlanModal from "@/components/modals/PlanModal";
import { templateFromPlan, type SavedTemplate } from "@/lib/templates";

type Editor = { source?: SavedTemplate; duplicate?: boolean };
export default function RoutineTemplates({
  date,
  onPreview,
}: {
  date: string;
  onPreview: (template: SavedTemplate) => Promise<void>;
}) {
  const [items, setItems] = useState<SavedTemplate[] | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [removing, setRemoving] = useState<SavedTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/templates", { signal });
      if (!response.ok) throw new Error();
      setItems((await response.json()).templates);
    } catch {
      if (!signal?.aborted) setMessage("Could not load your templates.");
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const initial = setTimeout(() => void refresh(controller.signal), 0);
    return () => {
      clearTimeout(initial);
      controller.abort();
    };
  }, [refresh]);

  async function apply(item: SavedTemplate) {
    setBusy(true);
    setMessage("");
    try {
      await onPreview(item);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not prepare a preview.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: SavedTemplate) {
    setBusy(true);
    setMessage("");
    try {
      const params = new URLSearchParams({
        id: item.id,
        revision: item.updatedAt,
      });
      const response = await fetch("/api/templates?" + params, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setRemoving(null);
      setMessage("Template deleted.");
      await refresh();
    } catch (error) {
      setRemoving(null);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not delete the template.",
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel stack">
      <div className="dashhead">
        <h2>Routine templates</h2>
        <button className="button" onClick={() => setEditor({})}>
          New template
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {!items && !message && <p role="status">Loading templates…</p>}
      {items?.length === 0 && (
        <p>
          Save a set of plan targets and time blocks to reuse on another day.
        </p>
      )}
      {items?.map((item) => (
        <div className="notice stack" key={item.id}>
          <b>{item.name}</b>
          <div className="actions">
            <button
              className="button"
              disabled={busy || !date}
              onClick={() => apply(item)}
            >
              Preview on planning date
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => setEditor({ source: item })}
            >
              Edit
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => setEditor({ source: item, duplicate: true })}
            >
              Duplicate
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => setRemoving(item)}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
      {editor && (
        <PlanModal
          isOpen
          template={editor.source && !editor.duplicate ? editor.source : true}
          initialData={editor.source && templateFromPlan(editor.source.plan)}
          onSaved={() => {
            setMessage("Template saved.");
            void refresh();
          }}
          onClose={() => setEditor(null)}
        />
      )}
      {removing && (
        <Dialog
          title="Delete template"
          onClose={() => {
            if (!busy) setRemoving(null);
          }}
        >
          <section className="panel stack">
            <h2>Delete {removing.name}?</h2>
            <div className="actions">
              <button
                className="button"
                disabled={busy}
                onClick={() => setRemoving(null)}
              >
                Cancel
              </button>
              <button
                className="button"
                disabled={busy}
                onClick={() => remove(removing)}
              >
                Delete template
              </button>
            </div>
          </section>
        </Dialog>
      )}
    </section>
  );
}
